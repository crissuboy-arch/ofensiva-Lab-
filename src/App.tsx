import React, { useEffect, useRef, useState } from 'react';
import { applyCatalogMarks, catalogTouched, dedupeOffers, mergeOffer, type OfferUserPatch } from './lib/mining/library';
import { conceptionBrief, intelOf } from './lib/mining/report';
import { OfferBuilderModal } from './components/modals/OfferBuilderModal';
import { OfferWorkspaceView } from './components/offers/OfferWorkspaceView';
import { duplicatePage } from './lib/pages/blueprint';
import {
  duplicateWorkspace,
  recordFieldsFromWorkspace,
  workspaceFromIdea,
  workspaceFromMinedOffer,
  workspaceFromOfferRecord,
  type OfferWorkspace,
} from './lib/offers/workspace';
import { OfferDetailModal } from './components/modals/OfferDetailModal';
import { QuickActionModal } from './components/modals/QuickActionModal';
import { SeasonalIdeaGeneratorModal } from './components/modals/SeasonalIdeaGeneratorModal';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { CalendarView } from './components/views/CalendarView';
import {
  AnalyticsView,
  CheckoutSalesView,
  IntegrationsView,
} from './components/views/CommercialViews';
import { ConceptionsView } from './components/views/ConceptionsView';
import {
  IdeaDraftState,
  IdeasView,
} from './components/views/CreationViews';
import { MiningFormState, MiningView } from './components/views/MiningView';
import { OfferFilterTab, OffersView } from './components/views/OffersView';
import { OverviewView } from './components/views/OverviewView';
import {
  CreativesStudioView,
  DeliverablesView,
} from './components/views/ProductionViews';
import { SalesPagesView } from './components/views/SalesPagesView';
import {
  DEFAULT_SEASONAL_IDEA_FORM,
  INTERNATIONAL_MARKETS,
} from './data/marketsData';
import { INITIAL_PRODUCT_HUB } from './data/productHubData';
import {
  EXTRA_MINED_OFFERS,
  INITIAL_BUILT_OFFERS,
  INITIAL_CREATIVES,
  INITIAL_DELIVERABLES,
  INITIAL_IDEAS,
  INITIAL_INTEGRATIONS,
  INITIAL_MINING_HISTORY,
  INITIAL_NOTIFICATIONS,
  INITIAL_PROJECTS,
  INITIAL_TRANSACTIONS,
  INITIAL_WATCHED_OFFERS,
  SEASONAL_OPPORTUNITIES,
} from './data/radarData';
import {
  AppNotification,
  ConceptionProposal,
  ConceptionWorkspaceState,
  CountryName,
  CreativeAsset,
  CreativeBriefFromPage,
  DeliverableItem,
  GeneratedSeasonalIdea,
  IdeaConcept,
  IntegrationApp,
  MiningAnalysisEntry,
  NavSectionId,
  OfferBuilderState,
  OfferLifecycleStatus,
  OfferRecord,
  ProductHubRecord,
  ProductionProject,
  RegionCode,
  SalesPageRecord,
  SalesPageTemplateId,
  SaleTransaction,
  SeasonalIdeaFormState,
  SeasonalOpportunity,
  WatchedOffer,
} from './types/radar';
import {
  createInitialConceptionWorkspace,
  runConceptionReinvention,
} from './utils/conceptionEngine';
import { createDefaultOfferBuilderState } from './utils/offerBuilderEngine';
import {
  buildBlankSalesPage,
  buildCreativeBriefFromPage,
  buildSalesPageFromProduct,
  createProductHubFromOffer,
  generateCreativesFromBrief,
  parseImportedHtmlPage,
  syncPageWithProduct,
} from './utils/salesPageEngine';

const SEASONAL_FORM_STORAGE_KEY = 'radar_seasonal_idea_form_v1';
const BUILT_OFFERS_STORAGE_KEY = 'radar_built_offers_v1';
const OFFER_BUILDER_DRAFT_STORAGE_KEY = 'radar_offer_draft_v1';
const CONCEPTION_WORKSPACE_STORAGE_KEY = 'radar_conception_workspace_v1';
const PRODUCTS_HUB_STORAGE_KEY = 'radar_products_hub_v1';
const SALES_PAGES_STORAGE_KEY = 'radar_sales_pages_v1';
const CREATIVE_BRIEFS_STORAGE_KEY = 'radar_creative_briefs_v1';
const CREATIVES_LIST_STORAGE_KEY = 'radar_creatives_v1';
const DELIVERABLES_LIST_STORAGE_KEY = 'radar_deliverables_v1';
const MINED_OFFERS_STORAGE_KEY = 'radar_mined_offers_v1';
const MINING_HISTORY_STORAGE_KEY = 'radar_mining_history_v1';

/** Lê uma lista guardada; devolve [] se não existir ou estiver ilegível. */
function loadStoredList<T>(key: string): T[] {
  try {
    const saved = localStorage.getItem(key);
    const parsed = saved ? JSON.parse(saved) : null;
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** Guarda a lista; não cria a chave só para gravar uma lista vazia. */
function persistList<T>(key: string, list: T[]) {
  try {
    if (list.length === 0 && localStorage.getItem(key) === null) return;
    localStorage.setItem(key, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

// Ofertas e histórico de exemplo: nunca são gravados, só os que o utilizador cria.
const CATALOG_OFFERS = [...INITIAL_WATCHED_OFFERS, ...EXTRA_MINED_OFFERS];
const CATALOG_OFFER_IDS = new Set(CATALOG_OFFERS.map((o) => o.id));
const CATALOG_BY_ID = new Map(CATALOG_OFFERS.map((o) => [o.id, o]));
const SAMPLE_HISTORY_IDS = new Set(INITIAL_MINING_HISTORY.map((h) => h.id));

function safePersistJson<T>(key: string, value: T) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

function safePersistConceptionWorkspace(workspace: ConceptionWorkspaceState) {
  try {
    localStorage.setItem(CONCEPTION_WORKSPACE_STORAGE_KEY, JSON.stringify(workspace));
  } catch {
    try {
      const stripped: ConceptionWorkspaceState = {
        ...workspace,
        creatives: workspace.creatives.map((c) => ({ ...c, previewUrl: '' })),
      };
      localStorage.setItem(CONCEPTION_WORKSPACE_STORAGE_KEY, JSON.stringify(stripped));
    } catch {
      // Ignore storage errors
    }
  }
}

function safePersistOfferBuilderDraft(draft: OfferBuilderState) {
  try {
    localStorage.setItem(OFFER_BUILDER_DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // Fallback if large image data URLs exceed localStorage quota
    try {
      const stripped: OfferBuilderState = {
        ...draft,
        creatives: draft.creatives.map((c) => ({ ...c, previewUrl: '' })),
      };
      localStorage.setItem(OFFER_BUILDER_DRAFT_STORAGE_KEY, JSON.stringify(stripped));
    } catch {
      // Ignore storage errors
    }
  }
}

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSectionId>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [region, setRegion] = useState<RegionCode>('PT-EUR');
  const [searchQuery, setSearchQuery] = useState('');

  // Domain state
  const [offers, setOffers] = useState<WatchedOffer[]>(() => {
    const stored = loadStoredList<WatchedOffer>(MINED_OFFERS_STORAGE_KEY);
    return [
      // Ofertas mineradas pelo utilizador (guardadas, sem duplicados), seguidas do catálogo de exemplos
      // com as marcas do utilizador (guardada, coleções, notas).
      ...dedupeOffers(stored.filter((o) => !CATALOG_OFFER_IDS.has(o.id))),
      ...applyCatalogMarks(CATALOG_OFFERS, stored.filter((o) => CATALOG_OFFER_IDS.has(o.id))),
    ];
  });
  const offersRef = useRef(offers);
  offersRef.current = offers;

  useEffect(() => {
    // Do catálogo só se guardam os exemplos em que o utilizador mexeu.
    persistList(
      MINED_OFFERS_STORAGE_KEY,
      offers.filter((o) => {
        const original = CATALOG_BY_ID.get(o.id);
        return !original || catalogTouched(o, original);
      })
    );
  }, [offers]);
  const [projects, setProjects] = useState<ProductionProject[]>(INITIAL_PROJECTS);
  const [selectedProjectId, setSelectedProjectId] = useState<string>(INITIAL_PROJECTS[0].id);
  const [ideas, setIdeas] = useState<IdeaConcept[]>(INITIAL_IDEAS);

  const [deliverables, setDeliverables] = useState<DeliverableItem[]>(() => {
    try {
      const saved = localStorage.getItem(DELIVERABLES_LIST_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    return INITIAL_DELIVERABLES;
  });

  const [productsHub, setProductsHub] = useState<ProductHubRecord[]>(() => {
    try {
      const saved = localStorage.getItem(PRODUCTS_HUB_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    return INITIAL_PRODUCT_HUB;
  });

  const [salesPages, setSalesPages] = useState<SalesPageRecord[]>(() => {
    try {
      const saved = localStorage.getItem(SALES_PAGES_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    const starterProduct =
      INITIAL_PRODUCT_HUB.find((p) => p.id === 'proj-1') || INITIAL_PRODUCT_HUB[0];
    return starterProduct
      ? [
          buildSalesPageFromProduct({
            product: starterProduct,
            templateId: 'template-01-visual',
            deliverables: INITIAL_DELIVERABLES,
          }),
        ]
      : [];
  });
  const [selectedSalesPageId, setSelectedSalesPageId] = useState<string | null>(null);
  // M8: pedido para abrir o clonador (vindo da Mineração ou do projeto de oferta)
  const [clonerRequest, setClonerRequest] = useState<{ url?: string; projectId?: string; nonce: number } | null>(null);
  /** M9.1: pedido para abrir a fábrica de criativos com um projeto escolhido. */
  const [creativeRequest, setCreativeRequest] = useState<{ offerId?: string; nonce: number } | null>(null);

  const [creativeBriefs, setCreativeBriefs] = useState<CreativeBriefFromPage[]>(() => {
    try {
      const saved = localStorage.getItem(CREATIVE_BRIEFS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    return [];
  });

  const [creatives, setCreatives] = useState<CreativeAsset[]>(() => {
    try {
      const saved = localStorage.getItem(CREATIVES_LIST_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    return INITIAL_CREATIVES;
  });

  const [transactions, setTransactions] = useState<SaleTransaction[]>(INITIAL_TRANSACTIONS);
  const [integrations, setIntegrations] = useState<IntegrationApp[]>(INITIAL_INTEGRATIONS);
  const [notifications, setNotifications] = useState<AppNotification[]>(INITIAL_NOTIFICATIONS);
  const [confirmedSalesEur, setConfirmedSalesEur] = useState<number>(18420);

  useEffect(() => {
    safePersistJson(PRODUCTS_HUB_STORAGE_KEY, productsHub);
  }, [productsHub]);

  useEffect(() => {
    safePersistJson(SALES_PAGES_STORAGE_KEY, salesPages);
  }, [salesPages]);

  useEffect(() => {
    safePersistJson(CREATIVE_BRIEFS_STORAGE_KEY, creativeBriefs);
  }, [creativeBriefs]);

  useEffect(() => {
    safePersistJson(CREATIVES_LIST_STORAGE_KEY, creatives);
  }, [creatives]);

  useEffect(() => {
    safePersistJson(DELIVERABLES_LIST_STORAGE_KEY, deliverables);
  }, [deliverables]);

  // Preserved Calendário Sazonal & Mineração de Ofertas state across navigation
  const [calendarCountry, setCalendarCountry] = useState<CountryName>('Portugal');
  const [miningFormState, setMiningFormState] = useState<MiningFormState>({
    urlInput: '',
    keyword: '',
    country: 'Todos',
    category: 'Todas',
    priceRange: 'all',
    platform: 'Todas',
  });
  const [miningHistory, setMiningHistory] = useState<MiningAnalysisEntry[]>(() => [
    ...loadStoredList<MiningAnalysisEntry>(MINING_HISTORY_STORAGE_KEY).filter((h) => !SAMPLE_HISTORY_IDS.has(h.id)),
    ...INITIAL_MINING_HISTORY,
  ]);

  useEffect(() => {
    persistList(MINING_HISTORY_STORAGE_KEY, miningHistory.filter((h) => !SAMPLE_HISTORY_IDS.has(h.id)));
  }, [miningHistory]);

  // Seasonal Idea Generator Modal state (persisted temporarily in localStorage)
  const [isSeasonalModalOpen, setIsSeasonalModalOpen] = useState(false);
  const [seasonalFormState, setSeasonalFormState] = useState<SeasonalIdeaFormState>(() => {
    try {
      const saved = localStorage.getItem(SEASONAL_FORM_STORAGE_KEY);
      if (saved) {
        return { ...DEFAULT_SEASONAL_IDEA_FORM, ...JSON.parse(saved) };
      }
    } catch {
      // Ignore storage errors
    }
    return DEFAULT_SEASONAL_IDEA_FORM;
  });
  const [generatedSeasonalIdeas, setGeneratedSeasonalIdeas] = useState<GeneratedSeasonalIdea[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(SEASONAL_FORM_STORAGE_KEY, JSON.stringify(seasonalFormState));
    } catch {
      // Ignore storage errors
    }
  }, [seasonalFormState]);

  // Ofertas Module state & Construir oferta builder state (persisted locally)
  const [builtOffers, setBuiltOffers] = useState<OfferRecord[]>(() => {
    try {
      const saved = localStorage.getItem(BUILT_OFFERS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    return INITIAL_BUILT_OFFERS;
  });

  const [offersFilterTab, setOffersFilterTab] = useState<OfferFilterTab>('Todas');
  const [offersSearchQuery, setOffersSearchQuery] = useState('');
  const [isOfferBuilderOpen, setIsOfferBuilderOpen] = useState(false);
  const [editingBuiltOfferId, setEditingBuiltOfferId] = useState<string | null>(null);
  // M7: projeto de oferta aberto (dentro da secção Ofertas)
  const [workspaceOfferId, setWorkspaceOfferId] = useState<string | null>(null);
  const [offerBuilderState, setOfferBuilderState] = useState<OfferBuilderState>(() => {
    try {
      const saved = localStorage.getItem(OFFER_BUILDER_DRAFT_STORAGE_KEY);
      if (saved) {
        return createDefaultOfferBuilderState(JSON.parse(saved));
      }
    } catch {
      // Ignore storage errors
    }
    return createDefaultOfferBuilderState();
  });

  useEffect(() => {
    try {
      localStorage.setItem(BUILT_OFFERS_STORAGE_KEY, JSON.stringify(builtOffers));
    } catch {
      // Ignore quota errors on large attached previews
    }
  }, [builtOffers]);

  useEffect(() => {
    if (!editingBuiltOfferId) {
      safePersistOfferBuilderDraft(offerBuilderState);
    }
  }, [offerBuilderState, editingBuiltOfferId]);

  // Preserved Idea Generator quick draft state
  const [ideaDraft, setIdeaDraft] = useState<IdeaDraftState>({
    niche: 'IA & Automação',
    format: 'Templates Notion + Prompts',
    pain: 'Perda de 5h semanais a responder a propostas comerciais',
    ticketEur: 24,
  });

  // Motor de Concepções workspace state (persisted locally)
  const [conceptionWorkspace, setConceptionWorkspace] = useState<ConceptionWorkspaceState>(() => {
    try {
      const saved = localStorage.getItem(CONCEPTION_WORKSPACE_STORAGE_KEY);
      if (saved) {
        return { ...createInitialConceptionWorkspace(), ...JSON.parse(saved) };
      }
    } catch {
      // Ignore storage errors
    }
    return createInitialConceptionWorkspace();
  });

  useEffect(() => {
    safePersistConceptionWorkspace(conceptionWorkspace);
  }, [conceptionWorkspace]);

  const loadAndRunConceptionFromExternal = (params: {
    ideaInput: string;
    nicheHint: string;
    offerUrl?: string;
    importedSourceLabel: string;
  }) => {
    const result = runConceptionReinvention({
      ideaInput: params.ideaInput,
      offerUrl: params.offerUrl || '',
      creativesCount: 0,
      documentsCount: 0,
      nicheHint: params.nicheHint,
    });
    setConceptionWorkspace({
      ...createInitialConceptionWorkspace(),
      ideaInput: params.ideaInput,
      nicheHint: result.inferredNiche || params.nicheHint,
      offerUrl: params.offerUrl || '',
      importedSourceLabel: params.importedSourceLabel,
      diagnostic: result.diagnostic,
      proposals: result.proposals,
      approvedConceptionId: null,
      selectedForCompareIds: result.proposals.slice(0, 2).map((p) => p.id),
      activeProposalId: result.proposals[0]?.id || null,
      lastGeneratedForInput: params.ideaInput,
      sourceNotices: result.sourceNotices,
    });
  };

  // Modals & toast
  const [selectedOffer, setSelectedOffer] = useState<WatchedOffer | null>(null);
  const [quickModalMode, setQuickModalMode] = useState<'mining' | 'url' | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const handleToggleWatchOffer = (offerId: string) => {
    let nextWatchedState = false;
    let targetTitle = '';
    setOffers((prev) =>
      prev.map((o) => {
        if (o.id === offerId) {
          nextWatchedState = !o.isWatched;
          targetTitle = o.title;
          return { ...o, isWatched: nextWatchedState };
        }
        return o;
      })
    );
    setSelectedOffer((prev) =>
      prev && prev.id === offerId ? { ...prev, isWatched: !prev.isWatched } : prev
    );
    if (targetTitle) {
      showToast(
        nextWatchedState
          ? `Oferta "${targetTitle}" guardada em observação.`
          : `Oferta "${targetTitle}" removida da observação.`
      );
    }
  };

  /** Junta a oferta à biblioteca (atualiza em vez de duplicar o mesmo URL) e devolve o id final. */
  const handleAddOffer = (newOffer: WatchedOffer): string => {
    const { list, id, merged } = mergeOffer(offersRef.current, newOffer);
    offersRef.current = list;
    setOffers(list);
    if (merged) {
      showToast(`Oferta "${newOffer.title}" já estava na biblioteca: foi atualizada, sem duplicar.`);
      return id;
    }
    showToast(
      newOffer.adEvidence
        ? `Oferta "${newOffer.title}" adicionada (anúncios reais da Meta Ad Library).`
        : newOffer.isFictionalDemo === false
        ? `Oferta "${newOffer.title}" adicionada (leitura real da página).`
        : `Oferta "${newOffer.title}" adicionada ao catálogo demonstrativo.`
    );
    return id;
  };

  /** Atualiza campos do utilizador numa oferta (coleções, notas). */
  const handleUpdateOffer = (offerId: string, patch: OfferUserPatch) => {
    const list = offersRef.current.map((o) => (o.id === offerId ? { ...o, ...patch } : o));
    offersRef.current = list;
    setOffers(list);
  };

  const handleCloneOfferToConception = (offer: WatchedOffer) => {
    // M6: com relatório, envia avatar, dores, mecanismo e ângulo da versão atual.
    const intel = intelOf(offer);
    if (intel) {
      const brief = conceptionBrief(offer, intel);
      loadAndRunConceptionFromExternal({
        ideaInput: brief.ideaInput,
        nicheHint: brief.nicheHint,
        offerUrl: offer.url,
        importedSourceLabel: `Relatório de Mineração · ${offer.title}`,
      });
      setSelectedOffer(null);
      setActiveSection('conceptions');
      showToast('Relatório enviado para o construtor: avatar, dores, mecanismo e ângulo.');
      return;
    }
    const firstDiff =
      offer.differentiationOpportunities && offer.differentiationOpportunities[0]
        ? `\nOportunidade identificada: ${offer.differentiationOpportunities[0]}`
        : '';
    loadAndRunConceptionFromExternal({
      ideaInput: `${offer.title}\nPromessa observada: ${offer.promise}\nMecanismo atual: ${offer.mechanism}${firstDiff}`,
      nicheHint: offer.niche,
      offerUrl: offer.url,
      importedSourceLabel: `Oferta de Mineração · ${offer.title}`,
    });
    setSelectedOffer(null);
    setActiveSection('conceptions');
    showToast('Oferta diagnosticada e reinventada no Motor de Concepções.');
  };

  const handleCreateProductFromOffer = (offer: WatchedOffer) => {
    const newProject: ProductionProject = {
      id: `proj-${Date.now()}`,
      title: `${offer.title} (Nova Versão)`,
      niche: offer.niche,
      stageLabel: 'Etapa: Página de Vendas',
      targetSection: 'sales-pages',
      progress: 35,
      stepsSummary: 'Oportunidade · Concepção',
      actionLabel: 'Continuar',
      ticketEur: offer.priceNumericEur || 24,
      mechanism:
        (offer.differentiationOpportunities && offer.differentiationOpportunities[0]) ||
        offer.mechanism,
      promise: offer.promise,
      headline: offer.promise,
      subheadline: `Desenvolvido a partir da oportunidade "${offer.title}" (${offer.niche}), adaptado para diferenciação direta.`,
      bullets: [
        'Estrutura modular pronta a aplicar em menos de 15 minutos',
        'Mecanismo diferenciado face às ofertas atuais do nicho',
        'Guia rápido de execução incluído',
      ],
      guarantee: 'Garantia incondicional de 14 dias.',
      ctaText: 'Aceder agora',
      orderBumpTitle: 'Pack Complementar de Execução Rápida',
      orderBumpPriceEur: 9,
    };

    setProjects((prev) => [newProject, ...prev]);
    setSelectedProjectId(newProject.id);

    const market =
      INTERNATIONAL_MARKETS.find((m) => m.code === offer.countryCode) ||
      INTERNATIONAL_MARKETS[0];
    const nowIso = new Date().toISOString();
    const newBuilt: OfferRecord = {
      id: `built-offer-${Date.now()}`,
      name: newProject.title,
      niche: offer.niche,
      targetAudience: offer.targetAudience || `Público de ${offer.niche} em ${market.name}`,
      countryCode: market.code,
      countryName: market.name,
      countryFlag: market.flag,
      language: market.language,
      currencyCode: market.currencyCode,
      currencySymbol: market.currencySymbol,
      promise: offer.promise,
      mechanism: newProject.mechanism,
      priceDisplay: `${market.currencySymbol} ${offer.priceNumericEur || market.defaultMinPrice}`,
      priceNumeric: offer.priceNumericEur || market.defaultMinPrice,
      isPriceSuggestedByAi: false,
      status: 'Em produção',
      createdAt: nowIso,
      updatedAt: nowIso,
      origin: { type: 'manual', label: `Mineração · ${offer.title}` },
      builderState: createDefaultOfferBuilderState({
        activeSourceTab: offer.url ? 'link' : 'prompt',
        enabledSources: offer.url ? ['link', 'prompt'] : ['prompt'],
        promptText: `Oferta baseada na oportunidade "${offer.title}".\nPromessa: ${offer.promise}\nMecanismo: ${newProject.mechanism}`,
        pageUrl: offer.url || '',
        countryCode: market.code,
        language: market.language,
        currencyCode: market.currencyCode,
        currencySymbol: market.currencySymbol,
        priceInput: String(offer.priceNumericEur || market.defaultMinPrice),
        suggestedNiche: offer.niche,
        suggestedTitle: newProject.title,
        origin: { type: 'manual', label: `Mineração · ${offer.title}` },
      }),
    };
    setBuiltOffers((prev) => [newBuilt, ...prev]);
    setActiveSection('offers');
    showToast(`Oferta "${newProject.title}" criada em Ofertas.`);
  };

  // Opens the full "Gerar Ideias Sazonais" modal pre-populated with the Calendar Event data
  const handleCreateIdeaFromSeasonalEvent = (event: SeasonalOpportunity) => {
    const countryCodeMap: Record<CountryName, string> = {
      Portugal: 'PT',
      Brasil: 'BR',
      Espanha: 'ES',
    };
    const marketCode = countryCodeMap[event.country] || 'PT';
    const market =
      INTERNATIONAL_MARKETS.find((m) => m.code === marketCode) || INTERNATIONAL_MARKETS[0];

    const [yearStr, monthStr] = event.isoDate.split('-');
    const parsedYear = Number(yearStr) || 2026;
    const parsedMonthIdx = Math.max(0, Math.min(11, (Number(monthStr) || 12) - 1));

    const firstIdeaText = event.productIdeas[0] || '';
    const inferredFormat = firstIdeaText.toLowerCase().includes('planilha') ||
      firstIdeaText.toLowerCase().includes('mapa')
      ? 'Planilha'
      : firstIdeaText.toLowerCase().includes('notion')
      ? 'Templates'
      : firstIdeaText.toLowerCase().includes('kit')
      ? 'Kit digital'
      : 'eBook';

    setSeasonalFormState((prev) => ({
      ...prev,
      countryCode: market.code,
      customCountryName: undefined,
      language: market.language,
      currencyCode: market.currencyCode,
      currencySymbol: market.currencySymbol,
      minPrice: market.defaultMinPrice,
      maxPrice: market.defaultMaxPrice,
      selectedYear: parsedYear,
      selectedMonths: [parsedMonthIdx],
      selectedEventTitles: [event.title],
      customDate: '',
      customEventName: '',
      niche: event.suggestedNiche,
      customNiche: '',
      subniche: event.relatedNiches.join(' · '),
      mainPain: event.angleIdea,
      desiredTransformation: event.offerAngles[0] || event.angleIdea,
      productFormat: inferredFormat,
      testInstructions: `Explorar o contexto comercial de "${event.title}" (${event.dateLabel} · ${event.country}). Ideia de referência: ${firstIdeaText}`,
    }));

    setIsSeasonalModalOpen(true);
  };

  const handleSaveSeasonalIdeaToPortfolio = (seasonalIdea: GeneratedSeasonalIdea) => {
    const newConcept: IdeaConcept = {
      id: seasonalIdea.id,
      title: seasonalIdea.provisionalName,
      niche: seasonalIdea.niche,
      subniche: seasonalIdea.subniche,
      format: seasonalIdea.recommendedProduct,
      painPoint: `${seasonalIdea.specificProblem} (${seasonalIdea.seasonalRelation})`,
      uniqueMechanism: seasonalIdea.differentiationMechanism,
      suggestedPriceEur: seasonalIdea.minPriceNum,
      estimatedCpaEur: 0,
      seasonalIdea,
    };

    setIdeas((prev) => {
      const exists = prev.some((item) => item.id === newConcept.id);
      if (exists) {
        return prev.map((item) => (item.id === newConcept.id ? newConcept : item));
      }
      return [newConcept, ...prev];
    });
    showToast(`Ideia "${seasonalIdea.provisionalName}" guardada em Gerador de Ideias.`);
  };

  const normalizeSeasonalTicketToEur = (idea: GeneratedSeasonalIdea): number => {
    const raw = idea.minPriceNum || 24;
    if (idea.currencySymbol === 'R$') return Math.min(97, Math.max(7, Math.round(raw / 5.35)));
    if (idea.currencySymbol === 'Kz' || idea.currencySymbol === 'CFA') return 19;
    if (idea.currencySymbol === 'MT' || idea.currencySymbol === '¥' || idea.currencySymbol === 'Esc') return 24;
    if (raw > 97) return 29;
    return Math.min(97, Math.max(5, Math.round(raw)));
  };

  const handleSendSeasonalIdeaToConception = (seasonalIdea: GeneratedSeasonalIdea) => {
    loadAndRunConceptionFromExternal({
      ideaInput: `${seasonalIdea.provisionalName} (${seasonalIdea.recommendedProduct})\nProblema específico: ${seasonalIdea.specificProblem}\nPromessa: ${seasonalIdea.suggestedPromise}\nMecanismo inicial: ${seasonalIdea.differentiationMechanism}\nContexto sazonal: ${seasonalIdea.seasonalRelation}`,
      nicheHint: `${seasonalIdea.niche} · ${seasonalIdea.subniche}`,
      importedSourceLabel: `Gerador Sazonal · ${seasonalIdea.countryName} · ${seasonalIdea.priceRange}`,
    });
    setIsSeasonalModalOpen(false);
    setActiveSection('conceptions');
    showToast(`Ideia "${seasonalIdea.provisionalName}" enviada e diagnosticada no Motor de Concepções.`);
  };

  const handleCreateOfferFromSeasonalIdea = (seasonalIdea: GeneratedSeasonalIdea) => {
    const newProject: ProductionProject = {
      id: `proj-${Date.now()}`,
      title: seasonalIdea.provisionalName,
      niche: seasonalIdea.niche,
      stageLabel: 'Etapa: Página de Vendas',
      targetSection: 'sales-pages',
      progress: 30,
      stepsSummary: 'Ideia Sazonal · Concepção',
      actionLabel: 'Continuar',
      ticketEur: normalizeSeasonalTicketToEur(seasonalIdea),
      mechanism: seasonalIdea.differentiationMechanism,
      promise: seasonalIdea.suggestedPromise,
      headline: seasonalIdea.suggestedPromise,
      subheadline: `${seasonalIdea.commercialJustification} (${seasonalIdea.seasonalRelation})`,
      bullets: [
        `Formato: ${seasonalIdea.recommendedProduct}`,
        `Público: ${seasonalIdea.targetAudience}`,
        seasonalIdea.hypothesesToValidate[0] || 'Pronto para validação inicial',
      ],
      guarantee: 'Garantia incondicional de 14 dias.',
      ctaText: `Aceder agora (${seasonalIdea.priceRange})`,
      orderBumpTitle: 'Pack Complementar de Implementação Sazonal',
      orderBumpPriceEur: 9,
    };

    setProjects((prev) => [newProject, ...prev]);
    setSelectedProjectId(newProject.id);
    setIsSeasonalModalOpen(false);
    setActiveSection('offers');
    showToast(`Oferta "${newProject.title}" criada em Minhas Ofertas.`);
  };

  const handlePromoteIdea = (idea: IdeaConcept) => {
    loadAndRunConceptionFromExternal({
      ideaInput: idea.seasonalIdea
        ? `${idea.title} (${idea.format})\nProblema: ${idea.seasonalIdea.specificProblem}\nPromessa: ${idea.seasonalIdea.suggestedPromise}`
        : `${idea.title} (${idea.format})\nDor: ${idea.painPoint}\nMecanismo inicial: ${idea.uniqueMechanism}`,
      nicheHint: idea.subniche ? `${idea.niche} · ${idea.subniche}` : idea.niche,
      importedSourceLabel: `Gerador de Ideias · ${idea.title}`,
    });
    setActiveSection('conceptions');
    showToast(`Ideia "${idea.title}" diagnosticada no Motor de Concepções.`);
  };

  const handleOpenNewOfferBuilder = () => {
    setEditingBuiltOfferId(null);
    setOfferBuilderState(createDefaultOfferBuilderState());
    setIsOfferBuilderOpen(true);
  };

  const handleResumeOfferDraft = () => {
    setEditingBuiltOfferId(null);
    setIsOfferBuilderOpen(true);
  };

  const handleContinueSavedOffer = (offer: OfferRecord) => {
    setEditingBuiltOfferId(offer.id);
    setOfferBuilderState(
      createDefaultOfferBuilderState({
        ...offer.builderState,
        countryCode: offer.countryCode,
        language: offer.language,
        currencyCode: offer.currencyCode,
        currencySymbol: offer.currencySymbol,
        suggestedNiche: offer.niche,
        suggestedTitle: offer.name,
      })
    );
    setIsOfferBuilderOpen(true);
  };

  const handleBuildOfferFromCalendarEvent = (event: SeasonalOpportunity) => {
    const countryCodeMap: Record<CountryName, string> = {
      Portugal: 'PT',
      Brasil: 'BR',
      Espanha: 'ES',
    };
    const code = countryCodeMap[event.country] || 'PT';
    const market = INTERNATIONAL_MARKETS.find((m) => m.code === code) || INTERNATIONAL_MARKETS[0];
    setEditingBuiltOfferId(null);
    setOfferBuilderState(
      createDefaultOfferBuilderState({
        activeSourceTab: 'prompt',
        enabledSources: ['prompt'],
        promptText: `Oferta sazonal para "${event.title}" (${event.dateLabel} · ${event.country}).\nIdeia base: ${event.productIdeas[0] || ''}\nÂngulo sugerido: ${event.angleIdea}`,
        countryCode: market.code,
        language: market.language,
        currencyCode: market.currencyCode,
        currencySymbol: market.currencySymbol,
        improvementsText: event.offerAngles[0] || '',
        origin: {
          type: 'calendar',
          label: `Calendário Sazonal · ${event.dateLabel}`,
          sourceId: event.id,
        },
        suggestedNiche: event.suggestedNiche,
        suggestedTitle: event.productIdeas[0] || event.title,
      })
    );
    setIsOfferBuilderOpen(true);
  };

  const handleTransformConceptionToOffer = (
    conception: ConceptionProposal,
    nicheHint: string
  ) => {
    setEditingBuiltOfferId(null);
    setOfferBuilderState(
      createDefaultOfferBuilderState({
        activeSourceTab: 'prompt',
        enabledSources: ['prompt'],
        promptText: `Produto: ${conception.provisionalName}\nFormato tangível: ${conception.tangibleFormatTag}\nPúblico específico: ${conception.specificAudience}\nProblema negligenciado: ${conception.neglectedProblem}\nResultado esperado: ${conception.concreteExpectedResult}\nMecanismo único: ${conception.uniqueMechanism}\nEntregáveis previstos:\n- ${conception.exactDeliverables.join('\n- ')}`,
        countryCode: 'PT',
        language: 'Português',
        currencyCode: 'EUR',
        currencySymbol: '€',
        priceInput: String(conception.priceEstimateNumericEur || 24),
        improvementsText: conception.differentiationInsight,
        origin: {
          type: 'conception',
          label: `Motor de Concepções · ${conception.tangibleFormatTag}`,
          sourceId: conception.id,
        },
        suggestedNiche: nicheHint || 'Produtos Digitais',
        suggestedTitle: conception.provisionalName,
      })
    );
    setIsOfferBuilderOpen(true);
    showToast(`Concepção "${conception.provisionalName}" carregada em Construir oferta.`);
  };

  const handlePlanConceptionDeliverables = (conception: ConceptionProposal) => {
    const newDeliverable: DeliverableItem = {
      id: `del-${Date.now()}`,
      projectId: selectedProjectId || projects[0]?.id || 'proj-1',
      name: conception.provisionalName,
      format: conception.tangibleFormatTag,
      size: 'Plano estruturado',
      modulesCount: conception.exactDeliverables.length,
      status: 'Em revisão',
      contents: conception.exactDeliverables,
    };
    setDeliverables((prev) => [newDeliverable, ...prev]);
    setActiveSection('deliverables');
    showToast(`Plano de entregáveis criado para "${conception.provisionalName}".`);
  };

  const handleCreateConceptionPrototype = (
    conception: ConceptionProposal,
    nicheHint: string
  ) => {
    const firstLineHow = conception.howItWorksInPractice.split('\n')[0] || conception.howItWorksInPractice;
    const newId = `prod-conc-${Date.now()}`;
    const newProject: ProductionProject = {
      id: newId,
      title: conception.provisionalName,
      niche: nicheHint || 'Produtos Digitais',
      stageLabel: 'Etapa: Protótipo & Página de Vendas',
      targetSection: 'sales-pages',
      progress: 45,
      stepsSummary: 'Concepção Aprovada · Protótipo',
      actionLabel: 'Continuar',
      ticketEur: conception.priceEstimateNumericEur || 24,
      mechanism: conception.uniqueMechanism,
      promise: conception.concreteExpectedResult,
      headline: conception.concreteExpectedResult,
      subheadline: `${firstLineHow} · Mecanismo: ${conception.uniqueMechanism}.`,
      bullets: conception.exactDeliverables,
      guarantee: 'Garantia incondicional de 14 dias.',
      ctaText: `Aceder ao sistema (€ ${conception.priceEstimateNumericEur || 24})`,
      orderBumpTitle: `Pack Complementar · ${conception.exactDeliverables[conception.exactDeliverables.length - 1] || 'Guia de Aplicação'}`,
      orderBumpPriceEur: 9,
    };

    const newProductHub: ProductHubRecord = {
      id: newId,
      name: conception.provisionalName,
      niche: nicheHint || 'Produtos Digitais',
      subniche: conception.tangibleFormatTag,
      targetAudience: conception.specificAudience,
      countryCode: 'PT',
      countryName: 'Portugal',
      countryFlag: '🇵🇹',
      language: 'Português',
      currencyCode: 'EUR',
      currencySymbol: '€',
      mainProblem: conception.neglectedProblem,
      audienceDesire: conception.concreteExpectedResult,
      uniqueMechanism: conception.uniqueMechanism,
      approvedPromise: conception.concreteExpectedResult,
      fullDescription: conception.howItWorksInPractice,
      benefits: conception.benefits,
      normalPrice: Math.round((conception.priceEstimateNumericEur || 24) * 1.4),
      promoPrice: conception.priceEstimateNumericEur || 24,
      offerConditions: 'Acesso digital imediato após confirmação no checkout.',
      guarantee: 'Garantia incondicional de 14 dias',
      guaranteeConditions: 'Teste sem risco durante 14 dias corridos.',
      visualAssets: [],
      mainDeliverables: conception.exactDeliverables,
      bonuses: [],
      orderBumps: [],
      authorizedTestimonials: [],
      faqs: [],
      checkoutUrl: '',
      visualIdentity: {
        primaryAccent: '#1F7A4C',
        highlightSurface: '#E7F5EC',
        canvasSurface: '#F8FAF7',
        textColor: '#15171C',
        headingFont: 'Archivo',
        bodyFont: 'Commissioner',
      },
      productionStatus: 'Aprovado',
      stageStatuses: {
        idea: 'Aprovado',
        conception: 'Aprovado',
        offer: 'Em produção',
        deliverables: 'Em produção',
        'sales-page': 'Em produção',
        creatives: 'Pendente',
        checkout: 'Pendente',
      },
      linkedConceptionId: conception.id,
      updatedAt: new Date().toISOString(),
      versionNumber: 1,
    };

    const generatedPage = buildSalesPageFromProduct({
      product: newProductHub,
      templateId: 'template-01-visual',
      deliverables,
    });

    setProjects((prev) => [newProject, ...prev]);
    setProductsHub((prev) => [newProductHub, ...prev]);
    setSalesPages((prev) => [generatedPage, ...prev]);
    setSelectedProjectId(newProject.id);
    setSelectedSalesPageId(generatedPage.id);
    setActiveSection('sales-pages');
    showToast(`Página de vendas de "${conception.provisionalName}" montada automaticamente.`);
  };

  const handleBuildOfferFromSeasonalIdea = (seasonalIdea: GeneratedSeasonalIdea) => {
    const market =
      INTERNATIONAL_MARKETS.find((m) => m.name === seasonalIdea.countryName) ||
      INTERNATIONAL_MARKETS[0];
    setEditingBuiltOfferId(null);
    setIsOfferBuilderOpen(true);
    setIsSeasonalModalOpen(false);
    setOfferBuilderState(
      createDefaultOfferBuilderState({
        activeSourceTab: 'prompt',
        enabledSources: ['prompt'],
        promptText: `Oferta: ${seasonalIdea.provisionalName}\nPúblico-alvo: ${seasonalIdea.targetAudience}\nProblema: ${seasonalIdea.specificProblem}\nPromessa: ${seasonalIdea.suggestedPromise}\nMecanismo: ${seasonalIdea.differentiationMechanism}\nProduto recomendado: ${seasonalIdea.recommendedProduct}\nContexto sazonal: ${seasonalIdea.seasonalRelation}`,
        countryCode: market.code,
        language: seasonalIdea.language || market.language,
        currencyCode: market.currencyCode,
        currencySymbol: seasonalIdea.currencySymbol || market.currencySymbol,
        priceInput: String(seasonalIdea.minPriceNum || ''),
        origin: {
          type: 'idea',
          label: 'Gerador de Ideias',
          sourceId: seasonalIdea.id,
        },
        suggestedNiche: seasonalIdea.niche,
        suggestedTitle: seasonalIdea.provisionalName,
      })
    );
  };

  const handleBuildOfferFromIdeaConcept = (idea: IdeaConcept) => {
    if (idea.seasonalIdea) {
      handleBuildOfferFromSeasonalIdea(idea.seasonalIdea);
      return;
    }
    setEditingBuiltOfferId(null);
    setOfferBuilderState(
      createDefaultOfferBuilderState({
        activeSourceTab: 'prompt',
        enabledSources: ['prompt'],
        promptText: `Ideia: ${idea.title}\nFormato: ${idea.format}\nDor principal: ${idea.painPoint}\nMecanismo único: ${idea.uniqueMechanism}`,
        priceInput: String(idea.suggestedPriceEur || ''),
        origin: {
          type: 'idea',
          label: 'Gerador de Ideias',
          sourceId: idea.id,
        },
        suggestedNiche: idea.niche,
        suggestedTitle: idea.title,
      })
    );
    setIsOfferBuilderOpen(true);
  };

  const handleSaveBuiltOffer = (payload: {
    name: string;
    niche: string;
    targetAudience: string;
    promise: string;
    mechanism: string;
    priceDisplay: string;
    priceNumeric: number | null;
    isPriceSuggestedByAi: boolean;
    status: OfferLifecycleStatus;
    builderState: OfferBuilderState;
  }) => {
    const nowIso = new Date().toISOString();
    const market =
      INTERNATIONAL_MARKETS.find((m) => m.code === payload.builderState.countryCode) ||
      INTERNATIONAL_MARKETS[0];
    const countryName =
      payload.builderState.countryCode === 'CUSTOM' &&
      payload.builderState.customCountryName?.trim()
        ? payload.builderState.customCountryName.trim()
        : market.name;
    const countryFlag = payload.builderState.countryCode === 'CUSTOM' ? '🌍' : market.flag;

    if (editingBuiltOfferId) {
      setBuiltOffers((prev) =>
        prev.map((item) =>
          item.id === editingBuiltOfferId
            ? {
                ...item,
                name: payload.name,
                niche: payload.niche,
                targetAudience: payload.targetAudience,
                countryCode: payload.builderState.countryCode,
                countryName,
                countryFlag,
                language: payload.builderState.language,
                currencyCode: payload.builderState.currencyCode,
                currencySymbol: payload.builderState.currencySymbol,
                promise: payload.promise,
                mechanism: payload.mechanism,
                priceDisplay: payload.priceDisplay,
                priceNumeric: payload.priceNumeric,
                isPriceSuggestedByAi: payload.isPriceSuggestedByAi,
                status: payload.status,
                updatedAt: nowIso,
                builderState: {
                  ...payload.builderState,
                  suggestedTitle: payload.name,
                  suggestedNiche: payload.niche,
                },
              }
            : item
        )
      );
      showToast(`Oferta "${payload.name}" atualizada.`);
    } else {
      const newOffer: OfferRecord = {
        id: `built-offer-${Date.now()}`,
        name: payload.name,
        niche: payload.niche,
        targetAudience: payload.targetAudience,
        countryCode: payload.builderState.countryCode,
        countryName,
        countryFlag,
        language: payload.builderState.language,
        currencyCode: payload.builderState.currencyCode,
        currencySymbol: payload.builderState.currencySymbol,
        promise: payload.promise,
        mechanism: payload.mechanism,
        priceDisplay: payload.priceDisplay,
        priceNumeric: payload.priceNumeric,
        isPriceSuggestedByAi: payload.isPriceSuggestedByAi,
        status: payload.status,
        createdAt: nowIso,
        updatedAt: nowIso,
        origin: payload.builderState.origin,
        builderState: {
          ...payload.builderState,
          suggestedTitle: payload.name,
          suggestedNiche: payload.niche,
        },
      };
      setBuiltOffers((prev) => [newOffer, ...prev]);
      const hubProduct = createProductHubFromOffer(newOffer);
      setProductsHub((prev) => [hubProduct, ...prev]);
      setOfferBuilderState(createDefaultOfferBuilderState());
      showToast(`Oferta "${newOffer.name}" guardada em Ofertas e na Base Central de Produtos.`);
    }

    if (editingBuiltOfferId) {
      setProductsHub((prev) =>
        prev.map((prod) =>
          prod.linkedOfferId === editingBuiltOfferId || prod.id === editingBuiltOfferId
            ? {
                ...prod,
                name: payload.name,
                niche: payload.niche,
                targetAudience: payload.targetAudience,
                approvedPromise: payload.promise,
                uniqueMechanism: payload.mechanism,
                promoPrice: payload.priceNumeric,
                versionNumber: prod.versionNumber + 1,
                updatedAt: nowIso,
              }
            : prod
        )
      );
      setSalesPages((prev) =>
        prev.map((pg) => {
          const matched = productsHub.find(
            (pr) =>
              (pr.linkedOfferId === editingBuiltOfferId || pr.id === editingBuiltOfferId) &&
              pr.id === pg.productId
          );
          if (!matched) return pg;
          return syncPageWithProduct(
            pg,
            { ...matched, name: payload.name, versionNumber: matched.versionNumber + 1 },
            deliverables,
            false
          );
        })
      );
    }

    setIsOfferBuilderOpen(false);
    setEditingBuiltOfferId(null);
    setActiveSection('offers');
  };

  const handleUpdateBuiltOfferMeta = (
    offerId: string,
    patch: {
      name: string;
      niche: string;
      targetAudience: string;
      promise: string;
      mechanism: string;
      priceNumeric: number | null;
      priceDisplay: string;
      countryCode: string;
      status: OfferLifecycleStatus;
      statusNotice?: string;
    }
  ) => {
    const market =
      INTERNATIONAL_MARKETS.find((m) => m.code === patch.countryCode) ||
      INTERNATIONAL_MARKETS[0];
    const nowIso = new Date().toISOString();
    setBuiltOffers((prev) =>
      prev.map((item) =>
        item.id === offerId
          ? {
              ...item,
              name: patch.name,
              niche: patch.niche,
              targetAudience: patch.targetAudience,
              promise: patch.promise,
              mechanism: patch.mechanism,
              priceNumeric: patch.priceNumeric,
              priceDisplay: patch.priceDisplay,
              countryCode: patch.countryCode,
              countryName: market.name,
              countryFlag: market.flag,
              language: item.countryCode === patch.countryCode ? item.language : market.language,
              currencyCode:
                item.countryCode === patch.countryCode ? item.currencyCode : market.currencyCode,
              currencySymbol:
                item.countryCode === patch.countryCode ? item.currencySymbol : market.currencySymbol,
              status: patch.status,
              statusNotice: patch.statusNotice,
              updatedAt: nowIso,
              builderState: {
                ...item.builderState,
                countryCode: patch.countryCode,
                suggestedTitle: patch.name,
                suggestedNiche: patch.niche,
              },
            }
          : item
      )
    );
    showToast(`Oferta "${patch.name}" atualizada.`);
  };

  const handleChangeBuiltOfferStatus = (offerId: string, nextStatus: OfferLifecycleStatus) => {
    const nowIso = new Date().toISOString();
    setBuiltOffers((prev) =>
      prev.map((item) =>
        item.id === offerId
          ? {
              ...item,
              status: nextStatus,
              statusNotice:
                nextStatus === 'Avisos' && !item.statusNotice
                  ? 'Requer revisão manual antes de escalar.'
                  : item.statusNotice,
              updatedAt: nowIso,
            }
          : item
      )
    );
    showToast(`Estado alterado para "${nextStatus}".`);
  };

  const handleDuplicateBuiltOffer = (offer: OfferRecord): OfferRecord => {
    const nowIso = new Date().toISOString();
    const copyName = `${offer.name} (Cópia)`;
    const copy: OfferRecord = {
      ...offer,
      id: `built-offer-${Date.now()}`,
      name: copyName,
      status: 'Em produção',
      isDemoExample: false,
      createdAt: nowIso,
      updatedAt: nowIso,
      builderState: {
        ...offer.builderState,
        suggestedTitle: copyName,
      },
      // M7: a cópia tem o mesmo conteúdo e um histórico de versões novo
      workspace: offer.workspace ? duplicateWorkspace(offer.workspace, copyName, nowIso) : undefined,
    };
    setBuiltOffers((prev) => [copy, ...prev]);
    showToast(`Oferta duplicada: "${copy.name}".`);
    return copy;
  };

  // ---------------------------------------------------------------------------
  // M7 — Projeto de oferta (briefing, cartões, calculadora, versões)
  // ---------------------------------------------------------------------------
  const newProjectRecord = (ws: OfferWorkspace, origin: OfferRecord['origin'], countryCode: string): OfferRecord => {
    const market = INTERNATIONAL_MARKETS.find((m) => m.code === countryCode) || INTERNATIONAL_MARKETS[0];
    const nowIso = new Date().toISOString();
    return {
      id: `built-offer-${Date.now()}`,
      name: ws.name,
      niche: ws.briefing.niche.trim() || 'Por definir',
      targetAudience: ws.briefing.avatar.trim(),
      countryCode: market.code,
      countryName: market.name,
      countryFlag: market.flag,
      language: market.language,
      currencyCode: market.currencyCode,
      currencySymbol: market.currencySymbol,
      promise: '',
      mechanism: '',
      priceDisplay: '',
      priceNumeric: null,
      isPriceSuggestedByAi: false,
      status: 'Em produção',
      createdAt: nowIso,
      updatedAt: nowIso,
      origin,
      builderState: createDefaultOfferBuilderState(),
      ...recordFieldsFromWorkspace(ws),
    };
  };

  const openProject = (record: OfferRecord, isNew: boolean) => {
    if (isNew) setBuiltOffers((prev) => [record, ...prev]);
    setWorkspaceOfferId(record.id);
    setActiveSection('offers');
    window.scrollTo({ top: 0 });
  };

  const handleOpenOfferProject = (offer: OfferRecord) => {
    if (!offer.workspace) {
      const ws = workspaceFromOfferRecord(offer, new Date().toISOString());
      setBuiltOffers((prev) => prev.map((o) => (o.id === offer.id ? { ...o, workspace: ws } : o)));
    }
    openProject(offer, false);
  };

  const handleCreateProjectFromMined = (offer: WatchedOffer) => {
    const ws = workspaceFromMinedOffer(offer, new Date().toISOString());
    const record = newProjectRecord(ws, { type: 'mining', label: `Mineração · ${offer.title}`, sourceId: offer.id }, offer.countryCode);
    openProject(record, true);
    showToast('Projeto de oferta criado. O mercado veio da oferta minerada; o resto é seu.');
  };

  const handleCreateProjectFromIdea = (name: string, idea: string, countryCode: string) => {
    const market = INTERNATIONAL_MARKETS.find((m) => m.code === countryCode) || INTERNATIONAL_MARKETS[0];
    const ws = workspaceFromIdea(name, idea, new Date().toISOString(), { language: market.language, currency: market.currencyCode });
    const record = newProjectRecord(ws, { type: 'idea', label: 'Ideia escrita por si' }, market.code);
    openProject(record, true);
    showToast(`Projeto "${ws.name}" criado.`);
  };

  const handleSaveWorkspace = (offerId: string, ws: OfferWorkspace) => {
    setBuiltOffers((prev) => prev.map((o) => (o.id === offerId ? { ...o, ...recordFieldsFromWorkspace(ws) } : o)));
  };

  const handleDuplicateWorkspace = (offerId: string, ws: OfferWorkspace) => {
    const base = builtOffers.find((o) => o.id === offerId);
    if (!base) return;
    const copy = handleDuplicateBuiltOffer({ ...base, ...recordFieldsFromWorkspace(ws) });
    setWorkspaceOfferId(copy.id);
  };

  const workspaceOffer = builtOffers.find((o) => o.id === workspaceOfferId && o.workspace) as
    | (OfferRecord & { workspace: OfferWorkspace })
    | undefined;

  const handleCreateOfferFromIdeaConcept = (idea: IdeaConcept) => {
    handleBuildOfferFromIdeaConcept(idea);
  };

  const handleCreateProject = (project: ProductionProject) => {
    setProjects((prev) => [project, ...prev]);
    setSelectedProjectId(project.id);
    setActiveSection('sales-pages');
    showToast(`Projeto "${project.title}" criado na esteira.`);
  };

  const handleUpdateProject = (updated: ProductionProject) => {
    setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  };

  const handleOpenProjectSection = (
    project: ProductionProject,
    overrideSection?: NavSectionId
  ) => {
    setSelectedProjectId(project.id);
    setActiveSection(overrideSection || project.targetSection);
  };

  // ==================== SALES PAGES FACTORY HANDLERS ====================
  const handleCreatePageFromProduct = (
    productId: string,
    templateId: SalesPageTemplateId
  ) => {
    const product = productsHub.find((p) => p.id === productId);
    if (!product) return;
    const newPage = buildSalesPageFromProduct({
      product,
      templateId,
      deliverables,
      sourceMode: 'from-product',
    });
    setSalesPages((prev) => [newPage, ...prev]);
    setSelectedSalesPageId(newPage.id);
    setProductsHub((prev) =>
      prev.map((p) =>
        p.id === product.id
          ? {
              ...p,
              stageStatuses: { ...p.stageStatuses, 'sales-page': 'Em produção' },
            }
          : p
      )
    );
    showToast(`Página "${product.name}" montada automaticamente.`);
  };

  // M8 — Clonador de estrutura
  const handleCreatePageFromStructure = (page: SalesPageRecord) => {
    setSalesPages((prev) => [page, ...prev]);
    setSelectedSalesPageId(page.id);
    setClonerRequest(null);
    showToast(`Página "${page.pageTitle}" criada. Os blocos "Por escrever" estão assinalados.`);
  };

  const handleDuplicateSalesPage = (page: SalesPageRecord) => {
    const copy = duplicatePage(page, new Date().toISOString());
    setSalesPages((prev) => [copy, ...prev]);
    setSelectedSalesPageId(copy.id);
    showToast(`Página duplicada: "${copy.pageTitle}".`);
  };

  // O pedido de abrir o clonador só vale enquanto se está nas Páginas de vendas.
  useEffect(() => {
    if (activeSection !== 'sales-pages' && clonerRequest) setClonerRequest(null);
  }, [activeSection, clonerRequest]);

  useEffect(() => {
    if (activeSection !== 'creatives' && creativeRequest) setCreativeRequest(null);
  }, [activeSection, creativeRequest]);

  const openCreativeFactory = (offerId?: string) => {
    setCreativeRequest({ offerId, nonce: Date.now() });
    setActiveSection('creatives');
    window.scrollTo({ top: 0 });
  };

  const openCloner = (req: { url?: string; projectId?: string }) => {
    setSelectedSalesPageId(null);
    setClonerRequest({ ...req, nonce: Date.now() });
    setActiveSection('sales-pages');
    window.scrollTo({ top: 0 });
  };

  const handleCreateManualPage = (title: string) => {
    const newPage = buildBlankSalesPage({ title, templateId: 'template-blank' });
    setSalesPages((prev) => [newPage, ...prev]);
    setSelectedSalesPageId(newPage.id);
    showToast(`Página manual "${title}" criada.`);
  };

  const handleCreatePageFromTemplate = (
    title: string,
    templateId: SalesPageTemplateId
  ) => {
    const newPage = buildBlankSalesPage({ title, templateId });
    setSalesPages((prev) => [newPage, ...prev]);
    setSelectedSalesPageId(newPage.id);
    showToast(`Página "${title}" iniciada a partir do template.`);
  };

  const handleImportPageHtmlOrZip = (
    fileName: string,
    content: string,
    isZip: boolean
  ) => {
    const newPage = parseImportedHtmlPage({ fileName, content, isZip });
    setSalesPages((prev) => [newPage, ...prev]);
    setSelectedSalesPageId(newPage.id);
    showToast(`Ficheiro "${fileName}" importado para o editor.`);
  };

  const handleUpdateSalesPage = (updated: SalesPageRecord) => {
    setSalesPages((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  };

  const handleSyncPageWithProduct = (pageId: string) => {
    const page = salesPages.find((p) => p.id === pageId);
    if (!page || !page.productId) return;
    const product = productsHub.find((pr) => pr.id === page.productId);
    if (!product) return;
    const synced = syncPageWithProduct(page, product, deliverables, true);
    setSalesPages((prev) => prev.map((p) => (p.id === pageId ? synced : p)));
    showToast('Campos atualizados preservando edições manuais.');
  };

  const handleUpdateProductFromPage = (page: SalesPageRecord) => {
    if (!page.productId) return;
    setProductsHub((prev) =>
      prev.map((pr) =>
        pr.id === page.productId
          ? {
              ...pr,
              promoPrice: page.commercialConfig.promoPrice,
              normalPrice: page.commercialConfig.originalPrice,
              checkoutUrl: page.commercialConfig.checkoutUrl,
              guarantee: page.commercialConfig.guaranteeTitle,
              guaranteeConditions: page.commercialConfig.guaranteeConditions,
              bonuses: page.bonuses,
              orderBumps: page.orderBumps,
              faqs: page.faqs,
              stageStatuses: { ...pr.stageStatuses, 'sales-page': 'Pronto' },
              updatedAt: new Date().toISOString(),
            }
          : pr
      )
    );
  };

  const handleGenerateCreativesFromPage = (page: SalesPageRecord) => {
    const linkedProduct = page.productId
      ? productsHub.find((p) => p.id === page.productId)
      : undefined;
    const brief = buildCreativeBriefFromPage(page, linkedProduct);
    const newAssets = generateCreativesFromBrief(brief);

    setCreativeBriefs((prev) => [
      brief,
      ...prev.filter((b) => b.salesPageId !== page.id),
    ]);
    setCreatives((prev) => [...newAssets, ...prev]);

    if (page.productId) {
      setProductsHub((prev) =>
        prev.map((p) =>
          p.id === page.productId
            ? {
                ...p,
                stageStatuses: { ...p.stageStatuses, creatives: 'Em produção' },
              }
            : p
        )
      );
    }

    setActiveSection('creatives');
    showToast(
      `Dados e imagens de "${brief.productName}" enviados para o Estúdio de Criativos.`
    );
  };

  const handleAttachCoverToDeliverable = (
    deliverableId: string,
    imageUrl: string,
    fileName: string
  ) => {
    const target = deliverables.find((d) => d.id === deliverableId);
    setDeliverables((prev) =>
      prev.map((d) =>
        d.id === deliverableId ? { ...d, coverUrl: imageUrl } : d
      )
    );
    if (target) {
      const pid = target.productId || target.projectId;
      setProductsHub((prev) =>
        prev.map((pr) =>
          pr.id === pid
            ? {
                ...pr,
                coverImage: {
                  id: `del-cov-${Date.now()}`,
                  slot: 'cover',
                  label: `Capa · ${fileName}`,
                  imageUrl,
                  alt: target.name,
                  source: 'deliverable',
                },
                visualAssets: [
                  {
                    id: `del-va-${Date.now()}`,
                    slot: 'cover',
                    label: `Entregável · ${fileName}`,
                    imageUrl,
                    alt: target.name,
                    source: 'deliverable',
                  },
                  ...pr.visualAssets,
                ],
                versionNumber: pr.versionNumber + 1,
                updatedAt: new Date().toISOString(),
              }
            : pr
        )
      );
      showToast(`Capa "${fileName}" associada ao entregável e disponível para Páginas de Vendas.`);
    }
  };

  const handleSimulateSale = (projectId: string, withBump: boolean) => {
    const proj = projects.find((p) => p.id === projectId) || projects[0];
    const amount = proj.ticketEur + (withBump ? proj.orderBumpPriceEur : 0);
    const newTx: SaleTransaction = {
      id: `TX-${Math.floor(9483 + Math.random() * 500)}`,
      customer: 'Novo Cliente Exemplo',
      email: 'cliente.demo@exemplo.pt',
      offerTitle: proj.title,
      hasOrderBump: withBump,
      amountEur: amount,
      gateway: 'Stripe',
      status: 'Confirmada',
      timestamp: 'Agora mesmo',
      region: region.split('-')[0],
    };
    setTransactions((prev) => [newTx, ...prev]);
    setConfirmedSalesEur((prev) => prev + amount);
    showToast(`Venda teste registada para ${proj.title}.`);
  };

  const handleToggleIntegration = (id: string) => {
    setIntegrations((prev) =>
      prev.map((app) =>
        app.id === id
          ? {
              ...app,
              connected: !app.connected,
              lastSync: !app.connected ? 'Ligado agora' : 'Não ligado',
            }
          : app
      )
    );
  };

  const handleSelectNotification = (notif: AppNotification) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === notif.id ? { ...n, unread: false } : n))
    );
    setActiveSection(notif.targetSection);
  };

  return (
    <div className="min-h-screen flex bg-surface text-on-surface relative">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        integrations={integrations}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          onOpenSidebar={() => setSidebarOpen(true)}
          region={region}
          onChangeRegion={setRegion}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          offers={offers}
          projects={projects}
          notifications={notifications}
          onMarkAllRead={() =>
            setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })))
          }
          onSelectNotification={handleSelectNotification}
          onSelectOffer={setSelectedOffer}
          onNavigate={setActiveSection}
        />

        <main className="flex-1 w-full max-w-[1440px] mx-auto px-gutter-md lg:px-page-margin py-gutter-lg lg:py-gutter-xl">
          {activeSection === 'overview' && (
            <OverviewView
              region={region}
              offers={offers}
              projects={projects}
              seasonalOpportunities={SEASONAL_OPPORTUNITIES}
              confirmedSalesEur={confirmedSalesEur}
              onOpenNewMining={() => setQuickModalMode('mining')}
              onOpenUrlAnalyzer={() => setQuickModalMode('url')}
              onNavigate={setActiveSection}
              onSelectOffer={setSelectedOffer}
              onOpenProjectSection={(proj) => handleOpenProjectSection(proj)}
            />
          )}

          {activeSection === 'calendar' && (
            <CalendarView
              opportunities={SEASONAL_OPPORTUNITIES}
              selectedCountry={calendarCountry}
              onChangeCountry={setCalendarCountry}
              onCreateIdeaFromEvent={handleCreateIdeaFromSeasonalEvent}
              onBuildOfferFromEvent={handleBuildOfferFromCalendarEvent}
              onBackToOverview={() => setActiveSection('overview')}
            />
          )}

          {activeSection === 'mining' && (
            <MiningView
              offers={offers}
              formState={miningFormState}
              onChangeFormState={setMiningFormState}
              analysisHistory={miningHistory}
              onAddHistoryEntry={(entry) =>
                setMiningHistory((prev) => [entry, ...prev])
              }
              onAddDemoOffer={handleAddOffer}
              onUpdateOffer={handleUpdateOffer}
              onToggleWatch={handleToggleWatchOffer}
              onGenerateConception={handleCloneOfferToConception}
              onCreateProductFromOffer={handleCreateProductFromOffer}
              onCreateOfferProject={handleCreateProjectFromMined}
              onOpenCloner={(o) => openCloner({ url: o.url })}
              onBackToOverview={() => setActiveSection('overview')}
            />
          )}

          {activeSection === 'ideas' && (
            <IdeasView
              ideas={ideas}
              region={region}
              draft={ideaDraft}
              onChangeDraft={setIdeaDraft}
              onAddIdea={(idea) => {
                setIdeas((prev) => [idea, ...prev]);
                showToast(`Nova ideia "${idea.title}" gerada.`);
              }}
              onPromoteToConception={handlePromoteIdea}
              onOpenSeasonalGenerator={() => setIsSeasonalModalOpen(true)}
              onCreateOfferFromIdeaConcept={handleCreateOfferFromIdeaConcept}
            />
          )}

          {activeSection === 'conceptions' && (
            <ConceptionsView
              workspace={conceptionWorkspace}
              onChangeWorkspace={setConceptionWorkspace}
              ideas={ideas}
              builtOffers={builtOffers}
              watchedOffers={offers}
              region={region}
              onTransformToOffer={handleTransformConceptionToOffer}
              onPlanDeliverables={handlePlanConceptionDeliverables}
              onCreatePrototype={handleCreateConceptionPrototype}
            />
          )}

          {activeSection === 'offers' && workspaceOffer && (
            <OfferWorkspaceView
              key={workspaceOffer.id}
              offer={workspaceOffer}
              minedOffers={offers}
              onSave={handleSaveWorkspace}
              onBack={() => setWorkspaceOfferId(null)}
              onDuplicate={handleDuplicateWorkspace}
              onNavigate={setActiveSection}
              linkedPages={salesPages
                .filter((p) => p.linkedOfferId === workspaceOffer.id)
                .map((p) => ({ id: p.id, title: p.pageTitle, status: p.status }))}
              onOpenSalesPage={(id) => {
                setSelectedSalesPageId(id);
                setActiveSection('sales-pages');
              }}
              onCreateSalesPage={() => openCloner({ projectId: workspaceOffer.id })}
              linkedCreativesCount={creatives.filter((c) => c.linkedOfferId === workspaceOffer.id).length}
              onOpenCreatives={() => openCreativeFactory(workspaceOffer.id)}
            />
          )}

          {activeSection === 'offers' && !workspaceOffer && (
            <OffersView
              offers={builtOffers}
              activeFilter={offersFilterTab}
              onChangeFilter={setOffersFilterTab}
              searchQuery={offersSearchQuery}
              onChangeSearchQuery={setOffersSearchQuery}
              hasInProgressDraft={
                !editingBuiltOfferId &&
                (offerBuilderState.promptText.trim() !== '' ||
                  offerBuilderState.pageUrl.trim() !== '' ||
                  offerBuilderState.creatives.length > 0 ||
                  offerBuilderState.documents.length > 0 ||
                  offerBuilderState.variations.length > 0)
              }
              onOpenNewOffer={handleOpenNewOfferBuilder}
              onResumeDraft={handleResumeOfferDraft}
              onContinueOffer={handleContinueSavedOffer}
              onUpdateOfferMeta={handleUpdateBuiltOfferMeta}
              onChangeOfferStatus={handleChangeBuiltOfferStatus}
              onDuplicateOffer={handleDuplicateBuiltOffer}
              onOpenProject={handleOpenOfferProject}
              onCreateProjectFromIdea={handleCreateProjectFromIdea}
            />
          )}

          {activeSection === 'sales-pages' && (
            <SalesPagesView
              products={productsHub}
              pages={salesPages}
              selectedPageId={selectedSalesPageId}
              deliverables={deliverables}
              region={region}
              onSelectPageId={setSelectedSalesPageId}
              onCreatePageFromProduct={handleCreatePageFromProduct}
              onCreateManualPage={handleCreateManualPage}
              onCreatePageFromTemplate={handleCreatePageFromTemplate}
              onImportPageHtmlOrZip={handleImportPageHtmlOrZip}
              onUpdatePage={handleUpdateSalesPage}
              onSyncPageWithProduct={handleSyncPageWithProduct}
              onGenerateCreativesFromPage={handleGenerateCreativesFromPage}
              onNavigateModule={setActiveSection}
              onUpdateProductFromPage={handleUpdateProductFromPage}
              clonerProjects={builtOffers
                .filter((o) => o.workspace)
                .map((o) => ({ id: o.id, name: o.name, workspace: o.workspace! }))}
              clonerRequest={clonerRequest}
              onCreatePageFromStructure={handleCreatePageFromStructure}
              onDuplicatePage={handleDuplicateSalesPage}
            />
          )}

          {activeSection === 'creatives' && (
            <CreativesStudioView
              creatives={creatives}
              projects={projects}
              productsHub={productsHub}
              creativeBriefs={creativeBriefs}
              onAddCreative={(asset) => {
                setCreatives((prev) => [asset, ...prev]);
                showToast('Variação de criativo adicionada.');
              }}
              onNavigateToSalesPages={() => setActiveSection('sales-pages')}
              factoryOffers={builtOffers.filter((o): o is OfferRecord & { workspace: NonNullable<OfferRecord['workspace']> } => !!o.workspace)}
              factoryRequest={creativeRequest}
              accentFor={(offerId) => salesPages.find((p) => p.linkedOfferId === offerId)?.style.primaryAccent}
              onAddCreatives={(assets) => {
                setCreatives((prev) => [...assets, ...prev]);
                showToast(assets.length === 1 ? 'Criativo adicionado.' : `${assets.length} criativos guardados.`);
              }}
              onUpdateCreative={(asset) => setCreatives((prev) => prev.map((c) => (c.id === asset.id ? asset : c)))}
              onUpdateLibrary={(offerId, lib) =>
                setBuiltOffers((prev) => prev.map((o) => (o.id === offerId ? { ...o, creativeLibrary: lib, updatedAt: new Date().toISOString() } : o)))
              }
              onOpenOffers={() => setActiveSection('offers')}
            />
          )}

          {activeSection === 'deliverables' && (
            <DeliverablesView
              deliverables={deliverables}
              productsHub={productsHub}
              onToggleStatus={(id) =>
                setDeliverables((prev) =>
                  prev.map((d) =>
                    d.id === id
                      ? { ...d, status: d.status === 'Empacotado' ? 'Em revisão' : 'Empacotado' }
                      : d
                  )
                )
              }
              onAttachCoverToDeliverable={handleAttachCoverToDeliverable}
            />
          )}

          {activeSection === 'checkout' && (
            <CheckoutSalesView
              transactions={transactions}
              projects={projects}
              region={region}
              onSimulateSale={handleSimulateSale}
            />
          )}

          {activeSection === 'analytics' && (
            <AnalyticsView region={region} confirmedSalesEur={confirmedSalesEur} />
          )}

          {activeSection === 'integrations' && (
            <IntegrationsView
              integrations={integrations}
              onToggleIntegration={handleToggleIntegration}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      <OfferBuilderModal
        isOpen={isOfferBuilderOpen}
        editingOfferId={editingBuiltOfferId}
        editingOfferDefaults={
          editingBuiltOfferId
            ? (() => {
                const found = builtOffers.find((o) => o.id === editingBuiltOfferId);
                return found
                  ? {
                      name: found.name,
                      niche: found.niche,
                      targetAudience: found.targetAudience,
                      promise: found.promise,
                      mechanism: found.mechanism,
                      priceNumeric: found.priceNumeric,
                      status: found.status,
                    }
                  : undefined;
              })()
            : undefined
        }
        builderState={offerBuilderState}
        onChangeBuilderState={setOfferBuilderState}
        onClose={() => {
          setIsOfferBuilderOpen(false);
          setEditingBuiltOfferId(null);
        }}
        onSaveOffer={handleSaveBuiltOffer}
      />

      <SeasonalIdeaGeneratorModal
        isOpen={isSeasonalModalOpen}
        formState={seasonalFormState}
        onChangeFormState={setSeasonalFormState}
        generatedIdeas={generatedSeasonalIdeas}
        onChangeGeneratedIdeas={setGeneratedSeasonalIdeas}
        onClose={() => setIsSeasonalModalOpen(false)}
        onSaveIdeaToPortfolio={handleSaveSeasonalIdeaToPortfolio}
        onSendToConception={handleSendSeasonalIdeaToConception}
        onCreateOfferFromIdea={handleBuildOfferFromSeasonalIdea}
      />

      <OfferDetailModal
        offer={selectedOffer}
        onClose={() => setSelectedOffer(null)}
        onToggleWatch={handleToggleWatchOffer}
        onCloneToConception={handleCloneOfferToConception}
      />

      <QuickActionModal
        mode={quickModalMode}
        region={region}
        onClose={() => setQuickModalMode(null)}
        onAddOffer={handleAddOffer}
      />

      {/* Non-intrusive Feedback Toast */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 bg-surface-container-high border border-outline text-on-surface px-4 py-2.5 rounded-md shadow-xl flex items-center gap-2 font-body text-body-md"
        >
          <span className="w-2 h-2 rounded-full bg-positive shrink-0" aria-hidden="true" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
