/**
 * Chamada do browser ao endpoint de pesquisa de anúncios (Apify no servidor).
 * Envia só o token da sessão Supabase.
 */
import type { AdLibraryCountry, AnalyzeUrlErrorBody, SearchAdsResponse } from './analysisTypes';

export type SearchAdsOutcome =
  | { ok: true; data: SearchAdsResponse }
  | { ok: false; reason: string; needsLogin: boolean };

export async function getSessionToken(): Promise<string | null> {
  if (import.meta.env.VITE_SUPABASE_ENABLED !== 'true') return null;
  const { getSupabaseClient } = await import('../supabase/client');
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  return data.session?.access_token ?? null;
}

export async function searchAdsForReal(query: string, country: AdLibraryCountry, timeoutMs = 200_000): Promise<SearchAdsOutcome> {
  const token = await getSessionToken();
  if (!token) return { ok: false, reason: 'A pesquisa de anúncios reais precisa de sessão iniciada na conta.', needsLogin: true };
  try {
    const res = await fetch('/api/mining/search-ads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ query, country }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const body = (await res.json().catch(() => null)) as SearchAdsResponse | AnalyzeUrlErrorBody | null;
    if (res.ok && body && 'ads' in body) return { ok: true, data: body };
    const err = body && 'error' in body ? body : null;
    return {
      ok: false,
      reason: err?.error ?? `O serviço de pesquisa respondeu ${res.status}.`,
      needsLogin: res.status === 401,
    };
  } catch (e) {
    const timeout = e instanceof Error && (e.name === 'TimeoutError' || e.name === 'AbortError');
    return { ok: false, reason: timeout ? 'A pesquisa demorou demasiado tempo.' : 'O serviço de pesquisa não está disponível.', needsLogin: false };
  }
}
