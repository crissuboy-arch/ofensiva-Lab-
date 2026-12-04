/**
 * Chamada do browser ao endpoint de leitura real. Envia apenas o token da
 * sessão Supabase; as chaves de IA ficam no servidor.
 */
import type { AnalyzeEstimate, AnalyzeUrlErrorBody, AnalyzeUrlResponse } from './analysisTypes';

export type AnalyzeUrlOutcome =
  | { ok: true; data: AnalyzeUrlResponse }
  | { ok: false; reason: string; canFallBackToDemo: boolean };

async function getAccessToken(): Promise<string | null> {
  if (import.meta.env.VITE_SUPABASE_ENABLED !== 'true') return null;
  const { getSupabaseClient } = await import('../supabase/client');
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  return data.session?.access_token ?? null;
}

/** Estimativa de custo de uma análise (sem ler nenhuma página nem chamar a IA). Null sem sessão ou se falhar. */
export async function fetchAnalyzeEstimate(): Promise<AnalyzeEstimate | null> {
  const token = await getAccessToken();
  if (!token) return null;
  try {
    const res = await fetch('/api/mining/analyze-url', {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(10_000),
    });
    const body = (await res.json().catch(() => null)) as AnalyzeEstimate | null;
    return res.ok && body && 'aiAvailable' in body ? body : null;
  } catch {
    return null;
  }
}

export async function analyzeUrlForReal(url: string, timeoutMs = 75_000): Promise<AnalyzeUrlOutcome> {
  const token = await getAccessToken();
  if (!token) {
    return {
      ok: false,
      reason: 'A leitura real precisa de sessão iniciada na conta.',
      canFallBackToDemo: true,
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch('/api/mining/analyze-url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ url }),
      signal: controller.signal,
    });
    const body = (await res.json().catch(() => null)) as AnalyzeUrlResponse | AnalyzeUrlErrorBody | null;
    if (res.ok && body && 'page' in body) return { ok: true, data: body };
    const err = body && 'error' in body ? body : null;
    return {
      ok: false,
      reason: err?.error ?? `O serviço de leitura respondeu ${res.status}.`,
      // Se o próprio URL foi recusado, não faz sentido mostrar um exemplo fictício.
      canFallBackToDemo: !err || !['blocked_url', 'bad_request', 'rate_limited'].includes(err.code),
    };
  } catch {
    return {
      ok: false,
      reason: controller.signal.aborted
        ? 'A leitura demorou demasiado tempo.'
        : 'O serviço de leitura não está disponível.',
      canFallBackToDemo: true,
    };
  } finally {
    clearTimeout(timer);
  }
}
