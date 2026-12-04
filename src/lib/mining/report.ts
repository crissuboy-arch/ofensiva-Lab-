/**
 * M6 — Relatório de inteligência de uma oferta, com versões.
 *
 * Três partes, sempre separadas:
 *  - observed: lido da página pelo código, ou citado pela IA com um excerto que
 *    foi encontrado na página. Não é editável (é o que a página diz);
 *  - hypothesis: interpretação da IA (avatar, desejos, objeções, mecanismo…),
 *    editável pelo utilizador;
 *  - unavailable: o que a página não mostra.
 *
 * Cada análise com IA, edição ou reposição cria uma nova versão, guardada dentro
 * da própria oferta (mined_offers.data). Nada é apagado: só as versões mais
 * antigas além do limite saem, nunca a atual.
 */
import type { OfferIntel, OfferIntelReport, OfferIntelVersion, WatchedOffer } from '../../types/radar';
import type { AiQuotedItem, AnalyzeUrlResponse } from './analysisTypes';
import { MAX_INTEL_VERSIONS, STATUS_LABEL, offerStatus, verifiedAds } from './library';

export { MAX_INTEL_VERSIONS, mergeIntel } from './library';
/** Versão do prompt das leituras feitas antes da M6. */
export const LEGACY_PROMPT_VERSION = 'oferta-v1';

/** Sempre fora de uma leitura de página: nunca são afirmados. */
const ALWAYS_UNAVAILABLE = ['Número de vendas', 'Faturação', 'Anúncios ativos e dias no ar (só com pesquisa na Meta Ad Library)'];

// ---------------------------------------------------------------------------
// Construção
// ---------------------------------------------------------------------------

function uniq(items: string[]): string[] {
  const seen = new Set<string>();
  return items.filter((s) => {
    const k = s.trim().toLowerCase();
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

export function emptyReport(): OfferIntelReport {
  return {
    observed: {
      headline: '',
      subheadline: '',
      prices: [],
      mainPrice: '',
      mainCta: '',
      ctas: [],
      checkout: [],
      guarantees: [],
      bonuses: [],
      faq: [],
      testimonialBlocks: null,
      proofs: [],
      offerStack: [],
      funnelSteps: [],
    },
    hypothesis: {
      avatar: '',
      targetAudience: '',
      promise: '',
      mechanism: '',
      positioning: '',
      pains: [],
      desires: [],
      objections: [],
      argumentStructure: [],
      orderBumps: [],
      upsells: [],
      angles: [],
      adHook: '',
      unverifiedQuotes: [],
    },
    unavailable: [...ALWAYS_UNAVAILABLE],
  };
}

/** Relatório a partir da resposta do endpoint (factos da página + leitura da IA). */
export function reportFromAnalysis(res: AnalyzeUrlResponse, mainPriceRaw: string | null): OfferIntelReport {
  const { page, ai } = res;
  const r = emptyReport();
  r.observed = {
    headline: page.headline ?? page.headings[0] ?? '',
    subheadline: page.subheadline ?? '',
    prices: page.prices.map((p) => p.raw),
    mainPrice: mainPriceRaw ?? '',
    mainCta: ai?.mainCta ?? '',
    ctas: page.ctas ?? [],
    checkout: uniq((page.checkoutLinks ?? []).map((c) => c.platform).concat(page.platforms)),
    guarantees: page.guarantees ?? [],
    bonuses: page.bonuses ?? [],
    faq: page.faq ?? [],
    testimonialBlocks: typeof page.testimonialBlocks === 'number' ? page.testimonialBlocks : null,
    proofs: ai?.proofs ?? [],
    offerStack: ai?.offerStack ?? [],
    funnelSteps: ai?.funnelSteps ?? [],
  };
  if (ai) {
    r.hypothesis = {
      avatar: ai.avatar ?? '',
      targetAudience: ai.targetAudience,
      promise: ai.promise,
      mechanism: ai.mechanism,
      positioning: ai.positioning,
      pains: ai.pains,
      desires: ai.desires ?? [],
      objections: ai.objections ?? [],
      argumentStructure: ai.argumentStructure ?? [],
      orderBumps: ai.orderBumps ?? [],
      upsells: ai.upsells ?? [],
      angles: ai.differentiationOpportunities,
      adHook: ai.adHook,
      unverifiedQuotes: ai.unverifiedQuotes ?? [],
    };
  }
  const missing: string[] = [];
  if (!page.prices.length) missing.push('Preço');
  if (!(page.guarantees ?? []).length) missing.push('Garantia');
  if (!(page.ctas ?? []).length) missing.push('Botão de compra');
  if (!(page.checkoutLinks ?? []).length) missing.push('Link de checkout');
  r.unavailable = uniq([...ALWAYS_UNAVAILABLE, ...missing, ...(ai?.unavailable ?? [])]);
  return r;
}

/** Leituras anteriores à M6: o relatório é reconstruído a partir de realAnalysis. */
function legacyReport(offer: WatchedOffer): OfferIntelReport {
  const ra = offer.realAnalysis!;
  const r = emptyReport();
  r.observed.headline = ra.observed.headings[0] ?? '';
  r.observed.prices = ra.observed.prices;
  r.observed.checkout = ra.observed.platforms;
  r.observed.funnelSteps = ra.inferred ? offer.funnelSteps : [];
  if (ra.inferred) {
    r.hypothesis.targetAudience = ra.inferred.targetAudience;
    r.hypothesis.promise = ra.inferred.promise;
    r.hypothesis.mechanism = ra.inferred.mechanism;
    r.hypothesis.positioning = ra.inferred.positioning;
    r.hypothesis.pains = ra.inferred.pains;
    r.hypothesis.angles = ra.inferred.differentiationOpportunities;
    r.hypothesis.adHook = ra.inferred.adHook;
  }
  if (!ra.observed.prices.length) r.unavailable.push('Preço');
  return r;
}

let seq = 0;
function versionId(nowIso: string): string {
  seq = (seq + 1) % 1000;
  return `v-${Date.parse(nowIso).toString(36)}-${seq.toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Relatório da oferta: o guardado, ou (para leituras antigas) um reconstruído
 * a partir de realAnalysis. Null em exemplos e ofertas só com anúncios.
 */
export function intelOf(offer: WatchedOffer): OfferIntel | null {
  if (offer.intel?.versions.length) return offer.intel;
  if (!offer.realAnalysis) return null;
  const ra = offer.realAnalysis;
  const [provider, model] = (ra.aiProvider ?? '').split(' · ');
  const v: OfferIntelVersion = {
    id: 'legacy',
    createdAt: ra.analyzedAt,
    source: 'ai',
    provider: ra.inferred ? provider || null : null,
    model: ra.inferred ? model || null : null,
    promptVersion: ra.inferred ? LEGACY_PROMPT_VERSION : null,
    usage: null,
    note: 'Leitura anterior à M6 (sem provas citadas nem avatar).',
    report: legacyReport(offer),
  };
  return { currentId: v.id, versions: [v] };
}

export function currentVersion(intel: OfferIntel): OfferIntelVersion {
  return intel.versions.find((v) => v.id === intel.currentId) ?? intel.versions[intel.versions.length - 1];
}

/** Junta uma versão e limita o histórico (a versão atual nunca sai). */
export function pushVersion(intel: OfferIntel | null, version: OfferIntelVersion): OfferIntel {
  const versions = [...(intel?.versions ?? []), version];
  while (versions.length > MAX_INTEL_VERSIONS) versions.shift();
  return { currentId: version.id, versions };
}

/** Nova versão a partir de uma análise com IA (ou só da página, se a IA falhou). */
export function versionFromAnalysis(res: AnalyzeUrlResponse, mainPriceRaw: string | null, nowIso: string): OfferIntelVersion {
  const usage = res.ai ? (res.usage ?? null) : null;
  return {
    id: versionId(nowIso),
    createdAt: nowIso,
    source: 'ai',
    provider: res.ai ? (usage?.provider ?? res.aiProvider?.split(' · ')[0] ?? null) : null,
    model: res.ai ? (usage?.model ?? res.aiProvider?.split(' · ')[1] ?? null) : null,
    promptVersion: res.ai ? (res.promptVersion ?? usage?.promptVersion ?? null) : null,
    usage,
    note: res.ai ? undefined : `Só dados da página. ${res.aiError ?? ''}`.trim(),
    report: reportFromAnalysis(res, mainPriceRaw),
  };
}

export type HypothesisPatch = Partial<Omit<OfferIntelReport['hypothesis'], 'unverifiedQuotes'>>;

function sameValue(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * Edição do utilizador: cria uma versão "utilizador" com a hipótese alterada.
 * O observado não se edita. Devolve null se nada mudou.
 */
export function editHypothesis(
  intel: OfferIntel,
  patch: HypothesisPatch,
  nowIso: string,
  unavailable?: string[]
): OfferIntel | null {
  const cur = currentVersion(intel);
  const clean: HypothesisPatch = {};
  for (const [k, v] of Object.entries(patch) as [keyof HypothesisPatch, unknown][]) {
    const value = Array.isArray(v) ? v.map((s) => String(s).trim()).filter(Boolean) : String(v ?? '').trim();
    if (!sameValue(value, cur.report.hypothesis[k])) (clean as Record<string, unknown>)[k] = value;
  }
  const nextUnavailable = unavailable?.map((s) => s.trim()).filter(Boolean);
  const unavailableChanged = nextUnavailable && !sameValue(nextUnavailable, cur.report.unavailable);
  if (!Object.keys(clean).length && !unavailableChanged) return null;
  const report: OfferIntelReport = {
    observed: cur.report.observed,
    hypothesis: { ...cur.report.hypothesis, ...clean },
    unavailable: unavailableChanged ? nextUnavailable! : cur.report.unavailable,
  };
  return pushVersion(intel, {
    id: versionId(nowIso),
    createdAt: nowIso,
    source: 'user',
    provider: null,
    model: null,
    promptVersion: cur.promptVersion,
    usage: null,
    basedOn: cur.id,
    report,
  });
}

/** Repor uma versão antiga: cria uma nova versão igual a ela (o histórico mantém-se). */
export function restoreVersion(intel: OfferIntel, versionIdToRestore: string, nowIso: string): OfferIntel | null {
  const target = intel.versions.find((v) => v.id === versionIdToRestore);
  if (!target || target.id === intel.currentId) return null;
  return pushVersion(intel, {
    id: versionId(nowIso),
    createdAt: nowIso,
    source: 'restore',
    provider: target.provider,
    model: target.model,
    promptVersion: target.promptVersion,
    usage: null,
    basedOn: target.id,
    report: target.report,
  });
}

/**
 * Campos da oferta que mostram a hipótese atual (cards, comparação, construtor).
 * Só se preenchem com valores não vazios.
 */
export function offerFieldsFromIntel(intel: OfferIntel): Partial<WatchedOffer> {
  const h = currentVersion(intel).report.hypothesis;
  const out: Partial<WatchedOffer> = { intel };
  if (h.promise) out.promise = h.promise;
  if (h.mechanism) out.mechanism = h.mechanism;
  if (h.targetAudience) out.targetAudience = h.targetAudience;
  if (h.angles.length) out.differentiationOpportunities = h.angles;
  if (h.adHook) out.adHook = h.adHook;
  return out;
}

// ---------------------------------------------------------------------------
// Apresentação, exportação e envio
// ---------------------------------------------------------------------------

export const SOURCE_LABEL: Record<OfferIntelVersion['source'], string> = {
  ai: 'IA',
  user: 'Editado por si',
  restore: 'Reposição',
};

export function describeVersion(v: OfferIntelVersion): string {
  const parts = [SOURCE_LABEL[v.source]];
  if (v.model) parts.push(v.model);
  if (v.promptVersion) parts.push(`prompt ${v.promptVersion}`);
  if (v.usage) {
    parts.push(`${v.usage.inputTokens + v.usage.outputTokens} tokens`);
    if (v.usage.costUsd !== null) parts.push(formatUsd(v.usage.costUsd));
  }
  return parts.join(' · ');
}

export function formatUsd(v: number): string {
  if (v === 0) return '0 USD';
  const pt = (n: number, digits: number) => n.toFixed(digits).replace(/0+$/, '').replace(/\.$/, '').replace('.', ',');
  if (v < 0.01) return `${pt(v * 100, 3)} cêntimos de USD`;
  return `${pt(v, v < 1 ? 3 : 2)} USD`;
}

const list = (items: string[]) => (items.length ? items.map((s) => `- ${s}`).join('\n') : '- —');
const quoted = (items: AiQuotedItem[]) =>
  items.length ? items.map((i) => `- ${i.text}\n  > "${i.quote}"`).join('\n') : '- —';

/** Relatório em Markdown, com as três partes separadas e a origem de cada versão. */
export function exportMarkdown(offer: WatchedOffer, intel: OfferIntel): string {
  const v = currentVersion(intel);
  const { observed: o, hypothesis: h, unavailable } = v.report;
  const ads = verifiedAds(offer);
  return [
    `# ${offer.title}`,
    '',
    `- URL: ${offer.url}`,
    `- Origem dos dados: ${STATUS_LABEL[offerStatus(offer)]}`,
    `- Versão: ${v.createdAt} · ${describeVersion(v)}`,
    '',
    '## 1. Observado na página',
    '',
    `**Headline:** ${o.headline || '—'}`,
    '',
    `**Subheadline:** ${o.subheadline || '—'}`,
    '',
    `**Preço principal:** ${o.mainPrice || 'Não visível'}${o.prices.length > 1 ? ` (todos: ${o.prices.join(' · ')})` : ''}`,
    '',
    `**CTA principal:** ${o.mainCta || '—'}`,
    '',
    '**Chamadas para ação:**',
    list(o.ctas),
    '',
    `**Checkout / plataformas:** ${o.checkout.join(', ') || '—'}`,
    '',
    '**Garantia:**',
    list(o.guarantees),
    '',
    '**Bónus:**',
    list(o.bonuses),
    '',
    '**Perguntas frequentes:**',
    list(o.faq),
    '',
    `**Blocos de depoimento (contados):** ${o.testimonialBlocks ?? '—'}`,
    '',
    '**Provas (com excerto da página):**',
    quoted(o.proofs),
    '',
    '**O que inclui (com excerto da página):**',
    quoted(o.offerStack),
    '',
    '**Funil visível:**',
    list(o.funnelSteps),
    '',
    `**Anúncios na Meta Ad Library:** ${ads ? `${ads.activeAds} ativos · ${ads.daysRunning} dias no ar (verificado)` : 'sem dados recolhidos'}`,
    '',
    '## 2. Hipótese da IA (interpretação, não é facto)',
    '',
    `**Avatar:** ${h.avatar || '—'}`,
    '',
    `**Público-alvo:** ${h.targetAudience || '—'}`,
    '',
    `**Promessa:** ${h.promise || '—'}`,
    '',
    `**Mecanismo:** ${h.mechanism || '—'}`,
    '',
    `**Posicionamento:** ${h.positioning || '—'}`,
    '',
    '**Dores:**',
    list(h.pains),
    '',
    '**Desejos:**',
    list(h.desires),
    '',
    '**Objeções:**',
    list(h.objections),
    '',
    '**Estrutura de argumentação:**',
    list(h.argumentStructure),
    '',
    '**Order bumps prováveis:**',
    list(h.orderBumps),
    '',
    '**Upsells prováveis:**',
    list(h.upsells),
    '',
    '**Ângulos de diferenciação:**',
    list(h.angles),
    '',
    `**Gancho de anúncio:** ${h.adHook || '—'}`,
    // As citações não encontradas não são reproduzidas (podem ser invenção da IA); só se contam.
    ...(h.unverifiedQuotes.length ? ['', `_${unverifiedNote(h.unverifiedQuotes.length)}_`] : []),
    '',
    '## 3. Não disponível',
    '',
    list(unavailable),
    '',
  ].join('\n');
}

export function unverifiedNote(n: number): string {
  return n === 1
    ? '1 citação da IA não foi encontrada na página e foi descartada.'
    : `${n} citações da IA não foram encontradas na página e foram descartadas.`;
}

export function exportJson(offer: WatchedOffer, intel: OfferIntel): string {
  return JSON.stringify(
    {
      offer: { id: offer.id, title: offer.title, url: offer.url, niche: offer.niche, status: offerStatus(offer) },
      current: currentVersion(intel),
      versions: intel.versions.map(({ report: _r, ...meta }) => meta),
    },
    null,
    2
  );
}

/** Nome de ficheiro seguro para exportar. */
export function exportFileName(offer: WatchedOffer, ext: 'md' | 'json'): string {
  const slug =
    offer.title
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 50) || 'oferta';
  return `relatorio-${slug}.${ext}`;
}

/** Briefing para o construtor de concepções: avatar, dores, mecanismo e ângulo. */
export function conceptionBrief(offer: WatchedOffer, intel: OfferIntel | null): { ideaInput: string; nicheHint: string } {
  if (!intel) {
    return {
      ideaInput: `Inspirado em "${offer.title}": ${offer.promise}. Mecanismo de referência: ${offer.mechanism}.`,
      nicheHint: offer.niche,
    };
  }
  const h = currentVersion(intel).report.hypothesis;
  const lines = [
    `Oferta de referência: "${offer.title}" (${offer.url}). Criar uma oferta própria e diferenciada, sem copiar marca nem textos.`,
    h.avatar || h.targetAudience ? `Avatar: ${h.avatar || h.targetAudience}` : '',
    h.pains.length ? `Dores: ${h.pains.join('; ')}` : '',
    h.desires.length ? `Desejos: ${h.desires.join('; ')}` : '',
    h.mechanism ? `Mecanismo de referência: ${h.mechanism}` : '',
    h.angles.length ? `Ângulo a explorar: ${h.angles[0]}` : '',
    h.objections.length ? `Objeções a responder: ${h.objections.join('; ')}` : '',
  ];
  return { ideaInput: lines.filter(Boolean).join('\n'), nicheHint: offer.niche };
}

/** Linhas da comparação por campo (M6). Só o que está no relatório; "—" = sem dados. */
export const INTEL_COMPARE_ROWS: { label: string; value: (o: WatchedOffer) => string }[] = [
  { label: 'Promessa', value: (o) => fromIntel(o, (r) => r.hypothesis.promise) || o.promise },
  { label: 'Mecanismo', value: (o) => fromIntel(o, (r) => r.hypothesis.mechanism) || o.mechanism },
  { label: 'Avatar', value: (o) => fromIntel(o, (r) => r.hypothesis.avatar || r.hypothesis.targetAudience) || o.targetAudience || '—' },
  { label: 'Preço', value: (o) => fromIntel(o, (r) => r.observed.mainPrice) || (o.priceNumericEur > 0 ? o.priceDisplay : 'Não visível') },
  { label: 'CTA', value: (o) => fromIntel(o, (r) => r.observed.mainCta || r.observed.ctas[0] || '') || '—' },
  { label: 'Garantia', value: (o) => fromIntel(o, (r) => r.observed.guarantees[0] ?? '') || '—' },
  { label: 'Funil', value: (o) => fromIntel(o, (r) => r.observed.funnelSteps.join(' → ')) || o.funnelSteps.join(' → ') },
];

function fromIntel(o: WatchedOffer, pick: (r: OfferIntelReport) => string): string {
  const intel = intelOf(o);
  return intel ? pick(currentVersion(intel).report).trim() : '';
}
