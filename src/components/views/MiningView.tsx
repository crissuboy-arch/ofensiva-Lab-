import React, { useMemo, useState } from 'react';
import {
  CountryName,
  MiningAnalysisEntry,
  MiningPlatform,
  WatchedOffer,
} from '../../types/radar';
import { analyzeUrlForReal } from '../../lib/mining/analyzeUrlClient';
import { offerFromAnalysis } from '../../lib/mining/offerFromAnalysis';
import { RealAnalysisPanel } from './RealAnalysisPanel';
import { AdEvidencePanel } from './AdEvidencePanel';
import { getSessionToken, searchAdsForReal } from '../../lib/mining/searchAdsClient';
import { offersFromAds } from '../../lib/mining/offersFromAds';
import {
  ADS_PER_SEARCH,
  APIFY_PRICE_PER_AD_USD,
  type AdLibraryCountry,
} from '../../lib/mining/analysisTypes';

const AD_COUNTRY: Record<string, AdLibraryCountry> = { Portugal: 'PT', Brasil: 'BR', Espanha: 'ES' };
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
}

interface MiningViewProps {
  offers: WatchedOffer[];
  formState: MiningFormState;
  onChangeFormState: (next: MiningFormState) => void;
  analysisHistory: MiningAnalysisEntry[];
  onAddHistoryEntry: (entry: MiningAnalysisEntry) => void;
  onAddDemoOffer: (offer: WatchedOffer) => void;
  onToggleWatch: (offerId: string) => void;
  onGenerateConception: (offer: WatchedOffer) => void;
  onCreateProductFromOffer: (offer: WatchedOffer) => void;
  onBackToOverview: () => void;
}

export const MiningView: React.FC<MiningViewProps> = ({
  offers,
  formState,
  onChangeFormState,
  analysisHistory,
  onAddHistoryEntry,
  onAddDemoOffer,
  onToggleWatch,
  onGenerateConception,
  onCreateProductFromOffer,
  onBackToOverview,
}) => {
  const [selectedOfferId, setSelectedOfferId] = useState<string | null>(offers[0]?.id || null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [demoUrlNotice, setDemoUrlNotice] = useState<string | null>(null);
  /** Pesquisa paga à espera de confirmação do utilizador. */
  const [pendingAdSearch, setPendingAdSearch] = useState<{ query: string; country: AdLibraryCountry } | null>(null);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(offers.map((o) => o.niche)));
    return ['Todas', ...unique];
  }, [offers]);

  const filteredOffers = useMemo(() => {
    const kw = formState.keyword.trim().toLowerCase();
    return offers.filter((offer) => {
      if (formState.country !== 'Todos' && offer.countryName !== formState.country) {
        return false;
      }
      if (formState.category !== 'Todas' && offer.niche !== formState.category) {
        return false;
      }
      if (formState.platform !== 'Todas' && offer.platform !== formState.platform) {
        return false;
      }
      if (formState.priceRange === 'under-19' && offer.priceNumericEur > 19) return false;
      if (
        formState.priceRange === '20-29' &&
        (offer.priceNumericEur < 20 || offer.priceNumericEur > 29)
      ) {
        return false;
      }
      if (formState.priceRange === '30-plus' && offer.priceNumericEur < 30) return false;

      if (kw) {
        const haystack = [
          offer.title,
          offer.niche,
          offer.promise,
          offer.mechanism,
          offer.targetAudience || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(kw)) return false;
      }
      return true;
    });
  }, [offers, formState]);

  const activeOffer = useMemo(
    () => offers.find((o) => o.id === selectedOfferId) || null,
    [offers, selectedOfferId]
  );

  const handleAnalyzeUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const rawUrl = formState.urlInput.trim();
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
      const offer = offerFromAnalysis(real.data, {
        id: realId,
        fallbackImageUrl: DEMO_IMAGE_URL,
        platform: formState.platform === 'Todas' ? undefined : formState.platform,
        niche: formState.category === 'Todas' ? undefined : formState.category,
      });
      onAddDemoOffer(offer);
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
        offerId: realId,
      });
      setSelectedOfferId(realId);
      setIsLoading(false);
      setDemoUrlNotice(
        real.data.ai
          ? `Página "${real.data.page.host}" lida e analisada com IA (${real.data.aiProvider}). Anúncios ativos e dias no ar não fazem parte desta leitura e ficam a 0.`
          : `Dados reais extraídos de "${real.data.page.host}" (título, preços, plataformas). Interpretação da IA indisponível: ${real.data.aiError ?? 'sem detalhe'}`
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
      const selectedNiche =
        formState.category === 'Todas' ? 'Produtividade' : formState.category;

      const fictionalOffer: WatchedOffer = {
        id: demoId,
        title: `Oferta Fictícia (${hostLabel})`,
        niche: selectedNiche,
        countryCode:
          selectedCountry === 'Brasil' ? 'BR' : selectedCountry === 'Espanha' ? 'ES' : 'PT',
        countryName: selectedCountry,
        platform:
          formState.platform === 'Todas' ? 'Página Direta / SEO' : formState.platform,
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
    [...found].reverse().forEach(onAddDemoOffer);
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
      offerId: found[0]?.id,
    });
    // Mostra os resultados: limpa filtros que os poderiam esconder (a palavra-chave mantém-se).
    onChangeFormState({ ...formState, category: 'Todas', platform: 'Todas', priceRange: 'all' });
    if (found[0]) setSelectedOfferId(found[0].id);
    const cost = result.data.estimatedCostUsd.toFixed(3).replace('.', ',');
    setDemoUrlNotice(
      result.data.ads.length
        ? `${result.data.ads.length} anúncios ativos reais encontrados na Meta Ad Library, agrupados em ${found.length} ofertas (por anunciante e página de destino). Custo ≈ ${cost} USD.`
        : `Nenhum anúncio ativo encontrado para "${query}". Custo ≈ ${cost} USD.`
    );
  };

  const filterCatalog = () => {
    setIsLoading(true);

    setTimeout(() => {
      onAddHistoryEntry({
        id: `hist-${Date.now()}`,
        type: 'search',
        query: formState.keyword.trim() || 'Todas as oportunidades filtradas',
        country: formState.country,
        category: formState.category,
        platform: formState.platform,
        timestamp: 'Agora mesmo',
        createdAt: new Date().toISOString(),
        resultCount: filteredOffers.length,
        modeLabel: 'Catálogo demonstrativo',
      });
      setIsLoading(false);
    }, 350);
  };

  const handleResetFilters = () => {
    setErrorMessage(null);
    setDemoUrlNotice(null);
    onChangeFormState({
      ...formState,
      keyword: '',
      country: 'Todos',
      category: 'Todas',
      priceRange: 'all',
      platform: 'Todas',
    });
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
      onChangeFormState({
        ...formState,
        keyword: entry.query === 'Todas as oportunidades filtradas' ? '' : entry.query,
        country: (entry.country as MiningFormState['country']) || 'Todos',
        category: entry.category || 'Todas',
        platform: (entry.platform as MiningFormState['platform']) || 'Todas',
      });
    }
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

        {/* Filters Row: Country, Category, Price, Platform */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-sm pt-gutter-sm border-t border-outline-variant">
          <label className="flex flex-col gap-1">
            <span className="font-mono text-mono-sm text-on-surface-variant">País</span>
            <select
              value={formState.country}
              onChange={(e) =>
                onChangeFormState({
                  ...formState,
                  country: e.target.value as MiningFormState['country'],
                })
              }
              className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none cursor-pointer"
            >
              <option value="Todos">Todos os países</option>
              <option value="Portugal">Portugal</option>
              <option value="Brasil">Brasil</option>
              <option value="Espanha">Espanha</option>
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-mono text-mono-sm text-on-surface-variant">Categoria</span>
            <select
              value={formState.category}
              onChange={(e) =>
                onChangeFormState({ ...formState, category: e.target.value })
              }
              className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none cursor-pointer"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-mono text-mono-sm text-on-surface-variant">Preço</span>
            <select
              value={formState.priceRange}
              onChange={(e) =>
                onChangeFormState({
                  ...formState,
                  priceRange: e.target.value as MiningFormState['priceRange'],
                })
              }
              className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none cursor-pointer"
            >
              <option value="all">Qualquer faixa</option>
              <option value="under-19">Até € 19</option>
              <option value="20-29">€ 20 – € 29</option>
              <option value="30-plus">Acima de € 30</option>
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-mono text-mono-sm text-on-surface-variant">Plataforma</span>
            <select
              value={formState.platform}
              onChange={(e) =>
                onChangeFormState({
                  ...formState,
                  platform: e.target.value as MiningFormState['platform'],
                })
              }
              className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none cursor-pointer"
            >
              <option value="Todas">Todas as plataformas</option>
              <option value="Meta Ad Library">Meta Ad Library</option>
              <option value="TikTok Ads">TikTok Ads</option>
              <option value="YouTube Ads">YouTube Ads</option>
              <option value="Página Direta / SEO">Página Direta / SEO</option>
            </select>
          </label>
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
                <span className="font-label text-label-lg">Não foi possível analisar o URL</span>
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

      {/* Main Results + Detail Drawer Grid */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-lg items-start">
        {/* Left/Center Results & History (7 cols when detail open, or 12 if closed) */}
        <div className="xl:col-span-7 flex flex-col gap-gutter-lg">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-headline-md text-on-surface">
              Resultados encontrados ({filteredOffers.length})
            </h2>
            {(formState.keyword ||
              formState.country !== 'Todos' ||
              formState.category !== 'Todas' ||
              formState.priceRange !== 'all' ||
              formState.platform !== 'Todas') && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="font-label text-label-sm text-primary hover:underline"
              >
                Limpar filtros
              </button>
            )}
          </div>

          {/* Loading State */}
          {isLoading ? (
            <div className="flex flex-col gap-gutter-md" aria-busy="true" aria-label="A carregar resultados">
              {[1, 2].map((n) => (
                <div
                  key={n}
                  className="bg-surface-container border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-sm animate-pulse"
                >
                  <div className="h-4 w-40 bg-surface-container-high rounded" />
                  <div className="h-6 w-2/3 bg-surface-container-high rounded" />
                  <div className="h-12 w-full bg-surface-container-low rounded" />
                  <div className="h-16 w-full bg-surface-container-low rounded" />
                </div>
              ))}
            </div>
          ) : filteredOffers.length === 0 ? (
            /* Empty State */
            <div className="rounded-md border border-dashed border-outline bg-surface-container p-gutter-xl flex flex-col items-center text-center gap-gutter-md">
              <div className="w-11 h-11 rounded-full bg-surface-container-high border border-outline-variant flex items-center justify-center">
                <span className="material-symbols-outlined text-[22px] text-on-surface-variant">
                  manage_search
                </span>
              </div>
              <div className="flex flex-col gap-1 max-w-md">
                <h3 className="font-headline text-headline-md text-on-surface">
                  Nenhuma oferta corresponde aos filtros
                </h3>
                <p className="font-body text-body-md text-on-surface-variant">
                  Altere a palavra-chave ou reponha os filtros de país, categoria, preço e plataforma para ver os exemplos disponíveis.
                </p>
              </div>
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-4 py-2 rounded bg-primary text-on-primary hover:opacity-90 font-label text-label-lg"
              >
                Repor filtros
              </button>
            </div>
          ) : (
            /* Results Cards */
            <div className="flex flex-col gap-gutter-md">
              {filteredOffers.map((offer) => {
                const isSelected = activeOffer?.id === offer.id;
                return (
                  <article
                    key={offer.id}
                    onClick={() => setSelectedOfferId(offer.id)}
                    className={`cursor-pointer bg-surface-container border rounded-md p-gutter-lg flex flex-col gap-gutter-md transition-colors ${
                      isSelected
                        ? 'border-primary bg-surface-container-high/40'
                        : 'border-outline-variant hover:border-outline'
                    }`}
                  >
                    <header className="flex flex-wrap items-start justify-between gap-gutter-sm">
                      <div className="flex flex-col gap-0.5">
                        <div className="flex flex-wrap items-center gap-2 font-mono text-mono-sm text-on-surface-variant">
                          <span className="text-primary">{offer.niche}</span>
                          <span aria-hidden="true">·</span>
                          <span>{offer.countryName || offer.countryCode}</span>
                          <span aria-hidden="true">·</span>
                          <span>{offer.isFictionalDemo === false ? 'Leitura real' : 'Exemplo fictício'}</span>
                        </div>
                        <h3 className="font-headline text-headline-md text-on-surface">
                          {offer.title}
                        </h3>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {offer.isWatched && (
                          <span className="font-label text-label-sm px-2 py-0.5 rounded-sm bg-positive-container text-positive">
                            Guardada
                          </span>
                        )}
                        <span className="font-mono text-mono-md text-on-surface bg-surface-container-low border border-outline-variant px-2.5 py-1 rounded-sm tabular-nums">
                          {offer.priceDisplay}
                        </span>
                      </div>
                    </header>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-sm">
                      <div className="p-3 rounded bg-surface-container-low border border-outline-variant">
                        <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                          Público-alvo
                        </span>
                        <p className="font-body text-body-md text-on-surface mt-1">
                          {offer.targetAudience || 'Público digital de entrada'}
                        </p>
                      </div>

                      <div className="p-3 rounded bg-surface-container-low border border-outline-variant">
                        <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                          Mecanismo apresentado
                        </span>
                        <p className="font-body text-body-md text-on-surface mt-1">
                          {offer.mechanism}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col gap-1">
                      <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                        Promessa principal
                      </span>
                      <p className="font-body text-body-md text-on-surface">{offer.promise}</p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-sm">
                      <div className="flex flex-col gap-1">
                        <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                          Estrutura do funil
                        </span>
                        <p className="font-body text-body-md text-on-surface-variant">
                          {offer.funnelSteps.join(' → ')}
                        </p>
                      </div>

                      <div className="flex flex-col gap-1">
                        <span className="font-mono text-mono-sm text-positive uppercase">
                          Oportunidades de diferenciação
                        </span>
                        <p className="font-body text-body-md text-on-surface-variant">
                          {(offer.differentiationOpportunities &&
                            offer.differentiationOpportunities[0]) ||
                            'Adaptar mecanismo para subnicho específico.'}
                        </p>
                      </div>
                    </div>

                    <footer className="pt-gutter-sm border-t border-outline-variant flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-mono-sm text-on-surface-variant">
                        Fonte: {offer.source || `${offer.platform || 'Catálogo'} · Exemplo fictício`}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedOfferId(offer.id);
                        }}
                        className="font-label text-label-lg text-primary hover:underline"
                      >
                        Ver painel de detalhes →
                      </button>
                    </footer>
                  </article>
                );
              })}
            </div>
          )}

          {/* Analysis History Section */}
          <section className="bg-surface-container border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <header className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-headline text-headline-md text-on-surface">
                  Histórico de análises
                </h2>
                <p className="font-body text-body-md text-on-surface-variant">
                  Registo das pesquisas e URLs consultados nesta sessão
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
        </div>

        {/* Right Detail Panel (5 cols) */}
        <aside
          aria-label="Painel de detalhes da oferta"
          className="xl:col-span-5 xl:sticky xl:top-20 bg-surface-container border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md"
        >
          {activeOffer ? (
            <>
              <header className="flex flex-col gap-1 pb-gutter-md border-b border-outline-variant">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-mono-sm text-primary uppercase">
                    {activeOffer.niche} · {activeOffer.priceDisplay}
                  </span>
                  <span className="font-mono text-mono-sm text-on-surface-variant">
                    {activeOffer.isFictionalDemo === false ? 'Leitura real' : 'Exemplo fictício'}
                  </span>
                </div>
                <h2 className="font-headline text-headline-lg text-on-surface">
                  {activeOffer.title}
                </h2>
                <p className="font-mono text-mono-sm text-on-surface-variant truncate">
                  {activeOffer.url}
                </p>
              </header>

              <div className="flex flex-col gap-gutter-sm">
                {activeOffer.realAnalysis && <RealAnalysisPanel analysis={activeOffer.realAnalysis} />}
                {activeOffer.adEvidence && (
                  <AdEvidencePanel
                    evidence={activeOffer.adEvidence}
                    onAnalyzeLanding={(url) => {
                      onChangeFormState({ ...formState, urlInput: url });
                      setDemoUrlNotice('Página de destino colocada no campo "URL de página de vendas". Clique em "Analisar URL" para a ler com IA.');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                  />
                )}

                <div className="p-3 rounded bg-surface-container-low border border-outline-variant">
                  <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                    Público-alvo{activeOffer.realAnalysis && ' · interpretação da IA'}
                  </span>
                  <p className="font-body text-body-md text-on-surface mt-1">
                    {activeOffer.targetAudience || 'Público digital de entrada'}
                  </p>
                </div>

                <div className="p-3 rounded bg-surface-container-low border border-outline-variant">
                  <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                    Promessa principal{activeOffer.realAnalysis && ' · interpretação da IA'}
                  </span>
                  <p className="font-body text-body-md text-on-surface mt-1">
                    {activeOffer.promise}
                  </p>
                </div>

                <div className="p-3 rounded bg-surface-container-low border border-outline-variant">
                  <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                    Mecanismo apresentado{activeOffer.realAnalysis && ' · interpretação da IA'}
                  </span>
                  <p className="font-body text-body-md text-on-surface mt-1">
                    {activeOffer.mechanism}
                  </p>
                </div>

                <div className="p-3 rounded bg-surface-container-low border border-outline-variant">
                  <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                    Estrutura do funil
                  </span>
                  <ol className="mt-1.5 flex flex-col gap-1">
                    {activeOffer.funnelSteps.map((step, i) => (
                      <li
                        key={i}
                        className="flex items-center gap-2 font-body text-body-md text-on-surface"
                      >
                        <span className="font-mono text-mono-sm text-primary tabular-nums">
                          0{i + 1}
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="p-3 rounded bg-surface-container-low border border-outline-variant">
                  <span className="font-mono text-mono-sm text-positive uppercase">
                    Oportunidades de diferenciação
                  </span>
                  <ul className="mt-1.5 flex flex-col gap-1.5">
                    {(
                      activeOffer.differentiationOpportunities || [
                        'Criar variação especializada para subnicho específico',
                        'Simplificar entrega em template pronto a usar',
                      ]
                    ).map((opp, idx) => (
                      <li
                        key={idx}
                        className="font-body text-body-md text-on-surface flex items-start gap-2"
                      >
                        <span className="text-positive" aria-hidden="true">
                          •
                        </span>
                        <span>{opp}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex items-center justify-between font-mono text-mono-sm text-on-surface-variant pt-1">
                  <span>Fonte da informação</span>
                  <span className="text-on-surface">
                    {activeOffer.source || `${activeOffer.platform || 'Catálogo'} · Fictício`}
                  </span>
                </div>
              </div>

              {/* Required 3 Action Buttons */}
              <div className="pt-gutter-md border-t border-outline-variant flex flex-col gap-gutter-sm">
                <button
                  type="button"
                  onClick={() => onToggleWatch(activeOffer.id)}
                  className={`w-full py-2.5 px-4 rounded border font-label text-label-lg inline-flex items-center justify-center gap-2 transition-colors ${
                    activeOffer.isWatched
                      ? 'bg-positive-container border-positive/50 text-positive'
                      : 'bg-surface-container-low border-outline-variant hover:border-outline text-on-surface'
                  }`}
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {activeOffer.isWatched ? 'bookmark_added' : 'bookmark_add'}
                  </span>
                  <span>
                    {activeOffer.isWatched ? 'Oferta guardada (remover)' : 'Guardar oferta'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onGenerateConception(activeOffer)}
                  className="w-full py-2.5 px-4 rounded bg-surface-container-high border border-outline-variant hover:border-outline text-on-surface font-label text-label-lg inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
                    psychology
                  </span>
                  <span>Gerar concepção diferenciada</span>
                </button>

                <button
                  type="button"
                  onClick={() => onCreateProductFromOffer(activeOffer)}
                  className="w-full py-2.5 px-4 rounded bg-primary text-on-primary hover:opacity-90 font-label text-label-lg inline-flex items-center justify-center gap-2 transition-opacity"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    rocket_launch
                  </span>
                  <span>Criar produto a partir desta oportunidade</span>
                </button>
              </div>
            </>
          ) : (
            <div className="py-10 text-center flex flex-col items-center gap-2">
              <span className="material-symbols-outlined text-[28px] text-on-surface-variant">
                touch_app
              </span>
              <h2 className="font-headline text-headline-md text-on-surface">
                Selecione uma oferta
              </h2>
              <p className="font-body text-body-md text-on-surface-variant">
                Clique em qualquer cartão à esquerda para inspecionar o funil completo e enviar os dados para os módulos de criação.
              </p>
            </div>
          )}
        </aside>
      </section>
    </div>
  );
};
