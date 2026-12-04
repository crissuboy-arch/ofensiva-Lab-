/**
 * Contrato entre o endpoint /api/mining/analyze-url e o frontend.
 * Partilhado pelo servidor (server/mining) e pela app (src/lib/mining).
 */

export interface DetectedPrice {
  /** Texto tal como aparece na página, ex.: "R$ 37,90". */
  raw: string;
  amount: number;
  currency: 'EUR' | 'BRL' | 'USD';
}

/** O que foi lido diretamente da página, sem IA. */
export interface PageFacts {
  url: string;
  finalUrl: string;
  host: string;
  title: string;
  description: string;
  imageUrl: string | null;
  language: string | null;
  headings: string[];
  prices: DetectedPrice[];
  /** Plataformas de checkout ou de alojamento detetadas (Hotmart, Kiwify…). */
  platforms: string[];
  /** Número de caracteres de texto visível extraídos. */
  textLength: number;
  // --- M6: mais factos observados (lidos pelo código, sem IA). Opcionais nas leituras antigas.
  /** Primeiro H1 da página. */
  headline?: string;
  /** Primeiro H2 depois do H1 (ou a descrição, se não houver). */
  subheadline?: string;
  /** Textos de botões e chamadas para ação. */
  ctas?: string[];
  /** Ligações para checkout encontradas na página. */
  checkoutLinks?: { platform: string; url: string }[];
  /** Frases que falam de garantia, reembolso ou devolução. */
  guarantees?: string[];
  /** Frases que falam de bónus. */
  bonuses?: string[];
  /** Perguntas frequentes visíveis. */
  faq?: string[];
  /** Blocos com aspeto de depoimento (só contados; o texto não é reproduzido). */
  testimonialBlocks?: number;
}

/** Tokens e custo de uma chamada de IA (lidos da resposta do fornecedor). */
export interface AiUsage {
  provider: string;
  model: string;
  promptVersion: string;
  inputTokens: number;
  outputTokens: number;
  /** Custo calculado com a tabela de preços do servidor; null se o modelo não estiver na tabela. */
  costUsd: number | null;
  /** Número de tentativas (1 ou 2). */
  attempts: number;
}

/** Prova ou elemento observado que a IA cita da página, com o excerto. */
export interface AiQuotedItem {
  text: string;
  /** Excerto copiado da página. Verificado no servidor: se não existir na página, o item passa a hipótese. */
  quote: string;
}

/** Leitura da oferta feita pela IA a partir dos factos e do texto da página. */
export interface AiOfferReading {
  title: string;
  niche: string;
  targetAudience: string;
  promise: string;
  /** Dores/problemas do público que a página aborda. */
  pains: string[];
  mechanism: string;
  /** Como a oferta se posiciona face às alternativas. */
  positioning: string;
  funnelSteps: string[];
  differentiationOpportunities: string[];
  adHook: string;
  /** Preço principal como aparece na página, ou "" se não houver. */
  mainPrice: string;
  /** Código ISO do país de destino mais provável (PT, BR, ES, US) ou "". */
  countryCode: string;
  // --- M6 (opcionais nas leituras antigas)
  /** Avatar provável (hipótese). */
  avatar?: string;
  desires?: string[];
  objections?: string[];
  /** Sequência dos blocos de argumentação da página (hipótese). */
  argumentStructure?: string[];
  /** CTA principal como aparece na página. */
  mainCta?: string;
  /** Provas e garantias visíveis, com excerto verificado. */
  proofs?: AiQuotedItem[];
  /** O que está incluído na oferta (entregáveis, bónus), com excerto verificado. */
  offerStack?: AiQuotedItem[];
  /** Order bumps e upsells prováveis (hipótese). */
  orderBumps?: string[];
  upsells?: string[];
  /** O que a página não mostra. */
  unavailable?: string[];
  /** Itens citados cuja citação não foi encontrada na página (passam a hipótese). */
  unverifiedQuotes?: AiQuotedItem[];
}

export interface AnalyzeUrlResponse {
  page: PageFacts;
  ai: AiOfferReading | null;
  /** Ex.: "openai · gpt-…". */
  aiProvider: string | null;
  /** Porque é que a IA não foi usada ou falhou (a leitura da página continua válida). */
  aiError: string | null;
  /** Tokens e custo da chamada de IA (null se a IA não foi usada). */
  usage?: AiUsage | null;
  promptVersion?: string | null;
}

/** GET /api/mining/analyze-url: estimativa de custo antes de analisar. */
export interface AnalyzeEstimate {
  aiAvailable: boolean;
  provider: string | null;
  model: string | null;
  promptVersion: string;
  /** Estimativa para uma página longa (texto no limite enviado à IA); null se o preço do modelo não for conhecido. */
  estimatedCostUsd: number | null;
}

export interface AnalyzeUrlErrorBody {
  error: string;
  code:
    | 'unauthorized'
    | 'bad_request'
    | 'blocked_url'
    | 'fetch_failed'
    | 'not_html'
    | 'rate_limited'
    | 'not_configured'
    | 'upstream_failed'
    | 'internal';
}

// ---------------------------------------------------------------------------
// Pesquisa de anúncios (Meta Ad Library via Apify): POST /api/mining/search-ads
// ---------------------------------------------------------------------------

/** País da Ad Library: código ISO de 2 letras ou "ALL". */
export type AdLibraryCountry = 'PT' | 'BR' | 'ES' | 'US' | 'ALL';

/** Um anúncio tal como aparece na Meta Ad Library (só dados observados). */
export interface AdRecord {
  adArchiveId: string;
  pageId: string;
  pageName: string;
  isActive: boolean;
  /** Data de início (ISO). */
  startDate: string | null;
  /** Data de fim ou da última vez visto ativo (ISO). */
  endDate: string | null;
  /** Variações agrupadas pela Meta neste anúncio. */
  variations: number;
  body: string;
  title: string;
  ctaText: string;
  linkUrl: string | null;
  displayFormat: string;
  imageUrl: string | null;
  platforms: string[];
}

export interface SearchAdsResponse {
  query: string;
  country: AdLibraryCountry;
  /** URL da pesquisa na Ad Library, para abrir e conferir. */
  libraryUrl: string;
  ads: AdRecord[];
  /** Custo estimado desta pesquisa em USD (anúncios devolvidos × preço por anúncio). */
  estimatedCostUsd: number;
  searchedAt: string;
}

export const ADS_PER_SEARCH = 20;
/** Preço por anúncio do Actor apify/facebook-ads-scraper no plano Starter (BRONZE). */
export const APIFY_PRICE_PER_AD_USD = 0.005;
