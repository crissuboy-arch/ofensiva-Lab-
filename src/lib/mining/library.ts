/**
 * Biblioteca de ofertas da Mineração (M5): estado de cada oferta, datas,
 * deduplicação, filtros, ordenação, vitrine e persistência do catálogo.
 * Funções puras, sem React, para poderem ser testadas.
 *
 * Regra: nenhum número aparece sem fonte. Indicadores de anúncios só existem
 * nas ofertas com `adEvidence` (Meta Ad Library via Apify).
 */
import type { OfferIntel, OfferIntelVersion, WatchedOffer } from '../../types/radar';

/** Versões do relatório guardadas por oferta (M6). */
export const MAX_INTEL_VERSIONS = 20;

/** Junta os históricos de relatório de duas cópias da mesma oferta (sem duplicar versões). */
export function mergeIntel(prev: OfferIntel | undefined, incoming: OfferIntel | undefined): OfferIntel | undefined {
  if (!prev?.versions.length) return incoming;
  if (!incoming?.versions.length) return prev;
  const byId = new Map<string, OfferIntelVersion>();
  for (const v of [...prev.versions, ...incoming.versions]) byId.set(v.id, v);
  const versions = [...byId.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  // Uma nova leitura em que a IA falhou fica no histórico, mas não substitui uma versão com IA.
  const incomingCur = incoming.versions.find((v) => v.id === incoming.currentId);
  const prevCur = prev.versions.find((v) => v.id === prev.currentId);
  const interpreted = (v?: OfferIntelVersion) => !!v && (v.source !== 'ai' || !!v.model);
  const currentId = incomingCur && !interpreted(incomingCur) && interpreted(prevCur) ? prev.currentId : incoming.currentId;
  while (versions.length > MAX_INTEL_VERSIONS) {
    versions.splice(versions.findIndex((v) => v.id !== currentId), 1);
  }
  return { currentId, versions };
}

export type OfferStatus = 'demo' | 'url' | 'url-ai' | 'ads';

export const STATUS_LABEL: Record<OfferStatus, string> = {
  demo: 'Exemplo fictício',
  url: 'Leitura real',
  'url-ai': 'Leitura real + IA',
  ads: 'Anúncios reais (Meta)',
};

export function offerStatus(o: WatchedOffer): OfferStatus {
  if (o.isFictionalDemo !== false) return 'demo';
  if (o.realAnalysis) return o.realAnalysis.inferred ? 'url-ai' : 'url';
  if (o.adEvidence) return 'ads';
  return 'url';
}

export const isRealOffer = (o: WatchedOffer) => o.isFictionalDemo === false;

/** Data em que a oferta foi descoberta (ISO) ou null para exemplos sem data. */
export function discoveredAt(o: WatchedOffer): string | null {
  return o.discoveredAt ?? o.adEvidence?.searchedAt ?? o.realAnalysis?.analyzedAt ?? null;
}

/** Última atualização: a análise ou pesquisa mais recente. */
export function updatedAt(o: WatchedOffer): string | null {
  const dates = [o.updatedAt, o.realAnalysis?.analyzedAt, o.adEvidence?.searchedAt, discoveredAt(o)].filter(
    (d): d is string => !!d && !Number.isNaN(Date.parse(d))
  );
  return dates.sort().at(-1) ?? null;
}

export function offerLanguage(o: WatchedOffer): string | null {
  const lang = o.realAnalysis?.observed.language;
  return lang ? lang.slice(0, 2).toLowerCase() : null;
}

/** Indicadores de anúncios verificados, ou null se a oferta não tem fonte de anúncios. */
export function verifiedAds(o: WatchedOffer): { activeAds: number; daysRunning: number; sample: number } | null {
  if (!o.adEvidence) return null;
  return { activeAds: o.activeAds, daysRunning: o.daysRunning, sample: o.adEvidence.ads.length };
}

/** URL comparável: sem protocolo, www, barra final, parâmetros de rastreio nem âncora. */
export function normalizeOfferUrl(url: string | undefined | null): string {
  if (!url) return '';
  try {
    const u = new URL(url);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'facebook.com' && u.pathname.startsWith('/ads/library')) return ''; // pesquisa, não uma página
    return `${host}${u.pathname.replace(/\/+$/, '')}`.toLowerCase();
  } catch {
    return '';
  }
}

function unionOrUndefined(a?: string[], b?: string[]): string[] | undefined {
  const all = [...new Set([...(a ?? []), ...(b ?? [])])];
  return all.length ? all : undefined;
}

/** O que a ficha da oferta pode alterar: marcas do utilizador e o relatório (M6) com os campos que dele dependem. */
export type OfferUserPatch = Partial<
  Pick<WatchedOffer, 'collections' | 'notes' | 'intel' | 'promise' | 'mechanism' | 'targetAudience' | 'differentiationOpportunities' | 'adHook'>
>;

/** Campos que pertencem ao utilizador e nunca se perdem numa atualização. */
const USER_FIELDS = ['isWatched', 'collections', 'notes'] as const;

/**
 * Junta uma oferta nova à lista. Se já existir uma oferta real com o mesmo URL,
 * atualiza-a em vez de duplicar: mantém o id, as marcas do utilizador, a data
 * de descoberta e as evidências que a nova leitura não traz.
 */
export function mergeOffer(
  list: WatchedOffer[],
  incoming: WatchedOffer,
  nowIso = new Date().toISOString()
): { list: WatchedOffer[]; id: string; merged: boolean } {
  const key = isRealOffer(incoming) ? normalizeOfferUrl(incoming.url) : '';
  const idx = key ? list.findIndex((o) => isRealOffer(o) && normalizeOfferUrl(o.url) === key) : -1;
  if (idx < 0) {
    const fresh = { ...incoming, discoveredAt: incoming.discoveredAt ?? nowIso, updatedAt: nowIso };
    return { list: [fresh, ...list], id: fresh.id, merged: false };
  }
  const prev = list[idx];
  const merged: WatchedOffer = {
    ...prev,
    ...incoming,
    id: prev.id,
    isWatched: prev.isWatched || incoming.isWatched,
    collections: unionOrUndefined(prev.collections, incoming.collections),
    notes: prev.notes?.trim() ? prev.notes : incoming.notes,
    discoveredAt: discoveredAt(prev) ?? nowIso,
    updatedAt: nowIso,
    realAnalysis: incoming.realAnalysis ?? prev.realAnalysis,
    intel: mergeIntel(prev.intel, incoming.intel),
    adEvidence: incoming.adEvidence ?? prev.adEvidence,
    // Os números de anúncios só vêm da pesquisa de anúncios; uma leitura de URL não os apaga.
    activeAds: incoming.adEvidence ? incoming.activeAds : prev.activeAds,
    daysRunning: incoming.adEvidence ? incoming.daysRunning : prev.daysRunning,
  };
  // Uma oferta só de anúncios não tem análise da página: não substitui o que a IA já leu.
  if (!incoming.realAnalysis && prev.realAnalysis) {
    for (const f of ['title', 'niche', 'targetAudience', 'promise', 'mechanism', 'funnelSteps', 'differentiationOpportunities', 'priceDisplay', 'priceNumericEur', 'imageUrl', 'imageAlt', 'adHook', 'source'] as const) {
      (merged as unknown as Record<string, unknown>)[f] = prev[f];
    }
  }
  // Nova leitura em que a IA falhou: os factos da página atualizam, a interpretação anterior mantém-se.
  if (incoming.realAnalysis && !incoming.realAnalysis.inferred && prev.realAnalysis?.inferred) {
    for (const f of ['title', 'niche', 'targetAudience', 'promise', 'mechanism', 'funnelSteps', 'differentiationOpportunities', 'adHook'] as const) {
      (merged as unknown as Record<string, unknown>)[f] = prev[f];
    }
    merged.realAnalysis = { ...incoming.realAnalysis, inferred: prev.realAnalysis.inferred, aiProvider: prev.realAnalysis.aiProvider };
  }
  const next = list.filter((_, i) => i !== idx);
  return { list: [merged, ...next], id: prev.id, merged: true };
}

/** Junta duplicados que já estejam guardados (mesmo URL), mantendo a primeira ocorrência. */
export function dedupeOffers(list: WatchedOffer[]): WatchedOffer[] {
  const seen = new Map<string, number>();
  const out: WatchedOffer[] = [];
  for (const o of list) {
    const key = isRealOffer(o) ? normalizeOfferUrl(o.url) : '';
    const at = key ? seen.get(key) : undefined;
    if (at === undefined) {
      if (key) seen.set(key, out.length);
      out.push(o);
      continue;
    }
    // Duplicado mais antigo (mais abaixo na lista): junta-o à ocorrência mais recente.
    const kept = out[at];
    const { list: merged } = mergeOffer([o], kept, updatedAt(kept) ?? undefined);
    out[at] = { ...merged[0], id: kept.id };
  }
  return out;
}

// --- Catálogo de exemplos: só as marcas do utilizador são guardadas -------------

/** True se o utilizador mudou alguma coisa num exemplo do catálogo (guardar, coleção, nota). */
export function catalogTouched(o: WatchedOffer, original: WatchedOffer): boolean {
  return (
    !!o.isWatched !== !!original.isWatched ||
    (o.collections?.length ?? 0) > 0 ||
    !!o.notes?.trim()
  );
}

/** Aplica ao catálogo as marcas guardadas, sem deixar o conteúdo guardado substituir o do código. */
export function applyCatalogMarks(catalog: WatchedOffer[], stored: WatchedOffer[]): WatchedOffer[] {
  const byId = new Map(stored.map((o) => [o.id, o]));
  return catalog.map((c) => {
    const s = byId.get(c.id);
    if (!s) return c;
    const marks: Partial<WatchedOffer> = {};
    for (const f of USER_FIELDS) if (s[f] !== undefined) (marks as Record<string, unknown>)[f] = s[f];
    return { ...c, ...marks };
  });
}

// --- Coleções -----------------------------------------------------------------

export function allCollections(offers: WatchedOffer[]): string[] {
  return [...new Set(offers.flatMap((o) => o.collections ?? []))].sort((a, b) => a.localeCompare(b, 'pt'));
}

export function toggleCollection(o: WatchedOffer, name: string): WatchedOffer {
  const clean = name.replace(/\s+/g, ' ').trim().slice(0, 40);
  if (!clean) return o;
  const has = o.collections?.includes(clean);
  const collections = has ? o.collections!.filter((c) => c !== clean) : [...(o.collections ?? []), clean];
  return { ...o, collections: collections.length ? collections : undefined };
}

// --- Filtros e ordenação --------------------------------------------------------

export type LibrarySort = 'recent' | 'updated' | 'price-asc' | 'price-desc' | 'ads';
export type SourceFilter = 'all' | 'real' | OfferStatus;
export type DateFilter = 'all' | '7d' | '30d';

export interface LibraryFilters {
  text: string;
  country: string; // 'Todos' ou nome do país
  niche: string; // 'Todas' ou nicho
  platform: string; // 'Todas' ou plataforma
  priceRange: 'all' | 'under-19' | '20-29' | '30-plus';
  language: string; // 'all' ou código (pt, es, en…)
  source: SourceFilter;
  date: DateFilter;
  collection: string; // 'all', 'saved' ou nome da coleção
}

export const DEFAULT_FILTERS: LibraryFilters = {
  text: '',
  country: 'Todos',
  niche: 'Todas',
  platform: 'Todas',
  priceRange: 'all',
  language: 'all',
  source: 'all',
  date: 'all',
  collection: 'all',
};

export function hasActiveFilters(f: LibraryFilters): boolean {
  return (Object.keys(DEFAULT_FILTERS) as (keyof LibraryFilters)[]).some((k) => f[k] !== DEFAULT_FILTERS[k] && !(k === 'text' && !f.text.trim()));
}

export function filterOffers(offers: WatchedOffer[], f: LibraryFilters, now = Date.now()): WatchedOffer[] {
  const words = f.text.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return offers.filter((o) => {
    if (f.country !== 'Todos' && o.countryName !== f.country) return false;
    if (f.niche !== 'Todas' && o.niche !== f.niche) return false;
    if (f.platform !== 'Todas' && o.platform !== f.platform) return false;
    // Ofertas sem preço visível (0) não entram em filtros de preço.
    if (f.priceRange !== 'all' && o.priceNumericEur <= 0) return false;
    if (f.priceRange === 'under-19' && o.priceNumericEur > 19) return false;
    if (f.priceRange === '20-29' && (o.priceNumericEur < 20 || o.priceNumericEur > 29)) return false;
    if (f.priceRange === '30-plus' && o.priceNumericEur < 30) return false;
    if (f.language !== 'all' && offerLanguage(o) !== f.language) return false;
    if (f.source === 'real' && !isRealOffer(o)) return false;
    if (f.source !== 'all' && f.source !== 'real' && offerStatus(o) !== f.source) return false;
    if (f.date !== 'all') {
      const d = discoveredAt(o);
      const days = f.date === '7d' ? 7 : 30;
      if (!d || now - Date.parse(d) > days * 86_400_000) return false;
    }
    if (f.collection === 'saved' && !o.isWatched) return false;
    if (f.collection !== 'all' && f.collection !== 'saved' && !o.collections?.includes(f.collection)) return false;
    if (words.length) {
      const hay = [
        o.title, o.niche, o.url, o.promise, o.mechanism, o.targetAudience, o.source, o.platform, o.adHook,
        o.notes, ...(o.collections ?? []), o.countryName, o.countryCode,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!words.every((w) => hay.includes(w))) return false;
    }
    return true;
  });
}

const time = (d: string | null) => (d ? Date.parse(d) : 0);

export function sortOffers(offers: WatchedOffer[], sort: LibrarySort): WatchedOffer[] {
  const list = [...offers];
  const realFirst = (a: WatchedOffer, b: WatchedOffer) => Number(isRealOffer(b)) - Number(isRealOffer(a));
  switch (sort) {
    case 'recent':
      return list.sort((a, b) => realFirst(a, b) || time(discoveredAt(b)) - time(discoveredAt(a)));
    case 'updated':
      return list.sort((a, b) => realFirst(a, b) || time(updatedAt(b)) - time(updatedAt(a)));
    case 'price-asc':
    case 'price-desc': {
      // Sem preço visível vai sempre para o fim.
      const dir = sort === 'price-asc' ? 1 : -1;
      return list.sort((a, b) => {
        if (!a.priceNumericEur !== !b.priceNumericEur) return a.priceNumericEur ? -1 : 1;
        return dir * (a.priceNumericEur - b.priceNumericEur);
      });
    }
    case 'ads':
      // Só conta anúncios verificados; o resto fica depois, por ordem de descoberta.
      return list.sort((a, b) => {
        const va = verifiedAds(a);
        const vb = verifiedAds(b);
        if (!!va !== !!vb) return va ? -1 : 1;
        if (va && vb) return vb.activeAds - va.activeAds || vb.daysRunning - va.daysRunning;
        return time(discoveredAt(b)) - time(discoveredAt(a));
      });
  }
}

// --- Vitrine --------------------------------------------------------------------

export interface NicheGroup {
  niche: string;
  offers: WatchedOffer[];
  realCount: number;
}

export interface Trend {
  niche: string;
  realOffers: number;
  /** Soma de anúncios ativos observados; null se nenhuma oferta do nicho tem anúncios verificados. */
  verifiedActiveAds: number | null;
  lastSeen: string | null;
}

export interface Showcase {
  featured: WatchedOffer | null;
  /** Ofertas reais mais recentes; se não houver, exemplos (marcados como tal). */
  recent: WatchedOffer[];
  recentAreDemo: boolean;
  saved: WatchedOffer[];
  analyzed: WatchedOffer[];
  withAds: WatchedOffer[];
  byNiche: NicheGroup[];
  trends: Trend[];
}

/** Mínimo de ofertas reais do mesmo nicho para mostrar uma tendência. */
export const TREND_MIN_REAL_OFFERS = 3;

export function buildShowcase(offers: WatchedOffer[], perRow = 8): Showcase {
  const real = sortOffers(offers.filter(isRealOffer), 'recent');
  const demo = offers.filter((o) => !isRealOffer(o));
  const saved = sortOffers(offers.filter((o) => o.isWatched), 'recent');

  const groups = new Map<string, WatchedOffer[]>();
  for (const o of offers) groups.set(o.niche, [...(groups.get(o.niche) ?? []), o]);
  const byNiche = [...groups.entries()]
    .map(([niche, list]) => ({ niche, offers: sortOffers(list, 'recent'), realCount: list.filter(isRealOffer).length }))
    .sort((a, b) => b.realCount - a.realCount || b.offers.length - a.offers.length || a.niche.localeCompare(b.niche, 'pt'));

  const trends = byNiche
    .filter((g) => g.realCount >= TREND_MIN_REAL_OFFERS)
    .map((g) => {
      const realList = g.offers.filter(isRealOffer);
      const withAds = realList.map(verifiedAds).filter((v): v is NonNullable<typeof v> => !!v);
      return {
        niche: g.niche,
        realOffers: realList.length,
        verifiedActiveAds: withAds.length ? withAds.reduce((s, v) => s + v.activeAds, 0) : null,
        lastSeen: realList.map(discoveredAt).filter((d): d is string => !!d).sort().at(-1) ?? null,
      };
    });

  return {
    featured: saved.find(isRealOffer) ?? real[0] ?? saved[0] ?? demo[0] ?? null,
    recent: (real.length ? real : demo).slice(0, perRow),
    recentAreDemo: real.length === 0,
    saved: saved.slice(0, perRow),
    analyzed: real.filter((o) => o.realAnalysis).slice(0, perRow),
    withAds: sortOffers(real.filter((o) => o.adEvidence), 'ads').slice(0, perRow),
    byNiche,
    trends,
  };
}
