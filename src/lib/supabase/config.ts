/**
 * Leitura e validação da configuração do Supabase.
 *
 * Funções puras (sem import.meta), para poderem ser testadas em Node.
 * Regra de segurança: o frontend só pode receber a chave publicável/anon.
 */

export interface SupabaseEnvInput {
  VITE_SUPABASE_URL?: string;
  VITE_SUPABASE_PUBLISHABLE_KEY?: string;
  VITE_SUPABASE_ENABLED?: string;
}

export type SupabaseConfigResult =
  | { status: 'disabled'; reason: string }
  | { status: 'ready'; url: string; publishableKey: string }
  | { status: 'invalid'; reason: string };

const PLACEHOLDER_MARKERS = ['SEU-PROJETO', 'sb_publishable_...', 'MY_'];

function isPlaceholder(value: string): boolean {
  return PLACEHOLDER_MARKERS.some((marker) => value.includes(marker));
}

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const json =
      typeof atob === 'function'
        ? atob(padded)
        : Buffer.from(padded, 'base64').toString('utf8');
    const parsed = JSON.parse(json);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/**
 * Devolve uma mensagem de erro se a chave NÃO puder ir para o frontend.
 * Aceita: sb_publishable_... e JWT legado com role "anon".
 */
export function checkFrontendKey(key: string): string | null {
  const trimmed = key.trim();
  if (trimmed.startsWith('sb_secret_')) {
    return 'Chave secreta (sb_secret_) detetada. Nunca a use no frontend.';
  }
  if (trimmed.startsWith('sb_publishable_')) return null;

  const payload = decodeJwtPayload(trimmed);
  if (payload) {
    if (payload.role === 'anon') return null;
    return `Chave JWT com role "${String(payload.role)}" detetada. Só a role "anon" é permitida no frontend.`;
  }
  return 'Formato de chave desconhecido. Use a chave publicável (sb_publishable_...) do projeto.';
}

export function resolveSupabaseConfig(env: SupabaseEnvInput): SupabaseConfigResult {
  const enabled = (env.VITE_SUPABASE_ENABLED ?? 'false').trim().toLowerCase() === 'true';
  if (!enabled) {
    return { status: 'disabled', reason: 'VITE_SUPABASE_ENABLED não está a "true".' };
  }

  const url = (env.VITE_SUPABASE_URL ?? '').trim();
  const key = (env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '').trim();
  if (!url || !key || isPlaceholder(url) || isPlaceholder(key)) {
    return { status: 'invalid', reason: 'VITE_SUPABASE_URL ou VITE_SUPABASE_PUBLISHABLE_KEY em falta.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { status: 'invalid', reason: 'VITE_SUPABASE_URL não é um URL válido.' };
  }
  const isLocal = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
  if (parsed.protocol !== 'https:' && !isLocal) {
    return { status: 'invalid', reason: 'VITE_SUPABASE_URL tem de usar https://.' };
  }

  const keyProblem = checkFrontendKey(key);
  if (keyProblem) return { status: 'invalid', reason: keyProblem };

  return { status: 'ready', url: parsed.origin, publishableKey: key };
}
