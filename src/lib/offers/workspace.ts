/**
 * M7 — Projeto de oferta: briefing guiado, cartões, calculadora do funil e versões.
 *
 * Fica dentro da oferta construída (OfferRecord.workspace → built_offers.data), sem SQL.
 * Regras:
 *  - cada campo do briefing diz de onde veio: página observada, hipótese da IA ou escrito pelo utilizador;
 *  - o que vem de um concorrente (mecanismo, preço, garantia) NÃO entra no briefing: fica só como
 *    referência na etapa Concorrência, para não copiar a oferta de outro;
 *  - a calculadora é uma simulação e nunca é apresentada como resultado.
 */
import type { OfferRecord, WatchedOffer } from '../../types/radar';
import { currentVersion, intelOf } from '../mining/report';

// ---------------------------------------------------------------------------
// Briefing
// ---------------------------------------------------------------------------

export type TextFieldId =
  | 'niche'
  | 'market'
  | 'avatar'
  | 'problem'
  | 'desire'
  | 'transformation'
  | 'mechanism'
  | 'positioning'
  | 'angle'
  | 'belief'
  | 'proof'
  | 'mainProduct'
  | 'price'
  | 'guarantee'
  | 'language'
  | 'currency';
export type ListFieldId = 'pains' | 'deliverables' | 'bonuses' | 'orderBumps' | 'upsells' | 'downsells';
export type BriefingFieldId = TextFieldId | ListFieldId;

export type OfferBriefing = { [K in TextFieldId]: string } & { [K in ListFieldId]: string[] };

/** page = lido na página de um concorrente; ai = hipótese da IA; user = escrito pelo utilizador. */
export type FieldOrigin = 'page' | 'ai' | 'user';

export interface BriefingFieldDef {
  id: BriefingFieldId;
  label: string;
  kind: 'text' | 'list';
  hint: string;
  /** Conta para o progresso do briefing. */
  required: boolean;
}

export interface BriefingGroup {
  id: string;
  title: string;
  fields: BriefingFieldDef[];
}

const t = (id: TextFieldId, label: string, hint: string, required = true): BriefingFieldDef => ({ id, label, kind: 'text', hint, required });
const l = (id: ListFieldId, label: string, hint: string, required = true): BriefingFieldDef => ({ id, label, kind: 'list', hint, required });

/** Os 17 pontos do pedido original, em 6 passos do assistente. */
export const BRIEFING_GROUPS: BriefingGroup[] = [
  {
    id: 'market',
    title: 'Mercado e avatar',
    fields: [
      t('niche', 'Nicho', 'Ex.: organização doméstica para mães que trabalham.'),
      t('market', 'Mercado', 'País, língua e onde este público compra.'),
      t('avatar', 'Avatar', 'Quem compra: situação, fase de vida, o que já tentou.'),
    ],
  },
  {
    id: 'problem',
    title: 'Problema e desejo',
    fields: [
      t('problem', 'Problema principal', 'A dor mais concreta que a oferta resolve.'),
      l('pains', 'Dores', 'Uma por linha.', false),
      t('desire', 'Desejo', 'O que o avatar quer ter ou sentir.'),
      t('transformation', 'Transformação prometida', 'Do estado atual ao estado desejado, numa frase verdadeira.'),
    ],
  },
  {
    id: 'mechanism',
    title: 'Mecanismo e posicionamento',
    fields: [
      t('mechanism', 'Mecanismo único', 'O seu método, com nome próprio. Não copie o de um concorrente.'),
      t('positioning', 'Posicionamento', 'Porque é diferente das alternativas.'),
      t('angle', 'Ângulo de copy', 'A porta de entrada da mensagem.'),
      t('belief', 'Crença a instalar', 'O que o comprador tem de acreditar para comprar.', false),
      t('proof', 'Prova disponível', 'Só provas que tem de facto: resultados próprios, demonstração, autoridade. Não invente.'),
    ],
  },
  {
    id: 'product',
    title: 'Produto e kit',
    fields: [
      t('mainProduct', 'Produto principal', 'Formato e o que a pessoa recebe.'),
      l('deliverables', 'Entregáveis', 'Um por linha.'),
      l('bonuses', 'Bónus', 'Um por linha.', false),
    ],
  },
  {
    id: 'offer',
    title: 'Preço, garantia e funil',
    fields: [
      t('price', 'Preço', 'Preço de venda (é uma decisão sua, não um resultado).'),
      t('guarantee', 'Garantia', 'Prazo e condições reais.'),
      l('orderBumps', 'Order bumps', 'Um por linha.', false),
      l('upsells', 'Upsells', 'Um por linha.', false),
      l('downsells', 'Downsells', 'Um por linha.', false),
    ],
  },
  {
    id: 'locale',
    title: 'Idioma e moeda',
    fields: [t('language', 'Idioma', 'Ex.: pt-PT, pt-BR, es-ES.'), t('currency', 'Moeda', 'Ex.: EUR, BRL, USD.')],
  },
];

export const BRIEFING_FIELDS: BriefingFieldDef[] = BRIEFING_GROUPS.flatMap((g) => g.fields);
export const LIST_FIELDS = new Set<BriefingFieldId>(BRIEFING_FIELDS.filter((f) => f.kind === 'list').map((f) => f.id));

export function emptyBriefing(): OfferBriefing {
  const b = {} as Record<BriefingFieldId, string | string[]>;
  for (const f of BRIEFING_FIELDS) b[f.id] = f.kind === 'list' ? [] : '';
  return b as OfferBriefing;
}

export function isFilled(b: OfferBriefing, id: BriefingFieldId): boolean {
  const v = b[id];
  return Array.isArray(v) ? v.some((s) => s.trim()) : Boolean(v?.trim());
}

export function briefingProgress(b: OfferBriefing): { filled: number; total: number; pct: number; missing: BriefingFieldDef[] } {
  const req = BRIEFING_FIELDS.filter((f) => f.required);
  const missing = req.filter((f) => !isFilled(b, f.id));
  const filled = req.length - missing.length;
  return { filled, total: req.length, pct: Math.round((filled / req.length) * 100), missing };
}

// ---------------------------------------------------------------------------
// Copy
// ---------------------------------------------------------------------------

export interface OfferCopy {
  headline: string;
  subheadline: string;
  hooks: string[];
}

export const emptyCopy = (): OfferCopy => ({ headline: '', subheadline: '', hooks: [] });

// ---------------------------------------------------------------------------
// Calculadora (simulação)
// ---------------------------------------------------------------------------

export interface FunnelItem {
  id: string;
  kind: 'bump' | 'upsell' | 'downsell';
  name: string;
  price: number;
  /** Taxa de adesão simulada, 0–100. */
  takeRatePct: number;
}

export interface FunnelCalcInput {
  mainPrice: number;
  /** Comissão da plataforma em % do valor. */
  feePct: number;
  /** Taxa fixa por transação. */
  feeFixed: number;
  /** Compradores simulados da oferta principal. */
  buyers: number;
  items: FunnelItem[];
}

export interface FunnelCalcResult {
  buyers: number;
  grossMain: number;
  grossBumps: number;
  grossUpsells: number;
  grossDownsells: number;
  gross: number;
  fees: number;
  net: number;
  /** Ticket médio bruto e líquido por comprador. */
  aovGross: number;
  aovNet: number;
  transactions: number;
}

export const emptyCalc = (): FunnelCalcInput => ({ mainPrice: 0, feePct: 9.9, feeFixed: 0, buyers: 100, items: [] });

const clampPct = (v: number) => Math.min(100, Math.max(0, Number.isFinite(v) ? v : 0));
const pos = (v: number) => (Number.isFinite(v) && v > 0 ? v : 0);
const r2 = (v: number) => Math.round(v * 100) / 100;

/**
 * Simulação do ticket médio:
 *  - bumps: adesão sobre os compradores, na mesma transação;
 *  - upsells: adesão sobre os compradores, cada um numa transação nova;
 *  - downsells: adesão sobre quem recusou todos os upsells.
 */
export function simulateFunnel(input: FunnelCalcInput): FunnelCalcResult {
  const buyers = Math.round(pos(input.buyers));
  const price = pos(input.mainPrice);
  const feePct = clampPct(input.feePct) / 100;
  const feeFixed = pos(input.feeFixed);
  const sum = (kind: FunnelItem['kind'], base: number) =>
    input.items.filter((i) => i.kind === kind).reduce((acc, i) => ({ value: acc.value + base * (clampPct(i.takeRatePct) / 100) * pos(i.price), count: acc.count + base * (clampPct(i.takeRatePct) / 100) }), { value: 0, count: 0 });

  const bumps = sum('bump', buyers);
  const upsells = sum('upsell', buyers);
  const upsellTakers = Math.min(buyers, upsells.count);
  const downs = sum('downsell', buyers - upsellTakers);

  const grossMain = buyers * price;
  const gross = grossMain + bumps.value + upsells.value + downs.value;
  const transactions = buyers + upsells.count + downs.count;
  const fees = gross * feePct + transactions * feeFixed;
  const net = gross - fees;
  return {
    buyers,
    grossMain: r2(grossMain),
    grossBumps: r2(bumps.value),
    grossUpsells: r2(upsells.value),
    grossDownsells: r2(downs.value),
    gross: r2(gross),
    fees: r2(fees),
    net: r2(net),
    aovGross: buyers ? r2(gross / buyers) : 0,
    aovNet: buyers ? r2(net / buyers) : 0,
    transactions: r2(transactions),
  };
}

/** Lê um preço escrito ("R$ 97,00", "47.90 €", "1.297,00") como número. */
export function parsePrice(s: string): number {
  const digits = s.replace(/[^\d.,]/g, '');
  if (!/\d/.test(digits)) return 0;
  const sep = Math.max(digits.lastIndexOf(','), digits.lastIndexOf('.'));
  // Separador decimal = o último, se tiver 1 ou 2 dígitos depois; 3 dígitos = milhares.
  const decLen = sep < 0 ? 0 : digits.length - sep - 1;
  const isDecimal = sep >= 0 && decLen > 0 && decLen <= 2;
  const int = (isDecimal ? digits.slice(0, sep) : digits).replace(/[.,]/g, '');
  const dec = isDecimal ? digits.slice(sep + 1) : '';
  const n = Number(`${int || '0'}.${dec || '0'}`);
  return Number.isFinite(n) ? n : 0;
}

// ---------------------------------------------------------------------------
// Projeto e versões
// ---------------------------------------------------------------------------

export type WorkspaceStepId = 'overview' | 'copy' | 'competition' | 'sales-page' | 'creatives' | 'deliverables' | 'checkout' | 'metrics';

export const WORKSPACE_STEPS: { id: WorkspaceStepId; label: string }[] = [
  { id: 'overview', label: 'Visão geral' },
  { id: 'copy', label: 'Copy' },
  { id: 'competition', label: 'Concorrência' },
  { id: 'sales-page', label: 'Página de vendas' },
  { id: 'creatives', label: 'Criativos' },
  { id: 'deliverables', label: 'Entregáveis' },
  { id: 'checkout', label: 'Checkout' },
  { id: 'metrics', label: 'Métricas' },
];

export interface WorkspaceSnapshot {
  name: string;
  briefing: OfferBriefing;
  origins: Partial<Record<BriefingFieldId, FieldOrigin>>;
  copy: OfferCopy;
  calc: FunnelCalcInput;
}

export interface WorkspaceVersion {
  id: string;
  createdAt: string;
  /** created = criação; auto = gravação automática periódica; manual = "Criar nova versão"; restore = reposição. */
  source: 'created' | 'auto' | 'manual' | 'restore';
  label?: string;
  basedOn?: string;
  snapshot: WorkspaceSnapshot;
}

export interface OfferWorkspace extends WorkspaceSnapshot {
  schema: 1;
  updatedAt: string;
  activeStep: WorkspaceStepId;
  /** Ofertas mineradas de referência (Concorrência). */
  sourceOfferIds: string[];
  /** Ideia escrita pelo utilizador ao criar o projeto. */
  ideaNote?: string;
  versions: WorkspaceVersion[];
}

export const MAX_WORKSPACE_VERSIONS = 30;
/** Uma versão automática no máximo a cada 10 minutos de edição. */
export const AUTO_VERSION_INTERVAL_MS = 10 * 60 * 1000;

let seq = 0;
const newId = (prefix: string, nowIso: string) => {
  seq = (seq + 1) % 1000;
  return `${prefix}-${Date.parse(nowIso).toString(36)}-${seq.toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
};

export function snapshotOf(ws: WorkspaceSnapshot): WorkspaceSnapshot {
  return JSON.parse(JSON.stringify({ name: ws.name, briefing: ws.briefing, origins: ws.origins, copy: ws.copy, calc: ws.calc }));
}

const sameSnapshot = (a: WorkspaceSnapshot, b: WorkspaceSnapshot) => JSON.stringify(snapshotOf(a)) === JSON.stringify(snapshotOf(b));

function pushVersion(ws: OfferWorkspace, v: WorkspaceVersion): OfferWorkspace {
  const versions = [...ws.versions, v];
  while (versions.length > MAX_WORKSPACE_VERSIONS) versions.shift();
  return { ...ws, versions };
}

export function createWorkspace(
  init: Partial<WorkspaceSnapshot> & { sourceOfferIds?: string[]; ideaNote?: string },
  nowIso: string
): OfferWorkspace {
  const base: OfferWorkspace = {
    schema: 1,
    name: init.name?.trim() || 'Nova oferta',
    briefing: { ...emptyBriefing(), ...(init.briefing ?? {}) },
    origins: init.origins ?? {},
    copy: init.copy ?? emptyCopy(),
    calc: init.calc ?? emptyCalc(),
    updatedAt: nowIso,
    activeStep: 'overview',
    sourceOfferIds: init.sourceOfferIds ?? [],
    ideaNote: init.ideaNote,
    versions: [],
  };
  return pushVersion(base, { id: newId('wv', nowIso), createdAt: nowIso, source: 'created', label: 'Criação', snapshot: snapshotOf(base) });
}

/** Alteração de um campo do briefing: passa a ser "escrito por si". As listas guardam as linhas tal como escritas. */
export function setBriefingField(ws: OfferWorkspace, id: BriefingFieldId, value: string | string[], nowIso: string): OfferWorkspace {
  const v = LIST_FIELDS.has(id)
    ? Array.isArray(value) ? value : value.split('\n')
    : String(Array.isArray(value) ? value.join(' ') : value);
  if (JSON.stringify(ws.briefing[id]) === JSON.stringify(v)) return ws;
  return { ...ws, briefing: { ...ws.briefing, [id]: v } as OfferBriefing, origins: { ...ws.origins, [id]: 'user' }, updatedAt: nowIso };
}

export function updateWorkspace(ws: OfferWorkspace, patch: Partial<Pick<OfferWorkspace, 'name' | 'copy' | 'calc' | 'activeStep' | 'sourceOfferIds'>>, nowIso: string): OfferWorkspace {
  const onlyNav = Object.keys(patch).every((k) => k === 'activeStep');
  return { ...ws, ...patch, updatedAt: onlyNav ? ws.updatedAt : nowIso };
}

/** Cria uma versão automática se houve mudanças e a última versão tem mais de 10 minutos. */
export function maybeAutoVersion(ws: OfferWorkspace, nowIso: string): OfferWorkspace {
  const last = ws.versions[ws.versions.length - 1];
  if (last && sameSnapshot(last.snapshot, ws)) return ws;
  if (last && Date.parse(nowIso) - Date.parse(last.createdAt) < AUTO_VERSION_INTERVAL_MS) return ws;
  return pushVersion(ws, { id: newId('wv', nowIso), createdAt: nowIso, source: 'auto', snapshot: snapshotOf(ws) });
}

/** "Criar nova versão": guarda o estado atual com um nome. Null se nada mudou desde a última. */
export function createManualVersion(ws: OfferWorkspace, label: string, nowIso: string): OfferWorkspace | null {
  const last = ws.versions[ws.versions.length - 1];
  if (last && sameSnapshot(last.snapshot, ws) && last.source !== 'auto') return null;
  return pushVersion(ws, { id: newId('wv', nowIso), createdAt: nowIso, source: 'manual', label: label.trim() || undefined, snapshot: snapshotOf(ws) });
}

/** Voltar a uma versão: o estado atual fica guardado antes, e a reposição cria uma versão nova. */
export function restoreWorkspaceVersion(ws: OfferWorkspace, versionId: string, nowIso: string): OfferWorkspace | null {
  const target = ws.versions.find((v) => v.id === versionId);
  if (!target) return null;
  let next = ws;
  const last = ws.versions[ws.versions.length - 1];
  if (!last || !sameSnapshot(last.snapshot, ws)) {
    next = pushVersion(next, { id: newId('wv', nowIso), createdAt: nowIso, source: 'auto', label: 'Antes de repor', snapshot: snapshotOf(ws) });
  }
  const snap = snapshotOf(target.snapshot);
  next = { ...next, ...snap, updatedAt: nowIso };
  return pushVersion(next, { id: newId('wv', nowIso), createdAt: nowIso, source: 'restore', basedOn: target.id, snapshot: snap });
}

/** Duplicar: projeto novo com o estado atual e histórico novo. */
export function duplicateWorkspace(ws: OfferWorkspace, newName: string, nowIso: string): OfferWorkspace {
  return createWorkspace({ ...snapshotOf(ws), name: newName, sourceOfferIds: ws.sourceOfferIds, ideaNote: ws.ideaNote }, nowIso);
}

// ---------------------------------------------------------------------------
// Criação a partir da Mineração ou de uma ideia
// ---------------------------------------------------------------------------

const LANG_BY_COUNTRY: Record<string, { language: string; currency: string }> = {
  PT: { language: 'pt-PT', currency: 'EUR' },
  BR: { language: 'pt-BR', currency: 'BRL' },
  ES: { language: 'es-ES', currency: 'EUR' },
  US: { language: 'en-US', currency: 'USD' },
};

/**
 * Projeto a partir de uma oferta minerada. Só entra no briefing o que descreve o MERCADO
 * (nicho, avatar, dores, desejo) e os ângulos de diferenciação. Mecanismo, preço, garantia
 * e textos do concorrente ficam como referência na etapa Concorrência.
 */
export function workspaceFromMinedOffer(offer: WatchedOffer, nowIso: string): OfferWorkspace {
  const intel = intelOf(offer);
  const h = intel ? currentVersion(intel).report.hypothesis : null;
  const briefing: Partial<OfferBriefing> = {};
  const origins: Partial<Record<BriefingFieldId, FieldOrigin>> = {};
  const set = (id: BriefingFieldId, v: string | string[] | undefined, o: FieldOrigin) => {
    if (Array.isArray(v) ? v.length : v?.trim()) {
      (briefing as Record<string, unknown>)[id] = v;
      origins[id] = o;
    }
  };
  set('niche', offer.niche && offer.niche !== 'Por classificar' ? offer.niche : '', h ? 'ai' : 'page');
  const loc = LANG_BY_COUNTRY[offer.countryCode];
  if (loc) {
    set('market', `${offer.countryName || offer.countryCode} · ${loc.language}`, 'page');
    set('language', loc.language, 'page');
    set('currency', loc.currency, 'page');
  }
  if (h) {
    set('avatar', h.avatar || h.targetAudience, 'ai');
    set('pains', h.pains, 'ai');
    set('problem', h.pains[0], 'ai');
    set('desire', h.desires[0], 'ai');
    set('angle', h.angles[0], 'ai');
  } else if (!offer.isFictionalDemo) {
    set('avatar', offer.targetAudience, 'ai');
  }
  return createWorkspace(
    { name: `Nova oferta · ${offer.niche || offer.title}`.slice(0, 80), briefing: briefing as OfferBriefing, origins, sourceOfferIds: [offer.id] },
    nowIso
  );
}

export function workspaceFromIdea(name: string, idea: string, nowIso: string, locale?: { language: string; currency: string }): OfferWorkspace {
  const briefing: Partial<OfferBriefing> = {};
  const origins: Partial<Record<BriefingFieldId, FieldOrigin>> = {};
  if (locale) {
    briefing.language = locale.language;
    briefing.currency = locale.currency;
    origins.language = 'user';
    origins.currency = 'user';
  }
  return createWorkspace({ name, briefing: briefing as OfferBriefing, origins, ideaNote: idea.trim() || undefined }, nowIso);
}

/**
 * Projeto para uma oferta que já existe em Ofertas (criada pelo construtor com IA).
 * Os textos gerados pelo construtor ficam marcados como hipótese da IA.
 */
export function workspaceFromOfferRecord(offer: OfferRecord, nowIso: string): OfferWorkspace {
  const briefing: Partial<OfferBriefing> = {};
  const origins: Partial<Record<BriefingFieldId, FieldOrigin>> = {};
  const set = (id: TextFieldId, v: string | undefined, o: FieldOrigin) => {
    if (v?.trim()) {
      briefing[id] = v.trim();
      origins[id] = o;
    }
  };
  set('niche', offer.niche, 'ai');
  set('avatar', offer.targetAudience, 'ai');
  set('transformation', offer.promise, 'ai');
  set('mechanism', offer.mechanism, 'ai');
  set('price', offer.priceDisplay, offer.isPriceSuggestedByAi ? 'ai' : 'user');
  set('market', offer.countryName, 'user');
  set('language', offer.language, 'user');
  set('currency', offer.currencyCode, 'user');
  const ws = createWorkspace({ name: offer.name, briefing: briefing as OfferBriefing, origins }, nowIso);
  return offer.priceNumeric ? { ...ws, calc: { ...ws.calc, mainPrice: offer.priceNumeric } } : ws;
}

/** Campos do OfferRecord que mostram o projeto na lista de Ofertas. */
export function recordFieldsFromWorkspace(ws: OfferWorkspace): Partial<OfferRecord> {
  const b = ws.briefing;
  const price = parsePrice(b.price);
  const out: Partial<OfferRecord> = { workspace: ws, name: ws.name, updatedAt: ws.updatedAt };
  if (b.niche.trim()) out.niche = b.niche.trim();
  if (b.avatar.trim()) out.targetAudience = b.avatar.trim();
  if (b.transformation.trim()) out.promise = b.transformation.trim();
  if (b.mechanism.trim()) out.mechanism = b.mechanism.trim();
  if (b.price.trim()) {
    out.priceDisplay = b.price.trim();
    out.priceNumeric = price || null;
    out.isPriceSuggestedByAi = false;
  }
  if (b.language.trim()) out.language = b.language.trim();
  if (b.currency.trim()) out.currencyCode = b.currency.trim().toUpperCase();
  return out;
}

export const ORIGIN_LABEL: Record<FieldOrigin, string> = {
  page: 'da página',
  ai: 'hipótese da IA',
  user: 'escrito por si',
};

// ---------------------------------------------------------------------------
// Rascunho local (recuperação ao fechar/recarregar antes de a gravação terminar)
// ---------------------------------------------------------------------------

/** Chave só local (não sincronizada): guarda o último estado do projeto aberto. */
export const WORKSPACE_DRAFT_KEY = 'radar_offer_workspace_draft_v1';

export interface WorkspaceDraft {
  offerId: string;
  savedAt: string;
  workspace: OfferWorkspace;
}

/** Há um rascunho mais recente do que o guardado? */
export function pendingDraft(draft: WorkspaceDraft | null, offerId: string, saved: OfferWorkspace | undefined): WorkspaceDraft | null {
  if (!draft || draft.offerId !== offerId) return null;
  if (!saved) return draft;
  if (Date.parse(draft.workspace.updatedAt) <= Date.parse(saved.updatedAt)) return null;
  return sameSnapshot(draft.workspace, saved) ? null : draft;
}
