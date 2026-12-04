/** M8 — pedido ao servidor para ler a estrutura de um URL (exige sessão; sem IA). */
import type { PageStructureMap } from './structure';

export type StructureOutcome = { ok: true; map: PageStructureMap } | { ok: false; reason: string; needsSession: boolean };

async function getAccessToken(): Promise<string | null> {
  if (import.meta.env.VITE_SUPABASE_ENABLED !== 'true') return null;
  const { getSupabaseClient } = await import('../supabase/client');
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  return data.session?.access_token ?? null;
}

export async function readStructureFromUrl(url: string): Promise<StructureOutcome> {
  const token = await getAccessToken();
  if (!token) {
    return { ok: false, needsSession: true, reason: 'Ler um URL precisa de sessão iniciada na conta. Sem sessão, cole o HTML da página (Ver código-fonte).' };
  }
  try {
    const res = await fetch('/api/pages/structure', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ url }),
      signal: AbortSignal.timeout(30_000),
    });
    const body = (await res.json().catch(() => null)) as (PageStructureMap & { error?: string }) | { error: string } | null;
    if (res.ok && body && 'sections' in body) return { ok: true, map: body };
    return { ok: false, needsSession: res.status === 401, reason: (body && 'error' in body && body.error) || `O servidor respondeu ${res.status}.` };
  } catch {
    return { ok: false, needsSession: false, reason: 'Não foi possível contactar o servidor.' };
  }
}
