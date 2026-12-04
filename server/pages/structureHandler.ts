/// <reference types="node" />
/**
 * M8 — POST /api/pages/structure: lê a ARQUITETURA de uma página (sem IA, sem custo).
 * Exige sessão; usa a mesma leitura protegida contra SSRF da Mineração.
 * A resposta só tem o mapa (tipos de secção, contagens, cores, fontes): nenhum texto da página.
 */
import { parsePageStructure, type PageStructureMap } from '../../src/lib/pages/structure.js';
import type { ServerEnv } from '../mining/aiAnalyze.js';
import { verifySupabaseToken } from '../mining/analyzeUrlHandler.js';
import { SafeFetchError, safeFetchHtml } from '../mining/safeFetch.js';

export interface StructureErrorBody {
  code: 'unauthorized' | 'bad_request' | 'blocked_url' | 'fetch_failed' | 'not_html' | 'rate_limited' | 'not_configured' | 'internal';
  error: string;
}

export interface StructureDeps {
  verifyToken?: (token: string, env: ServerEnv) => Promise<string | null>;
  fetchHtml?: typeof safeFetchHtml;
  now?: () => number;
}

const fail = (status: number, code: StructureErrorBody['code'], error: string) => ({ status, body: { code, error } as StructureErrorBody });

const WINDOW_MS = 10 * 60 * 1000;
export const MAX_STRUCTURE_READS = 30;
const recent = new Map<string, number[]>();
export function _resetStructureRateLimit() {
  recent.clear();
}

export async function handleReadStructure(
  input: { method?: string; authorization?: string | null; body: unknown },
  env: ServerEnv,
  deps: StructureDeps = {}
): Promise<{ status: number; body: PageStructureMap | StructureErrorBody }> {
  if (input.method && input.method !== 'POST') return fail(405, 'bad_request', 'Use POST.');
  const token = input.authorization?.match(/^Bearer\s+(.+)$/i)?.[1]?.trim();
  if (!token) return fail(401, 'unauthorized', 'Inicie sessão para ler a estrutura de uma página.');

  let userId: string | null;
  try {
    userId = await (deps.verifyToken ?? verifySupabaseToken)(token, env);
  } catch (e) {
    if (e instanceof Error && e.message === 'not_configured') return fail(503, 'not_configured', 'O servidor não tem o Supabase configurado.');
    return fail(502, 'internal', 'Não foi possível validar a sessão. Tente de novo.');
  }
  if (!userId) return fail(401, 'unauthorized', 'Sessão inválida ou expirada. Inicie sessão de novo.');

  const body = (input.body && typeof input.body === 'object' ? input.body : {}) as { url?: unknown };
  const rawUrl = typeof body.url === 'string' ? body.url.trim() : '';
  if (!rawUrl || rawUrl.length > 2048) return fail(400, 'bad_request', 'Indique um URL válido.');

  const now = (deps.now ?? Date.now)();
  const list = (recent.get(userId) ?? []).filter((t) => now - t < WINDOW_MS);
  if (list.length >= MAX_STRUCTURE_READS) {
    recent.set(userId, list);
    return fail(429, 'rate_limited', `Limite de ${MAX_STRUCTURE_READS} leituras a cada 10 minutos atingido.`);
  }
  list.push(now);
  recent.set(userId, list);

  try {
    const page = await (deps.fetchHtml ?? safeFetchHtml)(rawUrl);
    return { status: 200, body: parsePageStructure(page.body, page.finalUrl, new Date(now).toISOString()) };
  } catch (e) {
    if (e instanceof SafeFetchError) return fail(e.kind === 'blocked_url' ? 400 : 422, e.kind, e.message);
    return fail(502, 'fetch_failed', 'Não foi possível ler a página.');
  }
}
