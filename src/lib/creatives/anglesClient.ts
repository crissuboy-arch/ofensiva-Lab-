/** M9.1 — pedido ao servidor de ângulos com IA (opcional; exige sessão; custo estimado antes). */
import { ANGLE_LABEL, type AdAngle, type CreativeBriefInput } from './factory';

async function getAccessToken(): Promise<string | null> {
  if (import.meta.env.VITE_SUPABASE_ENABLED !== 'true') return null;
  const { getSupabaseClient } = await import('../supabase/client');
  const sb = getSupabaseClient();
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  return data.session?.access_token ?? null;
}

const briefPayload = (b: CreativeBriefInput) => ({
  productName: b.productName,
  avatar: b.avatar,
  problem: b.problem,
  desire: b.desire,
  transformation: b.transformation,
  mechanism: b.mechanism,
  positioning: b.positioning,
  price: b.price,
  guarantee: b.guarantee,
  pains: b.pains,
  deliverables: b.deliverables,
  bonuses: b.bonuses,
  objective: b.objective,
});

type Fail = { ok: false; reason: string; needsSession: boolean };

async function post<T>(body: unknown, timeoutMs: number): Promise<{ ok: true; body: T } | Fail> {
  const token = await getAccessToken();
  if (!token) return { ok: false, needsSession: true, reason: 'Gerar com IA precisa de sessão iniciada na conta. Os ângulos do briefing (sem IA) continuam disponíveis.' };
  try {
    const res = await fetch('/api/creatives/angles', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const json = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
    if (res.ok && json) return { ok: true, body: json };
    return { ok: false, needsSession: res.status === 401, reason: json?.error || `O servidor respondeu ${res.status}.` };
  } catch {
    return { ok: false, needsSession: false, reason: 'Não foi possível contactar o servidor.' };
  }
}

export async function estimateAiAngles(brief: CreativeBriefInput): Promise<{ ok: true; estimateUsd: number | null; model: string } | Fail> {
  const r = await post<{ estimateUsd: number | null; model: string }>({ brief: briefPayload(brief), dryRun: true }, 15_000);
  return r.ok ? { ok: true, estimateUsd: r.body.estimateUsd, model: r.body.model } : r;
}

export async function generateAiAngles(
  brief: CreativeBriefInput,
  count = 4
): Promise<{ ok: true; angles: AdAngle[]; discarded: number; costUsd: number | null } | Fail> {
  const r = await post<{
    angles: { label: string; hook: string; headline: string; subheadline: string; primaryText: string; cta: string; bullets: string[] }[];
    discarded: number;
    usage: { costUsd: number | null };
  }>({ brief: briefPayload(brief), count }, 60_000);
  if (!r.ok) return r;
  return {
    ok: true,
    discarded: r.body.discarded,
    costUsd: r.body.usage?.costUsd ?? null,
    angles: r.body.angles.map((a) => ({
      kind: 'ia' as const,
      label: `${ANGLE_LABEL.ia}: ${a.label}`.slice(0, 60),
      hook: a.hook,
      headline: a.headline,
      subheadline: a.subheadline,
      primaryText: a.primaryText,
      cta: a.cta,
      bullets: a.bullets,
      source: 'ai' as const,
    })),
  };
}
