/// <reference types="node" />
/**
 * M9.1 — POST /api/creatives/angles: ângulos e copies de anúncio com IA (opcional).
 *
 * - Exige sessão; limite por conta; usa o fornecedor de texto já configurado no servidor.
 * - `dryRun: true` devolve só a estimativa de custo (nada é chamado).
 * - A IA só pode usar o que está no briefing. A resposta é filtrada aqui: um ângulo com
 *   números que não estão no briefing, prova social, percentagens, escassez ou promessas
 *   de resultado é descartado. O que passa é marcado no browser como "Sugestão da IA".
 */
import { AiCallError, callAiJson, costUsd, pickAiProvider, type AiProvider, type RawCall, type ServerEnv } from '../mining/aiAnalyze.js';
import { verifySupabaseToken } from '../mining/analyzeUrlHandler.js';

export const ANGLES_PROMPT_VERSION = 'angulos-v1';
export const MAX_ANGLE_CALLS = 10;
const WINDOW_MS = 10 * 60 * 1000;
const recent = new Map<string, number[]>();
export function _resetAnglesRateLimit() {
  recent.clear();
}

export interface AiAngle {
  label: string;
  hook: string;
  headline: string;
  subheadline: string;
  primaryText: string;
  cta: string;
  bullets: string[];
}

export interface AnglesBody {
  angles: AiAngle[];
  discarded: number;
  usage: { provider: string; model: string; inputTokens: number; outputTokens: number; costUsd: number | null; promptVersion: string };
}

export interface AnglesErrorBody {
  code: 'unauthorized' | 'bad_request' | 'rate_limited' | 'not_configured' | 'ai_failed' | 'internal';
  error: string;
}

export interface AnglesDeps {
  verifyToken?: (token: string, env: ServerEnv) => Promise<string | null>;
  call?: (provider: AiProvider, prompt: string, signal: AbortSignal) => Promise<RawCall>;
  now?: () => number;
}

const fail = (status: number, code: AnglesErrorBody['code'], error: string) => ({ status, body: { code, error } as AnglesErrorBody });

const TEXT_FIELDS = ['productName', 'avatar', 'problem', 'desire', 'transformation', 'mechanism', 'positioning', 'price', 'guarantee', 'language'] as const;
const LIST_FIELDS = ['pains', 'deliverables', 'bonuses'] as const;

type CleanBrief = Record<(typeof TEXT_FIELDS)[number], string> & Record<(typeof LIST_FIELDS)[number], string[]> & { objective: string };

export function sanitizeBrief(raw: unknown): CleanBrief | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const str = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
  const out = {} as CleanBrief;
  for (const k of TEXT_FIELDS) out[k] = str(r[k], 400);
  for (const k of LIST_FIELDS) out[k] = (Array.isArray(r[k]) ? (r[k] as unknown[]) : []).map((x) => str(x, 200)).filter(Boolean).slice(0, 8);
  out.objective = ['conversao', 'trafego', 'reconhecimento', 'remarketing'].includes(String(r.objective)) ? String(r.objective) : 'conversao';
  if (!out.productName && !out.transformation && !out.mechanism && !out.problem) return null;
  return out;
}

const SYSTEM = `És redator de anúncios de resposta direta. Escreves ângulos ORIGINAIS para anúncios (Meta/TikTok) a partir de um briefing.
Regras obrigatórias:
- Usa APENAS factos que estão no briefing. Não acrescentes números, prazos, quantidades, preços, percentagens nem resultados.
- Proibido: testemunhos, depoimentos, avaliações, "X alunos/clientes", resultados garantidos, escassez ("últimas vagas", "só hoje"), contagens regressivas, selos ou prémios.
- Não prometas curas nem ganhos financeiros.
- Escreve na língua indicada no briefing (por defeito, português). Frases curtas.
- hook: até 90 caracteres; headline: até 70; subheadline: até 110; primaryText: até 280; cta: até 24; bullets: 0 a 4 itens, cada um até 70, só do briefing.
- Cada ângulo explora uma motivação diferente (dor, desejo, mecanismo, para quem é, o que recebe, objeção).`;

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['angles'],
  properties: {
    angles: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['label', 'hook', 'headline', 'subheadline', 'primaryText', 'cta', 'bullets'],
        properties: {
          label: { type: 'string' },
          hook: { type: 'string' },
          headline: { type: 'string' },
          subheadline: { type: 'string' },
          primaryText: { type: 'string' },
          cta: { type: 'string' },
          bullets: { type: 'array', items: { type: 'string' } },
        },
      },
    },
  },
};

function buildPrompt(b: CleanBrief, count: number) {
  const lines = [
    `Gera ${count} ângulos.`,
    `Objetivo da campanha: ${b.objective}.`,
    `Língua: ${b.language || 'português'}.`,
    '--- BRIEFING (única fonte de factos) ---',
    ...TEXT_FIELDS.filter((k) => k !== 'language' && b[k]).map((k) => `${k}: ${b[k]}`),
    ...LIST_FIELDS.filter((k) => b[k].length).map((k) => `${k}: ${b[k].join(' | ')}`),
  ];
  return lines.join('\n');
}

const BANNED = /(depoimento|testemunh|avalia[çc][ãa]o|\breviews?\b|clientes satisfeit|resultados? garantid|garantimos (o |os )?resultado|últimas? (vagas|unidades)|só hoje|apenas hoje|termina (hoje|em)|contagem regressiva|\bselos?\b|prémio|premiad|\bcura(s|r)?\b|\d+\s?%)/i;

/** Números presentes no ângulo que não aparecem no briefing → descartar. */
function numbersOk(text: string, briefText: string): boolean {
  const nums = text.match(/\d+(?:[.,]\d+)?/g) ?? [];
  return nums.every((n) => briefText.includes(n));
}

export function filterAngles(raw: unknown, brief: CleanBrief): { angles: AiAngle[]; discarded: number } {
  const list = (raw && typeof raw === 'object' && Array.isArray((raw as { angles?: unknown }).angles) ? (raw as { angles: unknown[] }).angles : []) as Record<string, unknown>[];
  const briefText = JSON.stringify(brief);
  const s = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
  const out: AiAngle[] = [];
  let discarded = 0;
  for (const a of list.slice(0, 8)) {
    const angle: AiAngle = {
      label: s(a.label, 40) || 'Sugestão da IA',
      hook: s(a.hook, 120),
      headline: s(a.headline, 100),
      subheadline: s(a.subheadline, 140),
      primaryText: s(a.primaryText, 360),
      cta: s(a.cta, 30),
      bullets: (Array.isArray(a.bullets) ? a.bullets : []).map((x) => s(x, 90)).filter(Boolean).slice(0, 4),
    };
    const all = [angle.hook, angle.headline, angle.subheadline, angle.primaryText, angle.cta, ...angle.bullets].join(' ');
    if (!angle.hook || !angle.headline || BANNED.test(all) || !numbersOk(all, briefText)) {
      discarded++;
      continue;
    }
    out.push(angle);
  }
  return { angles: out, discarded };
}

const EST_OUTPUT_TOKENS = 1_200;

export async function handleAngles(
  input: { method?: string; authorization?: string | null; body: unknown },
  env: ServerEnv,
  deps: AnglesDeps = {}
): Promise<{ status: number; body: AnglesBody | AnglesErrorBody | { estimateUsd: number | null; provider: string; model: string } }> {
  if (input.method && input.method !== 'POST') return fail(405, 'bad_request', 'Use POST.');
  const token = input.authorization?.match(/^Bearer\s+(.+)$/i)?.[1]?.trim();
  if (!token) return fail(401, 'unauthorized', 'Inicie sessão para gerar ângulos com IA.');
  let userId: string | null;
  try {
    userId = await (deps.verifyToken ?? verifySupabaseToken)(token, env);
  } catch (e) {
    if (e instanceof Error && e.message === 'not_configured') return fail(503, 'not_configured', 'O servidor não tem o Supabase configurado.');
    return fail(502, 'internal', 'Não foi possível validar a sessão. Tente de novo.');
  }
  if (!userId) return fail(401, 'unauthorized', 'Sessão inválida ou expirada. Inicie sessão de novo.');

  const body = (input.body && typeof input.body === 'object' ? input.body : {}) as { brief?: unknown; count?: unknown; dryRun?: unknown };
  const brief = sanitizeBrief(body.brief);
  if (!brief) return fail(400, 'bad_request', 'O briefing está vazio: preencha pelo menos o produto, a transformação, o mecanismo ou o problema.');
  const count = Math.max(3, Math.min(6, Number(body.count) || 4));

  const { provider, reason } = pickAiProvider(env);
  if (!provider) return fail(503, 'not_configured', reason ?? 'IA não configurada no servidor.');
  const prompt = buildPrompt(brief, count);
  const estimate = costUsd(provider.model, env, Math.ceil((SYSTEM.length + JSON.stringify(SCHEMA).length + prompt.length) / 3.5), EST_OUTPUT_TOKENS);
  if (body.dryRun === true) return { status: 200, body: { estimateUsd: estimate, provider: provider.id, model: provider.model } };

  const now = (deps.now ?? Date.now)();
  const list = (recent.get(userId) ?? []).filter((t) => now - t < WINDOW_MS);
  if (list.length >= MAX_ANGLE_CALLS) {
    recent.set(userId, list);
    return fail(429, 'rate_limited', `Limite de ${MAX_ANGLE_CALLS} gerações a cada 10 minutos atingido.`);
  }
  list.push(now);
  recent.set(userId, list);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 40_000);
  try {
    const call = deps.call ?? ((p: AiProvider, pr: string, s: AbortSignal) => callAiJson(p, pr, s, { system: SYSTEM, schema: SCHEMA, name: 'angulos_anuncio' }));
    const r = await call(provider, prompt, controller.signal);
    const { angles, discarded } = filterAngles(r.raw, brief);
    if (angles.length === 0) return fail(502, 'ai_failed', 'A IA não devolveu ângulos utilizáveis (foram descartados por não respeitarem as regras). Tente de novo ou use os ângulos do briefing.');
    return {
      status: 200,
      body: {
        angles,
        discarded,
        usage: { provider: provider.id, model: provider.model, inputTokens: r.inputTokens, outputTokens: r.outputTokens, costUsd: costUsd(provider.model, env, r.inputTokens, r.outputTokens), promptVersion: ANGLES_PROMPT_VERSION },
      },
    };
  } catch (e) {
    if (controller.signal.aborted) return fail(504, 'ai_failed', 'A IA demorou demasiado. Tente de novo.');
    return fail(502, 'ai_failed', e instanceof AiCallError ? `A IA falhou: ${e.message}` : 'A IA falhou.');
  } finally {
    clearTimeout(timer);
  }
}
