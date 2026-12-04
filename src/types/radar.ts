import type { AdLibraryCountry, AdRecord, AiQuotedItem, AiUsage } from '../lib/mining/analysisTypes';

export type NavSectionId =
  | 'overview'
  | 'calendar'
  | 'mining'
  | 'ideas'
  | 'conceptions'
  | 'offers'
  | 'sales-pages'
  | 'creatives'
  | 'deliverables'
  | 'checkout'
  | 'analytics'
  | 'integrations';

export type RegionCode = 'PT-EUR' | 'BR-BRL' | 'US-USD' | 'ES-EUR';

export type ChartRange = '7d' | '30d' | '90d';

export interface NavItem {
  id: NavSectionId;
  label: string;
  icon: string;
}

export type CountryName = 'Portugal' | 'Brasil' | 'Espanha';

export type MiningPlatform =
  | 'Meta Ad Library'
  | 'TikTok Ads'
  | 'YouTube Ads'
  | 'Página Direta / SEO';

export interface WatchedOffer {
  id: string;
  title: string;
  niche: string;
  countryCode: string;
  countryName?: CountryName | 'EUA';
  platform?: MiningPlatform;
  priceDisplay: string;
  priceNumericEur: number;
  activeAds: number;
  daysRunning: number;
  isHot: boolean;
  imageUrl: string;
  imageAlt: string;
  url: string;
  targetAudience?: string;
  promise: string;
  mechanism: string;
  funnelSteps: string[];
  differentiationOpportunities?: string[];
  source?: string;
  isFictionalDemo?: boolean;
  adHook: string;
  isWatched: boolean;
  /** Só nas ofertas vindas da leitura real de um URL: separa o observado do inferido. */
  realAnalysis?: OfferRealAnalysis;
  /** Só nas ofertas vindas de uma pesquisa real na Meta Ad Library (Apify). */
  adEvidence?: OfferAdEvidence;
  /** Coleções pessoais do utilizador. */
  collections?: string[];
  /** Notas pessoais do utilizador. */
  notes?: string;
  /** Quando a oferta entrou na biblioteca (ISO). */
  discoveredAt?: string;
  /** Última atualização da oferta (nova leitura ou pesquisa), ISO. */
  updatedAt?: string;
  /** M6: relatório de inteligência com versões (só ofertas com leitura real). */
  intel?: OfferIntel;
}

/** M6: relatório em três partes. */
export interface OfferIntelReport {
  /** Lido da página pelo código, ou citado pela IA com excerto encontrado na página. Não editável. */
  observed: {
    headline: string;
    subheadline: string;
    prices: string[];
    mainPrice: string;
    mainCta: string;
    ctas: string[];
    checkout: string[];
    guarantees: string[];
    bonuses: string[];
    faq: string[];
    /** Blocos com aspeto de depoimento (só contados). null = não lido. */
    testimonialBlocks: number | null;
    proofs: AiQuotedItem[];
    offerStack: AiQuotedItem[];
    funnelSteps: string[];
  };
  /** Interpretação da IA, editável pelo utilizador. */
  hypothesis: {
    avatar: string;
    targetAudience: string;
    promise: string;
    mechanism: string;
    positioning: string;
    pains: string[];
    desires: string[];
    objections: string[];
    argumentStructure: string[];
    orderBumps: string[];
    upsells: string[];
    angles: string[];
    adHook: string;
    /** Citações da IA que não foram encontradas na página. */
    unverifiedQuotes: AiQuotedItem[];
  };
  /** O que a página não mostra. */
  unavailable: string[];
}

export interface OfferIntelVersion {
  id: string;
  createdAt: string;
  /** ai = análise; user = edição; restore = reposição de uma versão antiga. */
  source: 'ai' | 'user' | 'restore';
  provider: string | null;
  model: string | null;
  promptVersion: string | null;
  /** Tokens e custo (só nas versões criadas por uma chamada à IA). */
  usage: AiUsage | null;
  /** Versão em que esta se baseou (edição ou reposição). */
  basedOn?: string;
  note?: string;
  report: OfferIntelReport;
}

export interface OfferIntel {
  currentId: string;
  versions: OfferIntelVersion[];
}

/** Anúncios reais que sustentam a oferta (observados na Meta Ad Library). */
export interface OfferAdEvidence {
  query: string;
  country: AdLibraryCountry;
  libraryUrl: string;
  searchedAt: string;
  /** Total de anúncios devolvidos pela pesquisa (amostra limitada). */
  sampleSize: number;
  ads: AdRecord[];
}

/** Resultado da leitura real, com a origem de cada dado explícita. */
export interface OfferRealAnalysis {
  /** Lido diretamente da página, sem IA. */
  observed: {
    finalUrl: string;
    title: string;
    description: string;
    headings: string[];
    prices: string[];
    platforms: string[];
    language: string | null;
  };
  /** Interpretação da IA; null se a IA não foi usada ou falhou. */
  inferred: {
    niche: string;
    targetAudience: string;
    promise: string;
    pains: string[];
    mechanism: string;
    positioning: string;
    differentiationOpportunities: string[];
    adHook: string;
    countryCode: string;
  } | null;
  aiProvider: string | null;
  aiError: string | null;
  analyzedAt: string;
}

export interface MiningAnalysisEntry {
  id: string;
  type: 'url' | 'search';
  query: string;
  country: string;
  category: string;
  platform: string;
  timestamp: string;
  resultCount: number;
  modeLabel: string;
  offerId?: string;
  /** Data real da análise (ISO). As entradas de exemplo só têm o texto em timestamp. */
  createdAt?: string;
}

export interface ProductionProject {
  id: string;
  title: string;
  niche: string;
  stageLabel: string;
  targetSection: NavSectionId;
  progress: number;
  stepsSummary: string;
  actionLabel: string;
  ticketEur: number;
  mechanism: string;
  promise: string;
  headline: string;
  subheadline: string;
  bullets: string[];
  guarantee: string;
  ctaText: string;
  orderBumpTitle: string;
  orderBumpPriceEur: number;
}

export interface SeasonalOpportunity {
  id: string;
  isoDate: string;
  country: CountryName;
  eventType: 'strong' | 'niche';
  dateLabel: string;
  countdownLabel: string;
  badgeLabel: string;
  badgeTone: 'positive' | 'neutral';
  title: string;
  suggestedNiche: string;
  relatedNiches: string[];
  productIdeas: string[];
  offerAngles: string[];
  quarter: 'Q4' | 'Q1' | 'Q2';
  demandIndex: number;
  recommendedTicket: string;
  angleIdea: string;
}

export type AudienceType =
  | 'Cliente final (B2C)'
  | 'Empresas (B2B)'
  | 'Profissionais independentes'
  | 'Infoprodutores'
  | 'Afiliados'
  | 'Público misto';

export type ProductFormatType =
  | 'eBook'
  | 'Cartas imprimíveis'
  | 'Calendário'
  | 'Planilha'
  | 'Kit digital'
  | 'Curso'
  | 'Templates'
  | 'Ferramenta'
  | 'Outro';

export type CompetitionPreference = 'Baixo' | 'Médio' | 'Alto' | 'Indiferente';

export interface MarketCountry {
  code: string;
  name: string;
  flag: string;
  language: string;
  currencyCode: string;
  currencySymbol: string;
  defaultMinPrice: number;
  defaultMaxPrice: number;
  commercialDates: { month: number; dateLabel: string; name: string; context: string }[];
}

export interface SeasonalIdeaFormState {
  countryCode: string;
  customCountryName?: string;
  language: string;
  currencyCode: string;
  currencySymbol: string;
  selectedMonths: number[]; // 0-11
  selectedYear: number;
  selectedEventTitles: string[];
  customDate: string;
  customEventName: string;
  quantity: number;
  audienceType: AudienceType;
  niche: string;
  customNiche: string;
  subniche: string;
  mainPain: string;
  desiredTransformation: string;
  productFormat: ProductFormatType;
  customProductFormat: string;
  minPrice: number;
  maxPrice: number;
  competitionLevel: CompetitionPreference;
  testInstructions: string;
}

export interface GeneratedSeasonalIdea {
  id: string;
  provisionalName: string;
  targetAudience: string;
  niche: string;
  subniche: string;
  specificProblem: string;
  differentiationMechanism: string;
  recommendedProduct: string;
  suggestedPromise: string;
  priceRange: string;
  minPriceNum: number;
  maxPriceNum: number;
  currencySymbol: string;
  seasonalRelation: string;
  commercialJustification: string;
  hypothesesToValidate: string[];
  status: 'pendente' | 'aprovada' | 'descartada';
  isSaved: boolean;
  countryName: string;
  language: string;
  isDemoMode: boolean;
}

export interface IdeaConcept {
  id: string;
  title: string;
  niche: string;
  subniche?: string;
  format: string;
  painPoint: string;
  uniqueMechanism: string;
  suggestedPriceEur: number;
  estimatedCpaEur: number;
  seasonalIdea?: GeneratedSeasonalIdea;
}

export interface CreativeAsset {
  id: string;
  projectId: string;
  productId?: string;
  salesPageId?: string;
  salesPageUrl?: string;
  title: string;
  format: CreativeFormat;
  creativeType?: 'quadrado' | 'vertical' | 'stories' | 'carrossel' | 'copy';
  angle: string;
  hook: string;
  primaryText: string;
  cta: string;
  ctrEstimate: string;
  status: 'Pronto' | 'Em teste' | 'Vencedor';
  imageUrl?: string;
  accentColor?: string;
  priceDisplay?: string;
  carouselSlides?: string[];
  /** M9: composição desenhada em canvas pela fábrica de criativos (pré-visualização e PNG). */
  composition?: import('../lib/creatives/factory').CreativeComposition;
  /** M9: projeto de oferta (OfferRecord.id) de onde veio o briefing. */
  linkedOfferId?: string;
  /** M9: lote de geração (variantes criadas juntas). */
  batchId?: string;
  /** M9: de onde vem o texto: regras a partir do briefing, IA (hipótese) ou escrito pelo utilizador. */
  copySource?: 'rules' | 'ai' | 'user';
  createdAt?: string;
  updatedAt?: string;
  /** M9: histórico (até 20). */
  versions?: import('../lib/creatives/factory').CreativeVersion[];
}

export type CreativeFormat = '1:1' | '4:5' | '9:16' | '16:9';

export interface DeliverableItem {
  id: string;
  projectId: string;
  productId?: string;
  name: string;
  format: string;
  size: string;
  modulesCount: number;
  status: 'Empacotado' | 'Em revisão';
  contents: string[];
  coverUrl?: string;
  visualAssets?: ProductVisualAsset[];
}

export interface SaleTransaction {
  id: string;
  customer: string;
  email: string;
  offerTitle: string;
  hasOrderBump: boolean;
  amountEur: number;
  gateway: 'Stripe' | 'Hotmart';
  status: 'Confirmada' | 'Reembolsada';
  timestamp: string;
  region: string;
}

export interface IntegrationApp {
  id: string;
  name: string;
  category: string;
  description: string;
  connected: boolean;
  lastSync: string;
  accountLabel: string;
}

export interface AppNotification {
  id: string;
  title: string;
  detail: string;
  time: string;
  unread: boolean;
  targetSection: NavSectionId;
}

export type OfferLifecycleStatus =
  | 'Aprovadas'
  | 'Em produção'
  | 'Em teste'
  | 'Escalando'
  | 'Pausadas'
  | 'Mortas'
  | 'Avisos';

export type OfferSourceKind = 'prompt' | 'link' | 'creatives' | 'documents';

export interface UploadedCreativeFile {
  id: string;
  name: string;
  sizeBytes: number;
  mimeType: string;
  previewUrl: string;
}

export interface UploadedDocumentFile {
  id: string;
  name: string;
  fileTypeLabel: string;
  sizeBytes: number;
}

export type OfferContinuationMode = 'automatic' | 'questions';

export interface OfferSmartQuestion {
  id: string;
  dimension: string;
  question: string;
  reason: string;
  placeholder: string;
  suggestedOptions: string[];
  answer: string;
}

export interface OfferVariation {
  id: string;
  label: string;
  approachTitle: string;
  positioning: string;
  targetAudience: string;
  format: string;
  mechanism: string;
  promise: string;
  priceText: string;
  priceNumeric: number;
  differentiationNote: string;
}

export interface OfferOriginInfo {
  type: 'manual' | 'idea' | 'calendar' | 'conception' | 'mining';
  label: string;
  sourceId?: string;
}

export interface OfferBuilderState {
  activeSourceTab: OfferSourceKind;
  enabledSources: OfferSourceKind[];
  promptText: string;
  pageUrl: string;
  pageNotes: string;
  creatives: UploadedCreativeFile[];
  documents: UploadedDocumentFile[];
  countryCode: string;
  customCountryName?: string;
  language: string;
  currencyCode: string;
  currencySymbol: string;
  priceInput: string;
  improvementsText: string;
  continuationMode: OfferContinuationMode;
  variationCount: 1 | 2 | 3 | 4 | 5;
  step: 'input' | 'review';
  understoodSummary: string[];
  sourceModeNotices: string[];
  smartQuestions: OfferSmartQuestion[];
  variations: OfferVariation[];
  selectedVariationId: string | null;
  origin: OfferOriginInfo;
  suggestedNiche: string;
  suggestedTitle: string;
}

export interface OfferRecord {
  id: string;
  name: string;
  niche: string;
  targetAudience: string;
  countryCode: string;
  countryName: string;
  countryFlag: string;
  language: string;
  currencyCode: string;
  currencySymbol: string;
  promise: string;
  mechanism: string;
  priceDisplay: string;
  priceNumeric: number | null;
  isPriceSuggestedByAi: boolean;
  status: OfferLifecycleStatus;
  statusNotice?: string;
  createdAt: string;
  updatedAt: string;
  origin: OfferOriginInfo;
  isDemoExample?: boolean;
  builderState: OfferBuilderState;
  /** M7: projeto de oferta (briefing, cartões, calculadora, versões). Fica em built_offers.data. */
  workspace?: import('../lib/offers/workspace').OfferWorkspace;
  /** M9: biblioteca de imagens e logótipos do projeto, usada pelos criativos. Fica em built_offers.data. */
  creativeLibrary?: import('../lib/creatives/factory').CreativeLibraryItem[];
}

export interface ConceptionStrategicDiagnostic {
  audienceAndContext: string;
  apparentProblem: string;
  neglectedProblem: string;
  traditionalSolutions: string;
  usageFrictions: string[];
  simplificationOpportunities: string[];
  differentiationMechanisms: string[];
  tangibilizationPotential: string;
  digitalProductionViability: string;
  validationNeededNotice: string[];
}

export interface ConceptionHeuristicEvaluation {
  originality: { level: string; reason: string };
  mechanismClarity: { level: string; reason: string };
  easeOfUse: { level: string; reason: string };
  productionEase: { level: string; reason: string };
  visualDemoCapability: { level: string; reason: string };
  audienceFit: { level: string; reason: string };
}

export interface ConceptionProposal {
  id: string;
  indexLabel: string;
  structuralShiftSummary: string;
  tangibleFormatTag: string;
  whyDifferentFromConventional: string;
  // 14 required fields
  provisionalName: string;
  specificAudience: string;
  neglectedProblem: string;
  differentiationInsight: string;
  uniqueMechanism: string;
  howItWorksInPractice: string;
  concreteExpectedResult: string;
  exactDeliverables: string[];
  buyerUsageExample: string;
  benefits: string[];
  limitations: string[];
  productionDifficulty: 'Baixa' | 'Média' | 'Alta';
  productionDifficultyReason: string;
  hypothesesToValidate: string[];
  priceEstimateText: string;
  priceEstimateNumericEur: number;
  marketAdaptationPotential: string;
  // Heuristic comparison & status
  heuristics: ConceptionHeuristicEvaluation;
  status: 'disponivel' | 'aprovada' | 'rejeitada';
  isCombined?: boolean;
}

export interface ConceptionWorkspaceState {
  ideaInput: string;
  importedSourceLabel?: string;
  offerUrl: string;
  creatives: UploadedCreativeFile[];
  documents: UploadedDocumentFile[];
  nicheHint: string;
  diagnostic: ConceptionStrategicDiagnostic | null;
  proposals: ConceptionProposal[];
  approvedConceptionId: string | null;
  selectedForCompareIds: string[];
  activeProposalId: string | null;
  lastGeneratedForInput: string;
  sourceNotices: string[];
}

export type ProductPipelineStageKey =
  | 'idea'
  | 'conception'
  | 'offer'
  | 'deliverables'
  | 'sales-page'
  | 'creatives'
  | 'checkout';

export type ProductPipelineStageStatus =
  | 'Pendente'
  | 'Em produção'
  | 'Precisa de revisão'
  | 'Aprovado'
  | 'Pronto';

export type ProductVisualSlotKind =
  | 'cover'
  | 'hero'
  | 'mockup'
  | 'usage'
  | 'kit'
  | 'bonus'
  | 'ad';

export interface ProductVisualAsset {
  id: string;
  slot: ProductVisualSlotKind;
  label: string;
  imageUrl: string;
  alt: string;
  source: 'deliverable' | 'uploaded' | 'demo_illustration';
  isDemoOnly?: boolean;
}

export interface ProductBonusItem {
  id: string;
  name: string;
  description: string;
  benefits: string[];
  coverUrl?: string;
  relatedToMain: string;
}

export interface ProductOrderBumpItem {
  id: string;
  name: string;
  description: string;
  benefits: string[];
  priceNumeric: number;
  coverUrl?: string;
  relatedToMain: string;
}

export type TestimonialFormatKind =
  | 'rating-cards'
  | 'photo-quotes'
  | 'video-cards'
  | 'message-captures'
  | 'review-grid';

export interface ProductTestimonial {
  id: string;
  authorName: string;
  context: string;
  text: string;
  photoUrl?: string;
  format: TestimonialFormatKind;
  authorized: boolean;
  isFictionalDemo?: boolean;
  rating?: number;
}

export interface ProductFaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface ProductVisualIdentity {
  primaryAccent: string;
  highlightSurface: string;
  canvasSurface: string;
  textColor: string;
  headingFont: 'Archivo' | 'Fraunces' | 'Plus Jakarta Sans';
  bodyFont: 'Commissioner' | 'Plus Jakarta Sans';
  /** M8: espaçamento entre blocos. */
  spacing?: 'compact' | 'normal' | 'airy';
}

export interface ProductHubRecord {
  id: string;
  name: string;
  niche: string;
  subniche: string;
  targetAudience: string;
  countryCode: string;
  countryName: string;
  countryFlag: string;
  language: string;
  currencyCode: string;
  currencySymbol: string;
  mainProblem: string;
  audienceDesire: string;
  uniqueMechanism: string;
  approvedPromise: string;
  fullDescription: string;
  benefits: string[];
  normalPrice: number | null;
  promoPrice: number | null;
  offerConditions: string;
  guarantee: string;
  guaranteeConditions: string;
  coverImage?: ProductVisualAsset;
  visualAssets: ProductVisualAsset[];
  mainDeliverables: string[];
  bonuses: ProductBonusItem[];
  orderBumps: ProductOrderBumpItem[];
  authorizedTestimonials: ProductTestimonial[];
  faqs: ProductFaqItem[];
  checkoutUrl: string;
  visualIdentity: ProductVisualIdentity;
  productionStatus: ProductPipelineStageStatus;
  stageStatuses: Record<ProductPipelineStageKey, ProductPipelineStageStatus>;
  linkedOfferId?: string;
  linkedConceptionId?: string;
  linkedIdeaId?: string;
  isDemoExample?: boolean;
  updatedAt: string;
  versionNumber: number;
}

export type SalesPageTemplateId =
  | 'template-01-visual'
  | 'template-02-premium'
  | 'template-blank'
  | 'template-imported';

export type SalesPageStatus = 'Rascunho' | 'Em edição' | 'Publicada' | 'Arquivada';

export type SalesPageSectionId =
  | 'hero'
  | 'benefit-tags'
  | 'hero-media'
  | 'primary-cta'
  | 'product-demo'
  | 'usage-gallery'
  | 'problem-block'
  | 'benefit-cards'
  | 'material-samples'
  | 'main-product'
  | 'what-you-get'
  | 'bonuses'
  | 'order-bumps'
  | 'testimonials'
  | 'offer-price'
  | 'guarantee'
  | 'faq'
  | 'final-cta'
  | 'custom-block'
  // M8
  | 'mechanism'
  | 'how-it-works';

export interface SalesPageBlock {
  id: string;
  type: SalesPageSectionId;
  label: string;
  visible: boolean;
  eyebrow?: string;
  heading?: string;
  subheading?: string;
  body?: string;
  items?: string[];
  ctaLabel?: string;
  imageUrl?: string;
  imageAlt?: string;
  customNote?: string;
  manuallyEdited?: boolean;
  /** M8: link próprio do botão deste bloco (senão usa o checkout). */
  ctaUrl?: string;
  /** M8: bloco criado pelo clonador ainda sem texto do utilizador. */
  needsWriting?: boolean;
}

export interface SalesPageCommercialConfig {
  originalPrice: number | null;
  promoPrice: number | null;
  currencySymbol: string;
  currencyCode: string;
  offerConditions: string;
  guaranteeTitle: string;
  guaranteeConditions: string;
  primaryCtaText: string;
  checkoutUrl: string;
  associatedOrderBumpIds: string[];
}

export interface SalesPageVersionSnapshot {
  id: string;
  label: string;
  savedAt: string;
  blocks: SalesPageBlock[];
  style: ProductVisualIdentity;
  commercialConfig: SalesPageCommercialConfig;
}

export interface SalesPageRecord {
  id: string;
  productId: string | null;
  pageTitle: string;
  slug: string;
  templateId: SalesPageTemplateId;
  status: SalesPageStatus;
  sourceMode: 'from-product' | 'manual' | 'from-template' | 'imported-html' | 'from-structure';
  /** M8: arquitetura de referência (sem textos da origem) e ligação ao projeto de oferta. */
  structure?: {
    map: import('../lib/pages/structure').PageStructureMap;
    screenshotDataUrl?: string;
  };
  linkedOfferId?: string;
  importedHtml?: string;
  importedFileName?: string;
  blocks: SalesPageBlock[];
  style: ProductVisualIdentity;
  commercialConfig: SalesPageCommercialConfig;
  bonuses: ProductBonusItem[];
  orderBumps: ProductOrderBumpItem[];
  testimonials: ProductTestimonial[];
  testimonialLayout: TestimonialFormatKind;
  faqs: ProductFaqItem[];
  visualAssets: ProductVisualAsset[];
  versions: SalesPageVersionSnapshot[];
  syncedProductVersion: number;
  pendingSyncNotice?: string;
  seoTitle: string;
  seoDescription: string;
  publicUrlPreview: string;
  infrastructureConfigured: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreativeBriefFromPage {
  id: string;
  productId: string;
  salesPageId: string;
  productName: string;
  approvedPromise: string;
  mechanism: string;
  targetAudience: string;
  benefits: string[];
  priceDisplay: string;
  images: ProductVisualAsset[];
  salesPageUrl: string;
  primaryAccent: string;
  createdAt: string;
}

