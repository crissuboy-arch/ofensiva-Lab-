import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CountryName,
  MiningAnalysisEntry,
  MiningPlatform,
  WatchedOffer,
} from '../../types/radar';
import { analyzeUrlForReal, fetchAnalyzeEstimate } from '../../lib/mining/analyzeUrlClient';
import type { AnalyzeEstimate } from '../../lib/mining/analysisTypes';
import { formatUsd } from '../../lib/mining/report';
import { offerFromAnalysis } from '../../lib/mining/offerFromAnalysis';
import {
  DEFAULT_FILTERS,
  allCollections,
  buildShowcase,
  filterOffers,
  hasActiveFilters,
  offerLanguage,
  sortOffers,
  type LibraryFilters,
  type LibrarySort,
  type OfferUserPatch,
} from '../../lib/mining/library';
import { OfferCard, canAnalyze, type OfferCardActions } from '../mining/OfferCard';
import { MiningShowcase } from '../mining/MiningShowcase';
import { OfferDetailDrawer } from '../mining/OfferDetailDrawer';
import { OfferCompareDialog } from '../mining/OfferCompareDialog';
import { getSessionToken, searchAdsForReal } from '../../lib/mining/searchAdsClient';
import { offersFromAds } from '../../lib/mining/offersFromAds';
import {
  ADS_PER_SEARCH,
  APIFY_PRICE_PER_AD_USD,
  type AdLibraryCountry,
} from '../../lib/mining/analysisTypes';

const AD_COUNTRY: Record<string, AdLibraryCountry> = { Portugal: 'PT', Brasil: 'BR', Espanha: 'ES' };
const PAGE_SIZE = 12;
const MAX_COMPARE = 3;
const MAX_SEARCH_COST = (ADS_PER_SEARCH * APIFY_PRICE_PER_AD_USD).toFixed(2).replace('.', ',');

/** "Hoje, 11:20", "Ontem, 18:40" ou "02/12, 09:15". */
function formatWhen(iso: string, now = new Date()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const time = d.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diffDays = Math.round((day(now) - day(d)) / 86_400_000);
  if (diffDays === 0) return `Hoje, ${time}`;
  if (diffDays === 1) return `Ontem, ${time}`;
  return `${d.toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit' })}, ${time}`;
}

const DEMO_IMAGE_URL =
  'https://lh3.googleusercontent.com/aida/ALJJyrCd_pOqopO2Opdo2dqEujYDOOtkQbE2UnHZLswsFKT8ffFu-7XX4bLbDQslXhoYsgwDM9XHTCZElxaPa37273IOCM9GH3YYOYwu3mjMfZxK8O61fswgdw2iD9UpthyeDYTt4WuuTETKI1O11NIGROSh1qHhUpw-JC-CZMW6s25LFm5Qjg3U6_kklhknNEWbDmffzI6kCWsVmymQDXyoW1G3IHkLHUASnVZAIBWM8IcMbOkuzjEMMcoQzk0bg6ua05ApV4hz';

export interface MiningFormState {
  urlInput: string;
  keyword: string;
  country: 'Todos' | CountryName;
  category: string;
  priceRange: 'all' | 'under-19' | '20-29' | '30-plus';
  platform: 'Todas' | MiningPlatform;
  /** Filtros da biblioteca (mantêm-se ao navegar entre secções). */
  library?: LibraryFilters;
  sort?: LibrarySort;
}

interface MiningViewProps {
  offers: WatchedOffer[];
  formState: MiningFormState;
  onChangeFormState: (next: MiningFormState) => void;
  analysisHistory: MiningAnalysisEntry[];
  onAddHistoryEntry: (entry: MiningAnalysisEntry) => void;
  /** Junta a oferta à biblioteca e devolve o id final (pode ser o de uma oferta já existente). */
  onAddDemoOffer: (offer: WatchedOffer) => string | void;
  onUpdateOffer: (offerId: string, patch: OfferUserPatch) => void;
  onToggleWatch: (offerId: string) => void;
  onGenerateConception: (offer: WatchedOffer) => void;
  onCreateProductFromOffer: (offer: WatchedOffer) => void;
  /** M7: cria um projeto de oferta a partir desta oferta minerada. */
  onCreateOfferProject?: (offer: WatchedOffer) => void;
  onOpenCloner?: (offer: WatchedOffer) => void;
  onBackToOverview: () => void;
}

export const MiningView: React.FC<MiningViewProps> = ({
  offers,
  formState,
  onChangeFormState,
  analysisHistory,
  onAddHistoryEntry,
  onAddDemoOffer,
  onUpdateOffer,
  onToggleWatch,
  onGenerateConception,
  onCreateProductFromOffer,
  onCreateOfferProject,
  onOpenCloner,
  onBackToOverview,
}) => {
  /** Oferta aberta no painel de detalhes (null = fechado). */
  const [selectedOfferId, setSelectedOfferId] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompare, setShowCompare] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const libraryRef = useRef<HTMLElement>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [demoUrlNotice, setDemoUrlNotice] = useState<string | null>(null);
  /** Pesquisa paga à espera de confirmação do utilizador. */
  const [pendingAdSearch, setPendingAdSearch] = useState<{ query: string; country: AdLibraryCountry } | null>(null);
  /** M6: custo estimado de uma análise com IA, pedido ao servidor antes de analisar. */
  const [estimate, setEstimate] = useState<AnalyzeEstimate | null>(null);
  useEffect(() => {
    let alive = true;
    fetchAnalyzeEstimate().then((e) => alive && setEstimate(e));
    return () => {
      alive = false;
    };
  }, []);

  const filters = formState.library ?? DEFAULT_FILTERS;
  const sort = formState.sort ?? 'recent';
  const setFilters = (patch: Partial<LibraryFilters>) => {
    setVisibleCount(PAGE_SIZE);
    onChangeFormState({ ...formState, library: { ...filters, ...patch } });
  };
  const filtersActive = hasActiveFilters(filters);

  const niches = useMemo(() => Array.from(new Set(offers.map((o) => o.niche))).sort((a, b) => a.localeCompare(b, 'pt')), [offers]);
  const languages = useMemo(
    () => Array.from(new Set(offers.map(offerLanguage).filter((l): l is string => !!l))).sort(),
    [offers]
  );
  const collections = useMemo(() => allCollections(offers), [offers]);
  const showcase = useMemo(() => buildShowcase(offers), [offers]);
  const libraryOffers = useMemo(() => sortOffers(filterOffers(offers, filters), sort), [offers, filters, sort]);
  const compared = useMemo(
    () => compareIds.map((id) => offers.find((o) => o.id === id)).filter((o): o is WatchedOffer => !!o),
    [compareIds, offers]
  );

  const scrollToLibrary = () => libraryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const activeOffer = useMemo(
    () => offers.find((o) => o.id === selectedOfferId) || null,
    [offers, selectedOfferId]
  );

  const handleAnalyzeUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    await analyzeUrl(formState.urlInput.trim());
  };

  /** Leitura real de um URL (servidor + IA); sem sessão, cria um exemplo fictício identificado. */
  const analyzeUrl = async (rawUrl: string) => {
    setDemoUrlNotice(null);

    if (!rawUrl) {
      setErrorMessage('Introduza um URL de página de vendas antes de iniciar a análise.');
      return;
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(rawUrl);
      if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
        throw new Error('Protocolo inválido');
      }
    } catch {
      setErrorMessage(
        'O URL introduzido não é válido. Utilize o formato completo com https:// (ex.: https://exemplo.pt/oferta).'
      );
      return;
    }

    setErrorMessage(null);
    setIsLoading(true);

    // 1) Leitura real (servidor + IA). 2) Se não estiver disponível, mantém o modo demonstrativo.
    const real = await analyzeUrlForReal(rawUrl);
    if (real.ok) {
      const realId = `oferta-real-${Date.now()}`;
      const offer = offerFromAnalysis(real.data, { id: realId, fallbackImageUrl: DEMO_IMAGE_URL });
      const finalId = onAddDemoOffer(offer) || realId;
      onAddHistoryEntry({
        id: `hist-${Date.now()}`,
        type: 'url',
        query: rawUrl,
        country: offer.countryName || offer.countryCode,
        category: offer.niche,
        platform: offer.platform || 'Página Direta / SEO',
        timestamp: 'Agora mesmo',
        createdAt: new Date().toISOString(),
        resultCount: 1,
        modeLabel: real.data.ai ? 'Leitura real + IA' : 'Leitura real (sem IA)',
        offerId: finalId,
      });
      setSelectedOfferId(finalId);
      setIsLoading(false);
      const u = real.data.usage;
      const costNote = u
        ? ` Custo desta análise: ${u.costUsd !== null ? formatUsd(u.costUsd) : 'preço do modelo desconhecido'} (${u.inputTokens + u.outputTokens} tokens${u.attempts > 1 ? `, ${u.attempts} tentativas` : ''}).`
        : '';
      setDemoUrlNotice(
        real.data.ai
          ? `Página "${real.data.page.host}" lida e analisada com IA (${real.data.aiProvider}). Nova versão do relatório criada. Anúncios ativos e dias no ar não fazem parte desta leitura.${costNote}`
          : `Dados reais extraídos de "${real.data.page.host}" (título, preços, plataformas). Interpretação da IA indisponível: ${real.data.aiError ?? 'sem detalhe'}${costNote}`
      );
      return;
    }
    if (!real.canFallBackToDemo) {
      setIsLoading(false);
      setErrorMessage(real.reason);
      return;
    }
    const fallbackReason = real.reason;

    setTimeout(() => {
      const hostLabel = parsedUrl.hostname.replace(/^www\./, '');
      const demoId = `oferta-demo-${Date.now()}`;
      const selectedCountry =
        formState.country === 'Todos' ? 'Portugal' : formState.country;
      const selectedNiche = filters.niche === 'Todas' ? 'Produtividade' : filters.niche;

      const fictionalOffer: WatchedOffer = {
        id: demoId,
        title: `Oferta Fictícia (${hostLabel})`,
        niche: selectedNiche,
        countryCode:
          selectedCountry === 'Brasil' ? 'BR' : selectedCountry === 'Espanha' ? 'ES' : 'PT',
        countryName: selectedCountry,
        platform: 'Página Direta / SEO',
        priceDisplay:
          selectedCountry === 'Brasil' ? 'BR · R$ 37 (Exemplo)' : `${selectedCountry === 'Espanha' ? 'ES' : 'PT'} · € 24 (Exemplo)`,
        priceNumericEur: 24,
        activeAds: 0,
        daysRunning: 1,
        isHot: false,
        imageUrl: DEMO_IMAGE_URL,
        imageAlt: `Exemplo fictício associado a ${hostLabel}`,
        url: rawUrl,
        targetAudience:
          'Público fictício de demonstração (profissionais digitais interessados em ganhos rápidos de execução)',
        promise:
          'Exemplo fictício: obtenha um resultado prático em 20 minutos usando um modelo guiado pronto.',
        mechanism:
          'Mecanismo demonstrativo em 3 etapas com checklist de implementação.',
        funnelSteps: [
          'Página de Vendas Analisada (Exemplo fictício)',
          'Checkout Low Ticket',
          'Order Bump Complementar',
        ],
        differentiationOpportunities: [
          'Especializar a oferta para um subnicho concreto do mercado local',
          'Reduzir o tempo de configuração inicial com template pronto',
        ],
        source: `Modo demonstrativo · URL inserido (${hostLabel})`,
        isFictionalDemo: true,
        adHook: 'Exemplo fictício de gancho editorial associado à página consultada.',
        isWatched: false,
      };

      onAddDemoOffer(fictionalOffer);
      onAddHistoryEntry({
        id: `hist-${Date.now()}`,
        type: 'url',
        query: rawUrl,
        country: selectedCountry,
        category: selectedNiche,
        platform: fictionalOffer.platform || 'Página Direta / SEO',
        timestamp: 'Agora mesmo',
        createdAt: new Date().toISOString(),
        resultCount: 1,
        modeLabel: 'Modo demonstrativo (fictício)',
        offerId: demoId,
      });

      setSelectedOfferId(demoId);
      setIsLoading(false);
      setDemoUrlNotice(
        `Modo demonstrativo ativo: ${fallbackReason} Foi criado um registo marcado como exemplo fictício para "${hostLabel}", apenas para ilustrar o fluxo.`
      );
    }, 450);
  };

  const handleSearchOpportunities = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setDemoUrlNotice(null);
    setPendingAdSearch(null);
    const query = formState.keyword.trim();
    // Com palavra-chave e sessão: pesquisa real (paga) depois de confirmar o custo.
    if (query.length >= 2 && (await getSessionToken())) {
      setPendingAdSearch({ query, country: AD_COUNTRY[formState.country] ?? 'ALL' });
      return;
    }
    if (query.length >= 2) {
      setDemoUrlNotice('Para pesquisar anúncios reais na Meta Ad Library, inicie sessão na conta. Por agora, só foi filtrado o catálogo de exemplos.');
    }
    filterCatalog();
  };

  const runAdSearch = async () => {
    if (!pendingAdSearch) return;
    const { query, country } = pendingAdSearch;
    setPendingAdSearch(null);
    setIsLoading(true);
    const result = await searchAdsForReal(query, country);
    setIsLoading(false);
    if (!result.ok) {
      setErrorMessage(`Pesquisa de anúncios: ${result.reason}`);
      return;
    }
    const found = offersFromAds(result.data, { idPrefix: `oferta-ads-${Date.now()}`, fallbackImageUrl: DEMO_IMAGE_URL });
    // handleAddOffer coloca cada oferta no topo: adiciona do fim para o início para manter a ordem.
    const ids = [...found].reverse().map((o) => onAddDemoOffer(o) || o.id).reverse();
    onAddHistoryEntry({
      id: `hist-${Date.now()}`,
      type: 'search',
      query,
      country: country === 'ALL' ? 'Todos' : country,
      category: 'Todas',
      platform: 'Meta Ad Library',
      timestamp: 'Agora mesmo',
      createdAt: new Date().toISOString(),
      resultCount: found.length,
      modeLabel: 'Meta Ad Library (Apify)',
      offerId: ids[0],
    });
    // Mostra os resultados na biblioteca: só as ofertas desta pesquisa, por anúncios verificados.
    onChangeFormState({ ...formState, library: { ...DEFAULT_FILTERS, text: query, source: 'ads' }, sort: 'ads' });
    setVisibleCount(PAGE_SIZE);
    if (ids[0]) setSelectedOfferId(ids[0]);
    const cost = result.data.estimatedCostUsd.toFixed(3).replace('.', ',');
    setDemoUrlNotice(
      result.data.ads.length
        ? `${result.data.ads.length} anúncios ativos reais encontrados na Meta Ad Library, agrupados em ${found.length} ofertas (por anunciante e página de destino). Custo ≈ ${cost} USD.`
        : `Nenhum anúncio ativo encontrado para "${query}". Custo ≈ ${cost} USD.`
    );
  };

  const filterCatalog = () => {
    const nextFilters: LibraryFilters = { ...filters, text: formState.keyword.trim(), source: 'demo' };
    onChangeFormState({ ...formState, library: nextFilters });
    setVisibleCount(PAGE_SIZE);
    setIsLoading(true);

    setTimeout(() => {
      onAddHistoryEntry({
        id: `hist-${Date.now()}`,
        type: 'search',
        query: formState.keyword.trim() || 'Todas as oportunidades filtradas',
        country: formState.country,
        category: nextFilters.niche,
        platform: nextFilters.platform,
        timestamp: 'Agora mesmo',
        createdAt: new Date().toISOString(),
        resultCount: filterOffers(offers, nextFilters).length,
        modeLabel: 'Catálogo demonstrativo',
      });
      setIsLoading(false);
      scrollToLibrary();
    }, 350);
  };

  const handleResetFilters = () => {
    setErrorMessage(null);
    setDemoUrlNotice(null);
    setVisibleCount(PAGE_SIZE);
    onChangeFormState({ ...formState, library: DEFAULT_FILTERS });
  };

  const handleApplyHistory = (entry: MiningAnalysisEntry) => {
    setErrorMessage(null);
    if (entry.type === 'url') {
      onChangeFormState({
        ...formState,
        urlInput: entry.query,
      });
      if (entry.offerId) {
        setSelectedOfferId(entry.offerId);
      }
    } else {
      const query = entry.query === 'Todas as oportunidades filtradas' ? '' : entry.query;
      onChangeFormState({
        ...formState,
        keyword: query,
        library: { ...DEFAULT_FILTERS, text: query, source: entry.modeLabel.startsWith('Meta') ? 'ads' : 'all' },
      });
      setVisibleCount(PAGE_SIZE);
      scrollToLibrary();
    }
  };

  const toggleCompare = useCallback((id: string) => {
    setCompareIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : ids.length >= MAX_COMPARE ? ids : [...ids, id]));
  }, []);

  const analyzeOffer = (offer: WatchedOffer) => {
    if (!canAnalyze(offer) || isLoading) return;
    onChangeFormState({ ...formState, urlInput: offer.url });
    setSelectedOfferId(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    void analyzeUrl(offer.url);
  };

  const cardActions: OfferCardActions = {
    onOpen: (o) => setSelectedOfferId(o.id),
    onToggleWatch,
    onAnalyze: analyzeOffer,
    onBuild: onGenerateConception,
    onToggleCompare: toggleCompare,
    isCompared: (id) => compareIds.includes(id),
    compareFull: compareIds.length >= MAX_COMPARE,
    busy: isLoading,
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Header */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs max-w-2xl">
          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              onClick={onBackToOverview}
              className="inline-flex items-center gap-1 font-label text-label-sm text-on-surface-variant hover:text-on-surface transition-colors"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                arrow_back
              </span>
              <span>Visão Geral</span>
            </button>
            <span className="text-outline" aria-hidden="true">
              /
            </span>
            <span className="font-mono text-mono-sm text-on-surface-variant uppercase tracking-wider">
              Exploração de Mercado · Leitura de URL real
            </span>
          </div>

          <h1 className="font-headline text-display-lg-mobile lg:text-headline-lg text-on-surface">
            Mineração de Ofertas
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Pesquise anúncios ativos reais na Meta Ad Library ou analise a página real de um concorrente. O catálogo de exemplos continua disponível.
          </p>
        </div>

        <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded bg-surface-container border border-outline-variant font-mono text-mono-sm text-on-surface-variant self-start">
          <span className="w-2 h-2 rounded-full bg-primary" aria-hidden="true" />
          <span>Anúncios reais (Meta) · Leitura de URL real · Exemplos fictícios</span>
        </span>
      </section>

      {/* Search + URL Analyzer Control Deck */}
      <section className="bg-surface-container border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md">
          {/* URL Analyzer Form */}
          <form
            onSubmit={handleAnalyzeUrl}
            className="bg-surface-container-low border border-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-sm"
          >
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="mining-url-input" className="font-label text-label-lg text-on-surface">
                URL de página de vendas
              </label>
              <span className="font-mono text-mono-sm text-on-surface-variant">
                Leitura real + IA
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-gutter-sm">
              <input
                id="mining-url-input"
                type="text"
                value={formState.urlInput}
                onChange={(e) =>
                  onChangeFormState({ ...formState, urlInput: e.target.value })
                }
                placeholder="https://pagina-concorrente.exemplo.pt/oferta"
                className="flex-1 rounded bg-surface-container border border-outline-variant px-3 py-2 text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
              <button
                type="submit"
                disabled={isLoading}
                className="px-4 py-2 rounded bg-surface-container-high border border-outline hover:border-on-surface-variant text-on-surface font-label text-label-lg whitespace-nowrap transition-colors disabled:opacity-60"
              >
                {isLoading ? 'A analisar…' : 'Analisar URL'}
              </button>
            </div>
            <p className="font-body text-body-md text-on-surface-variant">
              Lê a página no servidor e analisa a oferta com IA (pode demorar até um minuto). Sem sessão iniciada, gera um exemplo fictício.
            </p>
            {estimate && (
              <p className="font-mono text-mono-sm text-on-surface-variant" data-testid="analyze-estimate">
                {estimate.aiAvailable
                  ? `Custo estimado por análise: até ${estimate.estimatedCostUsd !== null ? formatUsd(estimate.estimatedCostUsd) : 'desconhecido (modelo sem preço na tabela)'} · ${estimate.model} · prompt ${estimate.promptVersion}`
                  : 'IA indisponível no servidor: só a leitura da página (sem custo de IA).'}
              </p>
            )}
          </form>

          {/* Keyword / Niche Search Form */}
          <form
            onSubmit={handleSearchOpportunities}
            className="bg-surface-container-low border border-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-sm"
          >
            <label
              htmlFor="mining-keyword-input"
              className="font-label text-label-lg text-on-surface"
            >
              Palavra-chave ou nicho
            </label>

            <div className="flex flex-col sm:flex-row gap-gutter-sm">
              <input
                id="mining-keyword-input"
                type="search"
                value={formState.keyword}
                onChange={(e) =>
                  onChangeFormState({ ...formState, keyword: e.target.value })
                }
                placeholder="Ex.: Planilha, Notion, Prompts, Sono..."
                className="flex-1 rounded bg-surface-container border border-outline-variant px-3 py-2 text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
              />
              <select
                aria-label="País dos anúncios"
                value={formState.country}
                onChange={(e) => onChangeFormState({ ...formState, country: e.target.value as MiningFormState['country'] })}
                className="rounded bg-surface-container border border-outline-variant px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none cursor-pointer"
              >
                <option value="Todos">Todos os países</option>
                <option value="Portugal">Portugal</option>
                <option value="Brasil">Brasil</option>
                <option value="Espanha">Espanha</option>
              </select>
              <button
                type="submit"
                disabled={isLoading}
                className="px-4 py-2 rounded bg-primary text-on-primary hover:opacity-90 font-label text-label-lg whitespace-nowrap transition-opacity disabled:opacity-60"
              >
                Pesquisar oportunidades
              </button>
            </div>
            {pendingAdSearch ? (
              <div role="alertdialog" aria-label="Confirmar pesquisa paga" className="rounded bg-surface-container border border-primary/50 p-gutter-sm flex flex-col gap-gutter-sm">
                <p className="font-body text-body-md text-on-surface">
                  Pesquisar anúncios ativos reais de <strong>"{pendingAdSearch.query}"</strong> na Meta Ad Library
                  ({pendingAdSearch.country === 'ALL' ? 'todos os países' : pendingAdSearch.country}). Até {ADS_PER_SEARCH} anúncios,
                  custo máximo ≈ {MAX_SEARCH_COST} USD dos créditos Apify. Demora cerca de 1 minuto.
                </p>
                <div className="flex flex-wrap gap-gutter-sm">
                  <button type="button" onClick={runAdSearch} className="px-3 py-1.5 rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90">
                    Confirmar pesquisa
                  </button>
                  <button type="button" onClick={() => { setPendingAdSearch(null); filterCatalog(); }} className="px-3 py-1.5 rounded bg-surface-container-high border border-outline-variant text-on-surface font-label text-label-lg">
                    Só filtrar exemplos
                  </button>
                  <button type="button" onClick={() => setPendingAdSearch(null)} className="px-3 py-1.5 rounded text-on-surface-variant font-label text-label-lg hover:text-on-surface">
                    Cancelar
                  </button>
                </div>
              </div>
            ) : (
              <p className="font-body text-body-md text-on-surface-variant">
                {isLoading
                  ? 'A pesquisar…'
                  : `Com sessão iniciada, pesquisa anúncios ativos reais na Meta Ad Library (até ${ADS_PER_SEARCH}, ≈ ${MAX_SEARCH_COST} USD, pede confirmação). Sem palavra-chave, filtra o catálogo de exemplos.`}
              </p>
            )}
          </form>
        </div>

        {/* Explicit Error State Banner */}
        {errorMessage && (
          <div
            role="alert"
            className="rounded bg-error-container border border-error/50 p-gutter-md flex flex-wrap items-center justify-between gap-gutter-sm"
          >
            <div className="flex items-start gap-2 text-on-error-container">
              <span className="material-symbols-outlined text-[20px] text-error shrink-0">
                error
              </span>
              <div className="flex flex-col">
                <span className="font-label text-label-lg">Não foi possível concluir o pedido</span>
                <span className="font-body text-body-md">{errorMessage}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              className="px-3 py-1.5 rounded bg-surface-container border border-outline-variant text-on-surface font-label text-label-sm hover:bg-surface-container-high"
            >
              Fechar aviso
            </button>
          </div>
        )}

        {/* Explicit Demo Mode Notice after URL Submit */}
        {demoUrlNotice && (
          <div
            role="status"
            className="rounded bg-surface-container-low border border-primary/50 p-gutter-md flex flex-wrap items-center justify-between gap-gutter-sm"
          >
            <div className="flex items-start gap-2 text-on-surface">
              <span className="material-symbols-outlined text-[20px] text-primary shrink-0">
                science
              </span>
              <span className="font-body text-body-md">{demoUrlNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setDemoUrlNotice(null)}
              className="px-3 py-1 rounded bg-surface-container border border-outline-variant text-on-surface-variant font-label text-label-sm hover:text-on-surface"
            >
              Entendido
            </button>
          </div>
        )}
      </section>

      {/* Vitrine: aparece logo ao entrar (sem filtros ativos) */}
      {!filtersActive && (
        <MiningShowcase
          showcase={showcase}
          actions={cardActions}
          onPickNiche={(niche) => {
            setFilters({ niche });
            scrollToLibrary();
          }}
          onSeeAll={(preset) => {
            const map: Record<typeof preset, Partial<LibraryFilters>> = {
              recent: { source: showcase.recentAreDemo ? 'demo' : 'real' },
              saved: { collection: 'saved' },
              analyzed: { source: 'url-ai' },
              ads: { source: 'ads' },
            };
            setFilters(map[preset]);
            if (preset === 'ads') onChangeFormState({ ...formState, library: { ...filters, ...map[preset] }, sort: 'ads' });
            scrollToLibrary();
          }}
        />
      )}

      {/* Biblioteca completa: pesquisa, filtros, ordenação e carregamento incremental */}
      <section ref={libraryRef} aria-label="Biblioteca de ofertas" className="flex flex-col gap-gutter-md scroll-mt-20">
        <header className="flex flex-wrap items-end justify-between gap-gutter-sm">
          <div>
            <h2 className="font-headline text-headline-md text-on-surface">Biblioteca de ofertas ({libraryOffers.length})</h2>
            <p className="font-body text-body-md text-on-surface-variant">
              Todas as ofertas guardadas na conta e os exemplos do catálogo, cada uma com a origem dos dados à vista.
            </p>
          </div>
          {filtersActive && (
            <button type="button" onClick={handleResetFilters} className="font-label text-label-sm text-primary hover:underline">
              Limpar filtros e voltar à vitrine
            </button>
          )}
        </header>

        <div className="bg-surface-container border border-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-sm">
          <input
            type="search"
            value={filters.text}
            onChange={(e) => setFilters({ text: e.target.value })}
            placeholder="Pesquisar na biblioteca por nome, palavra-chave, URL, nicho, coleção ou nota…"
            aria-label="Pesquisar na biblioteca"
            className="w-full rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
          />
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-gutter-sm">
            <label className="flex flex-col gap-1">
              <span className="font-mono text-mono-sm text-on-surface-variant">Origem</span>
              <select value={filters.source} onChange={(e) => setFilters({ source: e.target.value as LibraryFilters['source'] })} className="w-full rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none cursor-pointer">
                <option value="all">Todas</option>
                <option value="real">Só dados reais</option>
                <option value="ads">Anúncios reais (Meta)</option>
                <option value="url-ai">Leitura real + IA</option>
                <option value="url">Leitura real (sem IA)</option>
                <option value="demo">Exemplos fictícios</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-mono text-mono-sm text-on-surface-variant">Nicho</span>
              <select value={filters.niche} onChange={(e) => setFilters({ niche: e.target.value })} className="w-full rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none cursor-pointer">
                <option value="Todas">Todos os nichos</option>
                {niches.map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-mono text-mono-sm text-on-surface-variant">País</span>
              <select value={filters.country} onChange={(e) => setFilters({ country: e.target.value })} className="w-full rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none cursor-pointer">
                <option value="Todos">Todos os países</option>
                <option value="Portugal">Portugal</option>
                <option value="Brasil">Brasil</option>
                <option value="Espanha">Espanha</option>
                <option value="EUA">EUA</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-mono text-mono-sm text-on-surface-variant">Idioma</span>
              <select value={filters.language} onChange={(e) => setFilters({ language: e.target.value })} className="w-full rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none cursor-pointer">
                <option value="all">Todos</option>
                {languages.map((l) => (
                  <option key={l} value={l}>{l.toUpperCase()}</option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-mono text-mono-sm text-on-surface-variant">Plataforma</span>
              <select value={filters.platform} onChange={(e) => setFilters({ platform: e.target.value })} className="w-full rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none cursor-pointer">
                <option value="Todas">Todas</option>
                <option value="Meta Ad Library">Meta Ad Library</option>
                <option value="TikTok Ads">TikTok Ads</option>
                <option value="YouTube Ads">YouTube Ads</option>
                <option value="Página Direta / SEO">Página Direta / SEO</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-mono text-mono-sm text-on-surface-variant">Preço</span>
              <select value={filters.priceRange} onChange={(e) => setFilters({ priceRange: e.target.value as LibraryFilters['priceRange'] })} className="w-full rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none cursor-pointer">
                <option value="all">Qualquer (inclui sem preço)</option>
                <option value="under-19">Até € 19</option>
                <option value="20-29">€ 20 – € 29</option>
                <option value="30-plus">Acima de € 30</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-mono text-mono-sm text-on-surface-variant">Descoberta</span>
              <select value={filters.date} onChange={(e) => setFilters({ date: e.target.value as LibraryFilters['date'] })} className="w-full rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none cursor-pointer">
                <option value="all">Qualquer data</option>
                <option value="7d">Últimos 7 dias</option>
                <option value="30d">Últimos 30 dias</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-mono text-mono-sm text-on-surface-variant">Coleção</span>
              <select value={filters.collection} onChange={(e) => setFilters({ collection: e.target.value })} className="w-full rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none cursor-pointer">
                <option value="all">Todas as ofertas</option>
                <option value="saved">Guardadas (favoritas)</option>
                {collections.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-mono text-mono-sm text-on-surface-variant">Ordenar por</span>
              <select
                value={sort}
                onChange={(e) => onChangeFormState({ ...formState, sort: e.target.value as LibrarySort })}
                className="w-full rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none cursor-pointer"
              >
                <option value="recent">Mais recentes</option>
                <option value="updated">Atualizadas recentemente</option>
                <option value="ads">Anúncios verificados</option>
                <option value="price-asc">Preço: menor primeiro</option>
                <option value="price-desc">Preço: maior primeiro</option>
              </select>
            </label>
          </div>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-gutter-md" aria-busy="true" aria-label="A atualizar a biblioteca">
            {[1, 2, 3].map((n) => (
              <div key={n} className="bg-surface-container border border-outline-variant rounded-md overflow-hidden animate-pulse">
                <div className="aspect-[16/9] bg-surface-container-high" />
                <div className="p-gutter-md flex flex-col gap-2">
                  <div className="h-3 w-24 bg-surface-container-high rounded" />
                  <div className="h-5 w-3/4 bg-surface-container-high rounded" />
                  <div className="h-3 w-1/2 bg-surface-container-low rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : libraryOffers.length === 0 ? (
          <div className="rounded-md border border-dashed border-outline bg-surface-container p-gutter-xl flex flex-col items-center text-center gap-gutter-md">
            <span className="material-symbols-outlined text-[28px] text-on-surface-variant" aria-hidden="true">manage_search</span>
            <div className="flex flex-col gap-1 max-w-md">
              <h3 className="font-headline text-headline-md text-on-surface">Nenhuma oferta corresponde aos filtros</h3>
              <p className="font-body text-body-md text-on-surface-variant">
                Altere a pesquisa ou os filtros. Ofertas sem preço visível não entram nos filtros de preço.
              </p>
            </div>
            <button type="button" onClick={handleResetFilters} className="px-4 py-2 rounded bg-primary text-on-primary hover:opacity-90 font-label text-label-lg">
              Repor filtros
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-gutter-md">
              {libraryOffers.slice(0, visibleCount).map((o) => (
                <OfferCard key={o.id} offer={o} actions={cardActions} />
              ))}
            </div>
            {visibleCount < libraryOffers.length && (
              <button
                type="button"
                onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
                className="self-center px-4 py-2 rounded bg-surface-container-high border border-outline-variant hover:border-outline text-on-surface font-label text-label-lg"
              >
                Mostrar mais ({libraryOffers.length - visibleCount} restantes)
              </button>
            )}
          </>
        )}
      </section>

          {/* Analysis History Section */}
          <section className="bg-surface-container border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <header className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-headline text-headline-md text-on-surface">
                  Histórico de análises
                </h2>
                <p className="font-body text-body-md text-on-surface-variant">
                  Pesquisas e URLs consultados, guardados na conta
                </p>
              </div>
              <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                {analysisHistory.length} registos
              </span>
            </header>

            <div className="divide-y divide-outline-variant border-t border-outline-variant">
              {analysisHistory.map((entry) => (
                <div
                  key={entry.id}
                  className="py-3 flex flex-wrap items-center justify-between gap-gutter-sm"
                >
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-mono-sm text-primary uppercase">
                        {entry.type === 'url' ? 'URL' : 'Pesquisa'}
                      </span>
                      <span className="font-body text-body-md text-on-surface truncate max-w-md">
                        {entry.query}
                      </span>
                    </div>
                    <span className="font-mono text-mono-sm text-on-surface-variant">
                      {entry.country} · {entry.category} · {entry.platform} · {entry.modeLabel} ·{' '}
                      {entry.createdAt ? formatWhen(entry.createdAt) : entry.timestamp}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleApplyHistory(entry)}
                    className="px-3 py-1 rounded bg-surface-container-low border border-outline-variant hover:border-outline font-label text-label-sm text-on-surface whitespace-nowrap"
                  >
                    Reabrir
                  </button>
                </div>
              ))}
            </div>
          </section>

      {/* Barra de comparação */}
      {compareIds.length > 0 && (
        <div className="fixed bottom-4 right-4 z-40 bg-surface-container-high border border-outline rounded-md shadow-2xl px-gutter-md py-gutter-sm flex items-center gap-gutter-sm">
          <span className="font-body text-body-md text-on-surface">{compareIds.length} de {MAX_COMPARE} para comparar</span>
          <button
            type="button"
            disabled={compareIds.length < 2}
            onClick={() => setShowCompare(true)}
            className="px-3 py-1.5 rounded bg-primary text-on-primary font-label text-label-sm disabled:opacity-50"
          >
            Comparar
          </button>
          <button type="button" onClick={() => setCompareIds([])} className="font-label text-label-sm text-on-surface-variant hover:text-on-surface">
            Limpar
          </button>
        </div>
      )}

      {showCompare && compared.length > 0 && (
        <OfferCompareDialog
          offers={compared}
          onClose={() => setShowCompare(false)}
          onRemove={(id) => {
            toggleCompare(id);
            if (compared.length <= 2) setShowCompare(false);
          }}
          onOpen={(o) => {
            setShowCompare(false);
            setSelectedOfferId(o.id);
          }}
        />
      )}

      {activeOffer && (
        <OfferDetailDrawer
          offer={activeOffer}
          history={analysisHistory.filter((h) => h.offerId === activeOffer.id)}
          collections={collections}
          busy={isLoading}
          onClose={() => setSelectedOfferId(null)}
          onToggleWatch={onToggleWatch}
          onAnalyze={analyzeOffer}
          onAnalyzeLanding={(url) => {
            onChangeFormState({ ...formState, urlInput: url });
            setSelectedOfferId(null);
            setDemoUrlNotice('Página de destino colocada no campo "URL de página de vendas". Clique em "Analisar URL" para a ler com IA.');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onGenerateConception={onGenerateConception}
          onCreateProduct={onCreateProductFromOffer}
          onCreateProject={onCreateOfferProject}
          onOpenCloner={onOpenCloner}
          onUpdateOffer={onUpdateOffer}
        />
      )}
    </div>
  );
};
