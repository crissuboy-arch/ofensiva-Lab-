/// <reference types="node" />
/**
 * Pesquisa de anúncios na Meta Ad Library através do Actor oficial
 * apify/facebook-ads-scraper. Corre só no servidor (token nunca vai ao browser).
 *
 * Controlo de custos: cada pedido leva resultsLimit, maxItems e
 * maxTotalChargeUsd, por isso o Apify nunca cobra mais do que o limite.
 */
import {
  ADS_PER_SEARCH,
  APIFY_PRICE_PER_AD_USD,
  type AdLibraryCountry,
  type AdRecord,
} from '../../src/lib/mining/analysisTypes.js';

export const APIFY_ACTOR = 'apify~facebook-ads-scraper';

export function buildAdLibraryUrl(query: string, country: AdLibraryCountry): string {
  const params = new URLSearchParams({
    active_status: 'active',
    ad_type: 'all',
    country,
    q: query,
    search_type: 'keyword_unordered',
    media_type: 'all',
  });
  return `https://www.facebook.com/ads/library/?${params}`;
}

/** Limite máximo de gasto para uma pesquisa (com pequena margem de arredondamento). */
export function maxChargeUsd(limit = ADS_PER_SEARCH): number {
  return Math.round((limit * APIFY_PRICE_PER_AD_USD + 0.01) * 1000) / 1000;
}

type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Raw) : {});
const arr = (v: unknown): Raw[] => (Array.isArray(v) ? v.map(obj) : []);
const text = (v: unknown, max: number): string => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const httpUrl = (v: unknown): string | null => {
  if (typeof v !== 'string') return null;
  try {
    const u = new URL(v);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : null;
  } catch {
    return null;
  }
};
const isoFrom = (formatted: unknown, epochSeconds: unknown): string | null => {
  if (typeof formatted === 'string' && !Number.isNaN(Date.parse(formatted))) return new Date(formatted).toISOString();
  if (typeof epochSeconds === 'number' && epochSeconds > 0) return new Date(epochSeconds * 1000).toISOString();
  return null;
};

/** Normaliza um item do Apify: só campos observados, com tamanhos limitados. */
export function normalizeAd(item: unknown): AdRecord | null {
  const it = obj(item);
  const snap = obj(it.snapshot);
  const card = arr(snap.cards)[0] ?? {};
  const image = arr(snap.images)[0] ?? {};
  const video = arr(snap.videos)[0] ?? {};
  const id = text(it.adArchiveID ?? it.adArchiveId, 40);
  if (!id) return null;
  const body = text(obj(snap.body).text, 600) || text(card.body, 600);
  return {
    adArchiveId: id,
    pageId: text(it.pageID ?? it.pageId ?? snap.pageId, 40),
    pageName: text(it.pageName ?? snap.pageName, 120) || 'Anunciante sem nome',
    isActive: it.isActive === true,
    startDate: isoFrom(it.startDateFormatted, it.startDate),
    endDate: isoFrom(it.endDateFormatted, it.endDate),
    variations: typeof it.collationCount === 'number' && it.collationCount > 0 ? Math.floor(it.collationCount) : 1,
    body,
    title: text(snap.title, 160) || text(card.title, 160),
    ctaText: text(snap.ctaText, 40) || text(card.ctaText, 40),
    linkUrl: httpUrl(snap.linkUrl) ?? httpUrl(card.linkUrl),
    displayFormat: text(snap.displayFormat, 20),
    imageUrl:
      httpUrl(image.resizedImageUrl) ??
      httpUrl(image.originalImageUrl) ??
      httpUrl(video.videoPreviewImageUrl) ??
      httpUrl(card.resizedImageUrl) ??
      httpUrl(card.originalImageUrl) ??
      null,
    platforms: (Array.isArray(it.publisherPlatform) ? it.publisherPlatform : [])
      .filter((p): p is string => typeof p === 'string')
      .slice(0, 6),
  };
}

export class ApifyError extends Error {}

export async function searchAdLibrary(
  token: string,
  query: string,
  country: AdLibraryCountry,
  opts: { limit?: number; timeoutMs?: number; fetchImpl?: typeof fetch } = {}
): Promise<{ libraryUrl: string; ads: AdRecord[] }> {
  const limit = opts.limit ?? ADS_PER_SEARCH;
  const libraryUrl = buildAdLibraryUrl(query, country);
  const input = {
    startUrls: [{ url: libraryUrl }],
    resultsLimit: limit,
    activeStatus: 'active',
    // Extras pagos ou lentos desligados.
    isDetailsPerAd: false,
    includeAboutPage: false,
    enrichWithEcommerceData: false,
    onlyTotal: false,
  };
  const timeoutMs = opts.timeoutMs ?? 150_000;
  const qs = new URLSearchParams({
    timeout: String(Math.floor(timeoutMs / 1000) - 10),
    maxItems: String(limit),
    maxTotalChargeUsd: String(maxChargeUsd(limit)),
  });
  const res = await (opts.fetchImpl ?? fetch)(
    `https://api.apify.com/v2/acts/${APIFY_ACTOR}/run-sync-get-dataset-items?${qs}`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
      signal: AbortSignal.timeout(timeoutMs),
    }
  );
  const body = (await res.json().catch(() => null)) as unknown;
  if (!res.ok) {
    const msg = text(obj(obj(body).error).message, 200);
    if (res.status === 402) throw new ApifyError('A conta Apify não tem créditos suficientes.');
    if (res.status === 408) throw new ApifyError('A pesquisa no Apify demorou demasiado tempo.');
    throw new ApifyError(`O Apify respondeu ${res.status}${msg ? `: ${msg}` : ''}.`);
  }
  if (!Array.isArray(body)) throw new ApifyError('Resposta inesperada do Apify.');
  const seen = new Set<string>();
  const ads: AdRecord[] = [];
  for (const item of body.slice(0, limit)) {
    const ad = normalizeAd(item);
    if (ad && !seen.has(ad.adArchiveId)) {
      seen.add(ad.adArchiveId);
      ads.push(ad);
    }
  }
  return { libraryUrl, ads };
}
