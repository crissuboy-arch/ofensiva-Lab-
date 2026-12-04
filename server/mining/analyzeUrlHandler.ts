/// <reference types="node" />
/**
 * Lógica do endpoint POST /api/mining/analyze-url, independente do servidor
 * (usada pela função Vercel em api/ e pelo middleware do Vite em desenvolvimento).
 */
import type { AnalyzeUrlErrorBody, AnalyzeUrlResponse } from '../../src/lib/mining/analysisTypes';
import { analyzeWithAi, pickAiProvider, type ServerEnv } from './aiAnalyze';
import { extractPageFacts } from './extractPage';
import { SafeFetchError, safeFetchHtml } from './safeFetch';

export interface HandlerResult {
  status: number;
  body: AnalyzeUrlResponse | AnalyzeUrlErrorBody;
}

export interface HandlerDeps {
  /** Devolve o id do utilizador do token, ou null. Substituível nos testes. */
  verifyToken?: (token: string, env: ServerEnv) => Promise<string | null>;
  fetchHtml?: typeof safeFetchHtml;
  now?: () => number;
}

const fail = (status: number, code: AnalyzeUrlErrorBody['code'], error: string): HandlerResult => ({
  status,
  body: { code, error },
});

export async function verifySupabaseToken(token: string, env: ServerEnv): Promise<string | null> {
  const url = env.SUPABASE_URL || env.VITE_SUPABASE_URL;
  const key = env.SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error('not_configured');
  // Endpoint oficial do Supabase Auth: valida o token e devolve o utilizador.
  let res: Response;
  try {
    res = await fetch(`${url.replace(/\/+$/, '')}/auth/v1/user`, {
      headers: { apikey: key, Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(8_000),
    });
  } catch (e) {
    console.warn('[analyze-url] Supabase Auth inacessível:', e instanceof Error ? `${e.message} ${String(e.cause ?? '')}` : e);
    throw new Error('auth_unreachable');
  }
  if (!res.ok) return null;
  const user = (await res.json().catch(() => null)) as { id?: string } | null;
  return typeof user?.id === 'string' ? user.id : null;
}

// Limite simples por utilizador (por instância). Evita gastos acidentais com IA.
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 20;
const recent = new Map<string, number[]>();

export function _resetRateLimit() {
  recent.clear();
}

function allow(userId: string, now: number): boolean {
  const list = (recent.get(userId) ?? []).filter((t) => now - t < WINDOW_MS);
  if (list.length >= MAX_PER_WINDOW) {
    recent.set(userId, list);
    return false;
  }
  list.push(now);
  recent.set(userId, list);
  return true;
}

export async function handleAnalyzeUrl(
  input: { method?: string; authorization?: string | null; body: unknown },
  env: ServerEnv,
  deps: HandlerDeps = {}
): Promise<HandlerResult> {
  if (input.method && input.method !== 'POST') return fail(405, 'bad_request', 'Use POST.');

  const token = input.authorization?.match(/^Bearer\s+(.+)$/i)?.[1]?.trim();
  if (!token) return fail(401, 'unauthorized', 'Inicie sessão para usar a leitura real de páginas.');

  let userId: string | null;
  try {
    userId = await (deps.verifyToken ?? verifySupabaseToken)(token, env);
  } catch (e) {
    if (e instanceof Error && e.message === 'not_configured') {
      return fail(503, 'not_configured', 'O servidor não tem o Supabase configurado.');
    }
    return fail(502, 'internal', 'Não foi possível validar a sessão. Tente de novo.');
  }
  if (!userId) return fail(401, 'unauthorized', 'Sessão inválida ou expirada. Inicie sessão de novo.');

  const body = (input.body && typeof input.body === 'object' ? input.body : {}) as { url?: unknown };
  const rawUrl = typeof body.url === 'string' ? body.url.trim() : '';
  if (!rawUrl || rawUrl.length > 2048) return fail(400, 'bad_request', 'Indique um URL válido.');

  if (!allow(userId, (deps.now ?? Date.now)())) {
    return fail(429, 'rate_limited', `Limite de ${MAX_PER_WINDOW} análises a cada 10 minutos atingido. Aguarde um pouco.`);
  }

  let page;
  try {
    page = await (deps.fetchHtml ?? safeFetchHtml)(rawUrl);
  } catch (e) {
    if (e instanceof SafeFetchError) {
      return fail(e.kind === 'blocked_url' ? 400 : 422, e.kind, e.message);
    }
    return fail(502, 'fetch_failed', 'Não foi possível ler a página.');
  }

  const { text, ...facts } = extractPageFacts(page.body, rawUrl, page.finalUrl);

  const { provider, reason } = pickAiProvider(env);
  let ai = null;
  let aiError = reason;
  if (provider) {
    if (text.length < 80) {
      aiError = 'IA não usada: a página quase não tem texto legível (pode depender de JavaScript).';
    } else {
      try {
        ai = await analyzeWithAi(provider, facts, text);
      } catch (e) {
        aiError = `A IA falhou: ${e instanceof Error ? e.message : String(e)}`.slice(0, 300);
      }
    }
  }

  return {
    status: 200,
    body: {
      page: facts,
      ai,
      aiProvider: ai && provider ? `${provider.id} · ${provider.model}` : null,
      aiError: ai ? null : aiError,
    },
  };
}
