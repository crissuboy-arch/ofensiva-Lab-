/**
 * Converte a resposta real do endpoint numa WatchedOffer (o formato que a
 * Mineração já mostra). Só usa dados lidos da página ou da IA; o que faltar
 * fica explicitamente marcado como não identificado.
 */
import type { CountryName, MiningPlatform, OfferRealAnalysis, WatchedOffer } from '../../types/radar';
import type { AnalyzeUrlResponse, DetectedPrice } from './analysisTypes';
import { pushVersion, versionFromAnalysis } from './report';

const NOT_FOUND = 'Não identificado na página';
/** Campo interpretativo sem IA: não se preenche com suposições. */
const NO_AI = 'Não interpretado (IA indisponível)';

/** Taxas aproximadas, só para ordenar e filtrar por faixa de preço. */
const APPROX_EUR: Record<DetectedPrice['currency'], number> = { EUR: 1, BRL: 0.17, USD: 0.92 };

const COUNTRY_NAMES: Record<string, CountryName | 'EUA'> = {
  PT: 'Portugal',
  BR: 'Brasil',
  ES: 'Espanha',
  US: 'EUA',
};

export function inferCountryCode(res: AnalyzeUrlResponse): string {
  const fromAi = res.ai?.countryCode;
  if (fromAi) return fromAi;
  const { host, language, prices } = res.page;
  if (/\.br$/.test(host) || prices[0]?.currency === 'BRL' || /^pt-br/i.test(language ?? '')) return 'BR';
  if (/\.pt$/.test(host) || /^pt(-pt)?$/i.test(language ?? '')) return 'PT';
  if (/\.es$/.test(host) || /^es/i.test(language ?? '')) return 'ES';
  if (prices[0]?.currency === 'USD' || /^en/i.test(language ?? '')) return 'US';
  return '';
}

/** Escolhe o preço principal: o que a IA indicou, se coincidir com um detetado; senão o primeiro. */
export function pickMainPrice(res: AnalyzeUrlResponse): DetectedPrice | null {
  const { prices } = res.page;
  if (!prices.length) return null;
  const hint = res.ai?.mainPrice?.replace(/\s/g, '');
  if (hint) {
    // Só aceita a indicação da IA se apontar para um preço que está na página.
    const match =
      prices.find((p) => p.raw.replace(/\s/g, '') === hint) ??
      [...prices]
        .sort((x, y) => y.raw.length - x.raw.length)
        .find((p) => {
          const raw = p.raw.replace(/\s/g, '');
          const at = hint.indexOf(raw);
          // O preço tem de aparecer inteiro (não "R$ 3,9" dentro de "R$ 3,90").
          return at >= 0 && !/[\d,.]/.test(hint.charAt(at + raw.length)) && !/\d/.test(hint.charAt(at - 1));
        });
    if (match) return match;
  }
  return prices[0];
}

export function offerFromAnalysis(
  res: AnalyzeUrlResponse,
  opts: { id: string; fallbackImageUrl: string; platform?: MiningPlatform; niche?: string; now?: Date }
): WatchedOffer {
  const { page, ai } = res;
  const countryCode = inferCountryCode(res);
  const price = pickMainPrice(res);
  const steps = ai?.funnelSteps.length
    ? ai.funnelSteps
    : ['Página de vendas analisada', ...page.platforms.slice(0, 2).map((p) => `Checkout / tecnologia: ${p}`)];
  const sourceParts = ['Leitura real', page.host, res.aiProvider ? `IA (${res.aiProvider})` : 'sem IA'];
  const now = opts.now ?? new Date();

  return {
    id: opts.id,
    title: ai?.title || page.title || page.host,
    niche: ai?.niche || opts.niche || 'Por classificar',
    countryCode: countryCode || '—',
    countryName: COUNTRY_NAMES[countryCode],
    platform: opts.platform ?? 'Página Direta / SEO',
    priceDisplay: price ? `${countryCode ? `${countryCode} · ` : ''}${price.raw}` : 'Preço não visível na página',
    priceNumericEur: price ? Math.round(price.amount * APPROX_EUR[price.currency] * 100) / 100 : 0,
    // Sem dados de anúncios nesta leitura: ficam a zero, não são estimados.
    activeAds: 0,
    daysRunning: 0,
    isHot: false,
    imageUrl: page.imageUrl || opts.fallbackImageUrl,
    imageAlt: page.imageUrl ? `Imagem de partilha de ${page.host}` : `Sem imagem própria em ${page.host}`,
    url: page.finalUrl,
    targetAudience: ai ? ai.targetAudience || NOT_FOUND : NO_AI,
    promise: ai ? ai.promise || NOT_FOUND : NO_AI,
    mechanism: ai ? ai.mechanism || NOT_FOUND : NO_AI,
    funnelSteps: steps,
    differentiationOpportunities: ai?.differentiationOpportunities ?? [],
    source: sourceParts.join(' · '),
    isFictionalDemo: false,
    adHook: ai?.adHook || page.headings[0] || page.title,
    isWatched: false,
    realAnalysis: buildRealAnalysis(res, now),
    // M6: primeira (ou nova) versão do relatório; a junção com o histórico é feita em mergeOffer.
    intel: pushVersion(null, versionFromAnalysis(res, price?.raw ?? null, now.toISOString())),
  };
}

/** Separa o que foi lido na página (observado) do que a IA interpretou (inferido). */
export function buildRealAnalysis(res: AnalyzeUrlResponse, now: Date): OfferRealAnalysis {
  const { page, ai } = res;
  return {
    observed: {
      finalUrl: page.finalUrl,
      title: page.title,
      description: page.description,
      headings: page.headings,
      prices: page.prices.map((p) => p.raw),
      platforms: page.platforms,
      language: page.language,
    },
    inferred: ai
      ? {
          niche: ai.niche,
          targetAudience: ai.targetAudience,
          promise: ai.promise,
          pains: ai.pains,
          mechanism: ai.mechanism,
          positioning: ai.positioning,
          differentiationOpportunities: ai.differentiationOpportunities,
          adHook: ai.adHook,
          countryCode: ai.countryCode,
        }
      : null,
    aiProvider: res.aiProvider,
    aiError: res.aiError,
    analyzedAt: now.toISOString(),
  };
}
