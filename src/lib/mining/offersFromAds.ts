/**
 * Agrupa anúncios reais da Meta Ad Library em ofertas (WatchedOffer).
 * Uma oferta = mesmo anunciante + mesma página de destino.
 * Todos os números vêm dos anúncios observados; nada é estimado.
 */
import type { CountryName, WatchedOffer } from '../../types/radar';
import type { AdRecord, SearchAdsResponse } from './analysisTypes';

const NOT_ANALYZED = 'Não analisado: use "Analisar URL" na página de destino';
const DAY = 86_400_000;

const COUNTRY_NAMES: Partial<Record<string, CountryName | 'EUA'>> = {
  PT: 'Portugal',
  BR: 'Brasil',
  ES: 'Espanha',
  US: 'EUA',
};

/** Página de destino sem parâmetros de rastreio (utm, fbclid…). */
export function landingKey(url: string | null): string {
  if (!url) return '';
  try {
    const u = new URL(url);
    return `${u.hostname.replace(/^www\./, '')}${u.pathname.replace(/\/+$/, '')}`.toLowerCase();
  } catch {
    return '';
  }
}

/** Dias desde a data de início mais antiga até à data da pesquisa. */
export function daysSince(startIso: string | null, refIso: string): number {
  if (!startIso) return 0;
  const diff = Date.parse(refIso) - Date.parse(startIso);
  return Number.isFinite(diff) && diff > 0 ? Math.floor(diff / DAY) : 0;
}

export function offersFromAds(res: SearchAdsResponse, opts: { idPrefix: string; fallbackImageUrl: string }): WatchedOffer[] {
  const groups = new Map<string, AdRecord[]>();
  for (const ad of res.ads) {
    const key = `${ad.pageId || ad.pageName}|${landingKey(ad.linkUrl)}`;
    groups.set(key, [...(groups.get(key) ?? []), ad]);
  }

  const offers = [...groups.values()].map((ads, i) => {
    const active = ads.filter((a) => a.isActive);
    const earliest = ads
      .map((a) => a.startDate)
      .filter((d): d is string => !!d)
      .sort()[0] ?? null;
    const main = [...ads].sort((a, b) => b.variations - a.variations)[0];
    const host = landingKey(main.linkUrl).split('/')[0];
    const activeAds = active.reduce((s, a) => s + a.variations, 0);
    const daysRunning = daysSince(earliest, res.searchedAt);

    const offer: WatchedOffer = {
      id: `${opts.idPrefix}-${i}`,
      title: main.title || main.pageName,
      niche: `Pesquisa: ${res.query}`,
      countryCode: res.country === 'ALL' ? '—' : res.country,
      countryName: COUNTRY_NAMES[res.country],
      platform: 'Meta Ad Library',
      priceDisplay: 'Preço não visível no anúncio',
      priceNumericEur: 0,
      activeAds,
      daysRunning,
      // Sem estimativas: "em destaque" fica desligado; os números estão à vista.
      isHot: false,
      imageUrl: ads.find((a) => a.imageUrl)?.imageUrl ?? opts.fallbackImageUrl,
      imageAlt: `Anúncio de ${main.pageName}`,
      url: main.linkUrl ?? res.libraryUrl,
      targetAudience: NOT_ANALYZED,
      promise: NOT_ANALYZED,
      mechanism: NOT_ANALYZED,
      funnelSteps: [
        `Anúncio na Meta (${[...new Set(ads.map((a) => a.displayFormat).filter(Boolean))].join(', ') || 'formato não indicado'})`,
        host ? `Página de destino: ${host}` : 'Página de destino não indicada',
      ],
      differentiationOpportunities: [],
      source: `Meta Ad Library (Apify) · "${res.query}" · ${res.country === 'ALL' ? 'todos os países' : res.country} · ${new Date(res.searchedAt).toLocaleDateString('pt-PT')}`,
      isFictionalDemo: false,
      adHook: main.body || main.title || '(anúncio sem texto)',
      isWatched: false,
      adEvidence: {
        query: res.query,
        country: res.country,
        libraryUrl: res.libraryUrl,
        searchedAt: res.searchedAt,
        sampleSize: res.ads.length,
        ads: ads.slice(0, 10),
      },
    };
    return offer;
  });

  // Mais anúncios ativos primeiro; em empate, há mais tempo no ar.
  return offers.sort((a, b) => b.activeAds - a.activeAds || b.daysRunning - a.daysRunning);
}
