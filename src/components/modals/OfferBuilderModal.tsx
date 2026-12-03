import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CURRENCY_OPTIONS, INTERNATIONAL_MARKETS } from '../../data/marketsData';
import {
  MarketCountry,
  OfferBuilderState,
  OfferLifecycleStatus,
  OfferSourceKind,
  OfferVariation,
  UploadedCreativeFile,
  UploadedDocumentFile,
} from '../../types/radar';
import {
  analyzeOfferSourcesAndBuildQuestions,
  detectActiveSources,
  formatFileSize,
  generateDistinctOfferVariations,
} from '../../utils/offerBuilderEngine';

const FEATURED_MARKET_CODES = ['PT', 'BR', 'ES', 'FR', 'DE', 'IT', 'GB', 'US'];

const SOURCE_CARDS: {
  id: OfferSourceKind;
  label: string;
  icon: string;
  hint: string;
}[] = [
  {
    id: 'prompt',
    label: 'Prompt',
    icon: 'edit_note',
    hint: 'Descreva livremente a ideia ou oferta completa',
  },
  {
    id: 'link',
    label: 'Link de Página',
    icon: 'link',
    hint: 'URL de página de vendas de referência',
  },
  {
    id: 'creatives',
    label: 'Criativos',
    icon: 'image',
    hint: 'Carregar imagens de anúncios com miniatura',
  },
  {
    id: 'documents',
    label: 'PDFs ou Docs',
    icon: 'description',
    hint: 'Carregar PDF, DOC ou TXT de apoio',
  },
];

const STATUS_SAVE_OPTIONS: OfferLifecycleStatus[] = [
  'Em produção',
  'Aprovadas',
  'Em teste',
  'Escalando',
  'Pausadas',
  'Avisos',
];

interface OfferBuilderModalProps {
  isOpen: boolean;
  editingOfferId: string | null;
  editingOfferDefaults?: {
    name: string;
    niche: string;
    targetAudience: string;
    promise: string;
    mechanism: string;
    priceNumeric: number | null;
    status: OfferLifecycleStatus;
  };
  builderState: OfferBuilderState;
  onChangeBuilderState: (next: OfferBuilderState) => void;
  onClose: () => void;
  onSaveOffer: (payload: {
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
  }) => void;
}

export const OfferBuilderModal: React.FC<OfferBuilderModalProps> = ({
  isOpen,
  editingOfferId,
  editingOfferDefaults,
  builderState,
  onChangeBuilderState,
  onClose,
  onSaveOffer,
}) => {
  const [countrySearch, setCountrySearch] = useState('');
  const [showCountryPicker, setShowCountryPicker] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [targetStatus, setTargetStatus] = useState<OfferLifecycleStatus>(
    editingOfferDefaults?.status || 'Em produção'
  );

  // Editable final proposal fields shown on step 2 (review)
  const [reviewName, setReviewName] = useState('');
  const [reviewNiche, setReviewNiche] = useState('');
  const [reviewAudience, setReviewAudience] = useState('');
  const [reviewPromise, setReviewPromise] = useState('');
  const [reviewMechanism, setReviewMechanism] = useState('');
  const [reviewPriceNumeric, setReviewPriceNumeric] = useState<string>('');

  const creativeInputRef = useRef<HTMLInputElement | null>(null);
  const documentInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    setShowCountryPicker(false);
    setTargetStatus(editingOfferDefaults?.status || 'Em produção');
    const chosenVar =
      builderState.variations.find((v) => v.id === builderState.selectedVariationId) ||
      builderState.variations[0];
    setReviewName(
      editingOfferDefaults?.name ||
        builderState.suggestedTitle ||
        chosenVar?.approachTitle ||
        ''
    );
    setReviewNiche(editingOfferDefaults?.niche || builderState.suggestedNiche || '');
    setReviewAudience(
      editingOfferDefaults?.targetAudience || chosenVar?.targetAudience || ''
    );
    setReviewPromise(
      editingOfferDefaults?.promise || chosenVar?.promise || builderState.promptText || ''
    );
    setReviewMechanism(editingOfferDefaults?.mechanism || chosenVar?.mechanism || '');
    setReviewPriceNumeric(
      editingOfferDefaults?.priceNumeric != null
        ? String(editingOfferDefaults.priceNumeric)
        : builderState.priceInput || (chosenVar ? String(chosenVar.priceNumeric) : '')
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, editingOfferId]);

  const selectedMarket: MarketCountry = useMemo(() => {
    if (builderState.countryCode === 'CUSTOM' && builderState.customCountryName?.trim()) {
      return {
        code: 'CUSTOM',
        name: builderState.customCountryName.trim(),
        flag: '🌍',
        language: builderState.language || 'Português',
        currencyCode: builderState.currencyCode || 'EUR',
        currencySymbol: builderState.currencySymbol || '€',
        defaultMinPrice: 15,
        defaultMaxPrice: 35,
        commercialDates: [],
      };
    }
    return (
      INTERNATIONAL_MARKETS.find((m) => m.code === builderState.countryCode) ||
      INTERNATIONAL_MARKETS[0]
    );
  }, [
    builderState.countryCode,
    builderState.customCountryName,
    builderState.language,
    builderState.currencyCode,
    builderState.currencySymbol,
  ]);

  const featuredMarkets = useMemo(
    () => INTERNATIONAL_MARKETS.filter((m) => FEATURED_MARKET_CODES.includes(m.code)),
    []
  );

  const filteredMarkets = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    if (!q) return INTERNATIONAL_MARKETS;
    return INTERNATIONAL_MARKETS.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.code.toLowerCase().includes(q) ||
        m.language.toLowerCase().includes(q) ||
        m.currencyCode.toLowerCase().includes(q)
    );
  }, [countrySearch]);

  if (!isOpen) return null;

  const activeSources = detectActiveSources(builderState);

  const syncReviewFieldsFromVariation = (
    variation: OfferVariation | undefined,
    fallbackTitle: string,
    fallbackNiche: string
  ) => {
    if (variation) {
      setReviewName(fallbackTitle || variation.approachTitle);
      setReviewNiche(fallbackNiche);
      setReviewAudience(variation.targetAudience);
      setReviewPromise(variation.promise);
      setReviewMechanism(variation.mechanism);
      setReviewPriceNumeric(
        builderState.priceInput.trim() ? builderState.priceInput.trim() : String(variation.priceNumeric)
      );
    } else {
      setReviewName(fallbackTitle || 'Nova Oferta Estruturada');
      setReviewNiche(fallbackNiche || 'Produtos Digitais');
      setReviewAudience(`Público em ${selectedMarket.name}`);
      setReviewPromise(builderState.promptText.trim() || 'Proposta em definição');
      setReviewMechanism('Mecanismo modular em definição');
      setReviewPriceNumeric(builderState.priceInput.trim());
    }
  };

  const handleSelectMarket = (market: MarketCountry) => {
    onChangeBuilderState({
      ...builderState,
      countryCode: market.code,
      customCountryName: undefined,
      language: market.language,
      currencyCode: market.currencyCode,
      currencySymbol: market.currencySymbol,
    });
    setShowCountryPicker(false);
    setCountrySearch('');
  };

  const handleSelectCustomCountry = (rawName: string) => {
    const clean = rawName.trim();
    if (!clean) return;
    onChangeBuilderState({
      ...builderState,
      countryCode: 'CUSTOM',
      customCountryName: clean,
    });
    setShowCountryPicker(false);
    setCountrySearch('');
  };

  const handleCurrencyChange = (currencyCode: string) => {
    const found = CURRENCY_OPTIONS.find((c) => c.code === currencyCode);
    onChangeBuilderState({
      ...builderState,
      currencyCode,
      currencySymbol: found ? found.symbol : currencyCode,
    });
  };

  const handleUploadCreatives = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const loaded: UploadedCreativeFile[] = [];

    for (const file of Array.from(files)) {
      if (!file.type.startsWith('image/')) continue;
      const previewUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
        reader.onerror = () => resolve('');
        reader.readAsDataURL(file);
      });
      loaded.push({
        id: `cr-file-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: file.name,
        sizeBytes: file.size,
        mimeType: file.type,
        previewUrl,
      });
    }

    if (loaded.length > 0) {
      const nextEnabled = Array.from(new Set([...builderState.enabledSources, 'creatives'])) as OfferSourceKind[];
      onChangeBuilderState({
        ...builderState,
        enabledSources: nextEnabled,
        creatives: [...builderState.creatives, ...loaded],
      });
    }
  };

  const handleUploadDocuments = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const loaded: UploadedDocumentFile[] = Array.from(files).map((file) => {
      const ext = file.name.split('.').pop()?.toUpperCase() || 'DOC';
      return {
        id: `doc-file-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: file.name,
        fileTypeLabel: ext,
        sizeBytes: file.size,
      };
    });

    if (loaded.length > 0) {
      const nextEnabled = Array.from(new Set([...builderState.enabledSources, 'documents'])) as OfferSourceKind[];
      onChangeBuilderState({
        ...builderState,
        enabledSources: nextEnabled,
        documents: [...builderState.documents, ...loaded],
      });
    }
  };

  const handleToggleSourceTab = (sourceId: OfferSourceKind) => {
    const nextEnabled = builderState.enabledSources.includes(sourceId)
      ? builderState.enabledSources
      : ([...builderState.enabledSources, sourceId] as OfferSourceKind[]);
    onChangeBuilderState({
      ...builderState,
      activeSourceTab: sourceId,
      enabledSources: nextEnabled,
    });
  };

  const handleBuildProposalStep = () => {
    setErrorMsg(null);

    if (activeSources.length === 0 && !builderState.suggestedTitle.trim()) {
      setErrorMsg(
        'Adicione pelo menos uma fonte (Prompt, Link de Página, Criativos ou PDFs/Docs) antes de continuar.'
      );
      return;
    }

    if (builderState.pageUrl.trim()) {
      try {
        new URL(builderState.pageUrl.trim());
      } catch {
        setErrorMsg('Insira um URL válido começando por http:// ou https:// no campo Link de Página.');
        onChangeBuilderState({ ...builderState, activeSourceTab: 'link' });
        return;
      }
    }

    if (builderState.priceInput.trim()) {
      const p = Number(builderState.priceInput.replace(',', '.'));
      if (!Number.isFinite(p) || p <= 0) {
        setErrorMsg('O valor da oferta deve ser um número positivo ou ficar em branco para sugestão.');
        return;
      }
    }

    const analysis = analyzeOfferSourcesAndBuildQuestions(builderState, selectedMarket);
    const variations = generateDistinctOfferVariations(
      builderState,
      selectedMarket,
      analysis.smartQuestions
    );
    const chosen = variations[0];

    const nextState: OfferBuilderState = {
      ...builderState,
      step: 'review',
      understoodSummary: analysis.understoodSummary,
      sourceModeNotices: analysis.sourceModeNotices,
      smartQuestions: analysis.smartQuestions,
      variations,
      selectedVariationId: chosen ? chosen.id : null,
      suggestedNiche: analysis.inferredNiche,
      suggestedTitle: analysis.inferredTitle,
    };

    onChangeBuilderState(nextState);
    syncReviewFieldsFromVariation(chosen, analysis.inferredTitle, analysis.inferredNiche);
  };

  const handleRegenerateWithAnswers = () => {
    const updatedVariations = generateDistinctOfferVariations(
      builderState,
      selectedMarket,
      builderState.smartQuestions
    );
    const chosen = updatedVariations[0];
    onChangeBuilderState({
      ...builderState,
      variations: updatedVariations,
      selectedVariationId: chosen ? chosen.id : null,
    });
    syncReviewFieldsFromVariation(
      chosen,
      reviewName || builderState.suggestedTitle,
      reviewNiche || builderState.suggestedNiche
    );
  };

  const handleSelectVariation = (variation: OfferVariation) => {
    onChangeBuilderState({
      ...builderState,
      selectedVariationId: variation.id,
    });
    syncReviewFieldsFromVariation(
      variation,
      reviewName || builderState.suggestedTitle,
      reviewNiche || builderState.suggestedNiche
    );
  };

  const handleCommitSaveOffer = () => {
    const chosenVar =
      builderState.variations.find((v) => v.id === builderState.selectedVariationId) ||
      builderState.variations[0];

    const rawPriceInput = reviewPriceNumeric.trim() || builderState.priceInput.trim();
    const parsedPrice = Number(rawPriceInput.replace(',', '.'));
    const hasNumeric = rawPriceInput !== '' && Number.isFinite(parsedPrice) && parsedPrice > 0;
    const isAiSuggested = !builderState.priceInput.trim();

    const finalNumeric = hasNumeric
      ? parsedPrice
      : chosenVar
      ? chosenVar.priceNumeric
      : Math.round((selectedMarket.defaultMinPrice + selectedMarket.defaultMaxPrice) / 2);

    const finalPriceDisplay = `${builderState.currencySymbol} ${finalNumeric}${
      isAiSuggested ? ' (sugerido)' : ''
    }`;

    onSaveOffer({
      name: (reviewName || builderState.suggestedTitle || 'Nova Oferta').trim(),
      niche: (reviewNiche || builderState.suggestedNiche || 'Produtos Digitais').trim(),
      targetAudience: (
        reviewAudience ||
        chosenVar?.targetAudience ||
        `Público em ${selectedMarket.name}`
      ).trim(),
      promise: (
        reviewPromise ||
        chosenVar?.promise ||
        builderState.promptText.trim() ||
        'Promessa em definição'
      ).trim(),
      mechanism: (
        reviewMechanism ||
        chosenVar?.mechanism ||
        'Mecanismo único em definição'
      ).trim(),
      priceDisplay: finalPriceDisplay,
      priceNumeric: finalNumeric,
      isPriceSuggestedByAi: isAiSuggested,
      status: targetStatus,
      builderState,
    });
  };

  const handleFooterContinue = () => {
    if (builderState.step === 'input') {
      handleBuildProposalStep();
    } else {
      handleCommitSaveOffer();
    }
  };

  const selectedVariation =
    builderState.variations.find((v) => v.id === builderState.selectedVariationId) ||
    builderState.variations[0];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-surface/85 p-2 sm:p-gutter-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="offer-builder-modal-title"
    >
      <div className="w-full max-w-6xl bg-surface-container border border-outline-variant rounded-md shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
        {/* Sticky Modal Header */}
        <header className="px-gutter-md sm:px-gutter-lg py-gutter-md border-b border-outline-variant bg-surface-container-low flex flex-wrap items-center justify-between gap-gutter-sm shrink-0">
          <div className="flex flex-col gap-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
                inventory_2
              </span>
              <h2
                id="offer-builder-modal-title"
                className="font-headline text-headline-md text-on-surface"
              >
                Construir oferta
              </h2>
              {builderState.origin.type !== 'manual' && (
                <span className="font-mono text-mono-sm px-2 py-0.5 rounded-sm bg-surface-container border border-primary/50 text-primary">
                  Origem: {builderState.origin.label}
                </span>
              )}
              {editingOfferId && (
                <span className="font-mono text-mono-sm px-2 py-0.5 rounded-sm bg-surface-container-high text-on-surface-variant">
                  A continuar oferta guardada
                </span>
              )}
            </div>
            <p className="font-body text-body-md text-on-surface-variant">
              Escolha a fonte e descreva a oferta com o que você já souber.
            </p>
          </div>

          <div className="flex items-center gap-gutter-sm">
            <div className="inline-flex items-center bg-surface-container border border-outline-variant rounded p-0.5">
              <button
                type="button"
                onClick={() => onChangeBuilderState({ ...builderState, step: 'input' })}
                className={`px-3 py-1.5 rounded-sm font-label text-label-sm whitespace-nowrap transition-colors ${
                  builderState.step === 'input'
                    ? 'bg-surface-container-high text-on-surface'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                1. Fontes &amp; Mercado
              </button>
              <button
                type="button"
                onClick={() => {
                  if (builderState.variations.length === 0) {
                    handleBuildProposalStep();
                  } else {
                    onChangeBuilderState({ ...builderState, step: 'review' });
                  }
                }}
                className={`px-3 py-1.5 rounded-sm font-label text-label-sm whitespace-nowrap transition-colors ${
                  builderState.step === 'review'
                    ? 'bg-surface-container-high text-on-surface'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                2. Proposta &amp; Variações ({builderState.variations.length || builderState.variationCount})
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar modal Construir oferta"
              className="w-9 h-9 rounded flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors"
            >
              <span className="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>
        </header>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-lg">
          {errorMsg && (
            <div
              role="alert"
              className="rounded bg-error-container border border-error/50 p-gutter-md flex items-center justify-between gap-gutter-sm text-on-error-container"
            >
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[20px] text-error">error</span>
                <span className="font-body text-body-md">{errorMsg}</span>
              </div>
              <button
                type="button"
                onClick={() => setErrorMsg(null)}
                className="font-label text-label-sm px-2.5 py-1 rounded bg-surface-container text-on-surface"
              >
                Fechar
              </button>
            </div>
          )}

          {builderState.step === 'input' ? (
            <div className="flex flex-col gap-gutter-lg">
              {/* SECTION 1: Como você quer construir essa oferta? */}
              <section className="bg-surface-container-low border border-outline-variant rounded-md p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-headline text-title-md text-on-surface">
                      Como você quer construir essa oferta?
                    </h3>
                    <p className="font-body text-body-md text-on-surface-variant">
                      Alterne entre as opções abaixo e combine texto escrito, URL, criativos ou documentos na mesma oferta.
                    </p>
                  </div>
                  {activeSources.length > 0 && (
                    <span className="font-mono text-mono-sm px-2.5 py-1 rounded-sm bg-positive-container text-positive">
                      {activeSources.length}{' '}
                      {activeSources.length === 1 ? 'fonte preenchida' : 'fontes combinadas'}
                    </span>
                  )}
                </div>

                {/* 4 Selectable Source Option Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                  {SOURCE_CARDS.map((card) => {
                    const isActiveTab = builderState.activeSourceTab === card.id;
                    const hasContent = activeSources.includes(card.id);
                    return (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() => handleToggleSourceTab(card.id)}
                        className={`text-left p-3 rounded border transition-colors flex flex-col gap-1.5 ${
                          isActiveTab
                            ? 'bg-surface-container-high border-primary'
                            : 'bg-surface-container border-outline-variant hover:border-outline'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`material-symbols-outlined text-[18px] ${
                                isActiveTab ? 'text-primary' : 'text-on-surface-variant'
                              }`}
                              aria-hidden="true"
                            >
                              {card.icon}
                            </span>
                            <span className="font-label text-label-lg text-on-surface">
                              {card.label}
                            </span>
                          </div>
                          {hasContent && (
                            <span className="w-2 h-2 rounded-full bg-positive shrink-0" title="Com conteúdo" />
                          )}
                        </div>
                        <span className="font-body text-[12px] text-on-surface-variant">
                          {card.hint}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Source Panel: Prompt */}
                {builderState.activeSourceTab === 'prompt' && (
                  <div className="flex flex-col gap-2 pt-2 border-t border-outline-variant">
                    <label className="flex flex-col gap-1.5">
                      <span className="font-label text-label-lg text-on-surface">
                        Descrição livre da oferta ou ideia inicial
                      </span>
                      <textarea
                        rows={5}
                        value={builderState.promptText}
                        onChange={(e) =>
                          onChangeBuilderState({ ...builderState, promptText: e.target.value })
                        }
                        placeholder="Ex.: Quero criar uma oferta para trabalhadores independentes em Portugal que perdem horas a organizar recibos verdes. Entregável em planilha + guia prático de 15 minutos..."
                        className="rounded bg-surface-container border border-outline-variant px-3 py-2.5 text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:outline-none"
                      />
                    </label>
                  </div>
                )}

                {/* Source Panel: Link de Página */}
                {builderState.activeSourceTab === 'link' && (
                  <div className="flex flex-col gap-gutter-sm pt-2 border-t border-outline-variant">
                    <label className="flex flex-col gap-1.5">
                      <span className="font-label text-label-lg text-on-surface">
                        URL da página de vendas de referência
                      </span>
                      <input
                        type="url"
                        value={builderState.pageUrl}
                        onChange={(e) =>
                          onChangeBuilderState({ ...builderState, pageUrl: e.target.value })
                        }
                        placeholder="https://exemplo.com/pagina-de-vendas"
                        className="rounded bg-surface-container border border-outline-variant px-3 py-2.5 font-mono text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:outline-none"
                      />
                    </label>
                    <label className="flex flex-col gap-1.5">
                      <span className="font-label text-label-sm text-on-surface-variant">
                        Observações manuais sobre a página (opcional)
                      </span>
                      <textarea
                        rows={3}
                        value={builderState.pageNotes}
                        onChange={(e) =>
                          onChangeBuilderState({ ...builderState, pageNotes: e.target.value })
                        }
                        placeholder="Ex.: Promessa forte no topo, funil com order bump de planilhas, mas parece muito técnico..."
                        className="rounded bg-surface-container border border-outline-variant px-3 py-2 text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:outline-none"
                      />
                    </label>
                    <div className="rounded bg-surface-container border border-outline-variant px-3 py-2 flex items-start gap-2 text-on-surface-variant">
                      <span className="material-symbols-outlined text-[16px] text-primary mt-0.5 shrink-0">
                        info
                      </span>
                      <span className="font-body text-[12px]">
                        Estrutura preparada para análise automática futura. Enquanto a integração externa não estiver configurada, o sistema regista o URL sem simular leitura automática da página.
                      </span>
                    </div>
                  </div>
                )}

                {/* Source Panel: Criativos */}
                {builderState.activeSourceTab === 'creatives' && (
                  <div className="flex flex-col gap-gutter-sm pt-2 border-t border-outline-variant">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-label text-label-lg text-on-surface">
                          Imagens de criativos / anúncios
                        </span>
                        <p className="font-body text-[12px] text-on-surface-variant">
                          Carregue imagens PNG, JPG ou WEBP para preparar análise de posicionamento, promessa e oferta.
                        </p>
                      </div>
                      <input
                        ref={creativeInputRef}
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={(e) => {
                          void handleUploadCreatives(e.target.files);
                          e.target.value = '';
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => creativeInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-surface-container border border-outline-variant hover:border-outline font-label text-label-sm text-on-surface"
                      >
                        <span className="material-symbols-outlined text-[18px] text-primary">
                          upload
                        </span>
                        <span>Carregar imagens</span>
                      </button>
                    </div>

                    {builderState.creatives.length > 0 ? (
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                        {builderState.creatives.map((cr) => (
                          <div
                            key={cr.id}
                            className="bg-surface-container border border-outline-variant rounded p-2 flex flex-col gap-1.5"
                          >
                            {cr.previewUrl ? (
                              <img
                                src={cr.previewUrl}
                                alt={cr.name}
                                className="w-full h-24 object-cover rounded border border-outline-variant"
                              />
                            ) : (
                              <div className="w-full h-24 rounded bg-surface-container-high flex items-center justify-center">
                                <span className="material-symbols-outlined text-on-surface-variant">
                                  image
                                </span>
                              </div>
                            )}
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-mono text-[11px] text-on-surface truncate">
                                {cr.name}
                              </span>
                              <button
                                type="button"
                                aria-label={`Remover ${cr.name}`}
                                onClick={() =>
                                  onChangeBuilderState({
                                    ...builderState,
                                    creatives: builderState.creatives.filter((c) => c.id !== cr.id),
                                  })
                                }
                                className="text-on-surface-variant hover:text-error shrink-0"
                              >
                                <span className="material-symbols-outlined text-[16px]">close</span>
                              </button>
                            </div>
                            <span className="font-mono text-[10px] text-on-surface-variant">
                              {formatFileSize(cr.sizeBytes)}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => creativeInputRef.current?.click()}
                        className="rounded border border-dashed border-outline bg-surface-container p-gutter-md text-center flex flex-col items-center gap-1 hover:border-primary transition-colors"
                      >
                        <span className="material-symbols-outlined text-[24px] text-on-surface-variant">
                          add_photo_alternate
                        </span>
                        <span className="font-body text-body-md text-on-surface">
                          Clique para selecionar imagens de anúncios
                        </span>
                        <span className="font-body text-[12px] text-on-surface-variant">
                          Mostra miniaturas instantâneas e prepara o contexto visual da oferta
                        </span>
                      </button>
                    )}
                  </div>
                )}

                {/* Source Panel: PDFs ou Docs */}
                {builderState.activeSourceTab === 'documents' && (
                  <div className="flex flex-col gap-gutter-sm pt-2 border-t border-outline-variant">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-label text-label-lg text-on-surface">
                          Documentos de apoio (PDFs ou Docs)
                        </span>
                        <p className="font-body text-[12px] text-on-surface-variant">
                          Prepara a extração futura de conteúdo (VSL, guião, ebook ou notas de pesquisa).
                        </p>
                      </div>
                      <input
                        ref={documentInputRef}
                        type="file"
                        accept=".pdf,.doc,.docx,.txt,.md"
                        multiple
                        className="hidden"
                        onChange={(e) => {
                          handleUploadDocuments(e.target.files);
                          e.target.value = '';
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => documentInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-surface-container border border-outline-variant hover:border-outline font-label text-label-sm text-on-surface"
                      >
                        <span className="material-symbols-outlined text-[18px] text-primary">
                          upload_file
                        </span>
                        <span>Carregar PDFs ou Docs</span>
                      </button>
                    </div>

                    {builderState.documents.length > 0 ? (
                      <ul className="flex flex-col gap-1.5">
                        {builderState.documents.map((doc) => (
                          <li
                            key={doc.id}
                            className="bg-surface-container border border-outline-variant rounded px-3 py-2 flex items-center justify-between gap-2"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="material-symbols-outlined text-[18px] text-primary shrink-0">
                                description
                              </span>
                              <div className="min-w-0">
                                <p className="font-body text-body-md text-on-surface truncate">
                                  {doc.name}
                                </p>
                                <p className="font-mono text-[11px] text-on-surface-variant">
                                  Tipo: {doc.fileTypeLabel} · Tamanho: {formatFileSize(doc.sizeBytes)}
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              aria-label={`Remover ${doc.name}`}
                              onClick={() =>
                                onChangeBuilderState({
                                  ...builderState,
                                  documents: builderState.documents.filter((d) => d.id !== doc.id),
                                })
                              }
                              className="text-on-surface-variant hover:text-error shrink-0"
                            >
                              <span className="material-symbols-outlined text-[18px]">delete</span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <button
                        type="button"
                        onClick={() => documentInputRef.current?.click()}
                        className="rounded border border-dashed border-outline bg-surface-container p-gutter-md text-center flex flex-col items-center gap-1 hover:border-primary transition-colors"
                      >
                        <span className="material-symbols-outlined text-[24px] text-on-surface-variant">
                          upload_file
                        </span>
                        <span className="font-body text-body-md text-on-surface">
                          Clique para anexar PDF, DOCX, TXT ou Markdown
                        </span>
                        <span className="font-body text-[12px] text-on-surface-variant">
                          Nome, tipo e tamanho ficam visíveis imediatamente (sem extração automática simulada)
                        </span>
                      </button>
                    )}
                  </div>
                )}
              </section>

              {/* SECTION 2: Pra quem você vai vender? (Mercado e País) */}
              <section className="bg-surface-container-low border border-outline-variant rounded-md p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-headline text-title-md text-on-surface">
                      Pra quem você vai vender?
                    </h3>
                    <p className="font-body text-body-md text-on-surface-variant">
                      O país selecionado sugere o idioma e a moeda, com ajuste manual livre.
                    </p>
                  </div>

                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setShowCountryPicker((p) => !p)}
                      className="inline-flex items-center gap-2 px-3 py-2 rounded bg-surface-container border border-outline-variant hover:border-outline font-label text-label-lg text-on-surface"
                    >
                      <span>{selectedMarket.flag}</span>
                      <span>{selectedMarket.name}</span>
                      <span className="material-symbols-outlined text-[18px]">
                        {showCountryPicker ? 'expand_less' : 'search'}
                      </span>
                    </button>

                    {showCountryPicker && (
                      <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-md bg-surface-container border border-outline shadow-2xl z-30 p-2 flex flex-col gap-2">
                        <input
                          type="search"
                          autoFocus
                          value={countrySearch}
                          onChange={(e) => setCountrySearch(e.target.value)}
                          placeholder="Pesquisar país, idioma ou moeda..."
                          className="w-full rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:outline-none"
                        />
                        <div className="max-h-60 overflow-y-auto divide-y divide-outline-variant/50">
                          {filteredMarkets.map((m) => (
                            <button
                              key={m.code}
                              type="button"
                              onClick={() => handleSelectMarket(m)}
                              className={`w-full text-left px-3 py-2 rounded flex items-center justify-between gap-2 hover:bg-surface-container-high transition-colors ${
                                m.code === builderState.countryCode ? 'bg-surface-container-high' : ''
                              }`}
                            >
                              <span className="font-body text-body-md text-on-surface">
                                {m.flag} {m.name}
                              </span>
                              <span className="font-mono text-mono-sm text-on-surface-variant">
                                {m.language} · {m.currencyCode}
                              </span>
                            </button>
                          ))}
                          {countrySearch.trim() && (
                            <button
                              type="button"
                              onClick={() => handleSelectCustomCountry(countrySearch)}
                              className="w-full text-left px-3 py-2.5 rounded flex items-center justify-between gap-2 hover:bg-surface-container-high transition-colors text-primary"
                            >
                              <span className="font-label text-label-sm">
                                🌍 Usar país personalizado: &ldquo;{countrySearch.trim()}&rdquo;
                              </span>
                              <span className="font-mono text-mono-sm text-on-surface-variant">
                                Manual
                              </span>
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {featuredMarkets.map((m) => {
                    const isSelected = m.code === builderState.countryCode;
                    return (
                      <button
                        key={m.code}
                        type="button"
                        onClick={() => handleSelectMarket(m)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-sm border font-label text-label-sm transition-colors ${
                          isSelected
                            ? 'bg-primary border-primary text-on-primary'
                            : 'bg-surface-container border-outline-variant text-on-surface hover:border-outline'
                        }`}
                      >
                        <span>{m.flag}</span>
                        <span>{m.name}</span>
                        <span className="opacity-75 font-mono text-[10px]">{m.currencySymbol}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md pt-2 border-t border-outline-variant">
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-lg text-on-surface">
                      Idioma da oferta (ajustável)
                    </span>
                    <input
                      type="text"
                      value={builderState.language}
                      onChange={(e) =>
                        onChangeBuilderState({ ...builderState, language: e.target.value })
                      }
                      className="rounded bg-surface-container border border-outline-variant px-3 py-2.5 text-body-md text-on-surface focus:border-primary focus:outline-none"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-lg text-on-surface">
                      Moeda (ajustável)
                    </span>
                    <div className="flex gap-2">
                      <select
                        value={
                          CURRENCY_OPTIONS.some((c) => c.code === builderState.currencyCode)
                            ? builderState.currencyCode
                            : 'CUSTOM'
                        }
                        onChange={(e) => {
                          if (e.target.value !== 'CUSTOM') handleCurrencyChange(e.target.value);
                        }}
                        className="flex-1 rounded bg-surface-container border border-outline-variant px-3 py-2.5 text-body-md text-on-surface focus:border-primary focus:outline-none"
                      >
                        {CURRENCY_OPTIONS.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.label}
                          </option>
                        ))}
                        {!CURRENCY_OPTIONS.some((c) => c.code === builderState.currencyCode) && (
                          <option value="CUSTOM">
                            {builderState.currencyCode} ({builderState.currencySymbol})
                          </option>
                        )}
                      </select>
                      <input
                        type="text"
                        aria-label="Símbolo da moeda"
                        value={builderState.currencySymbol}
                        onChange={(e) =>
                          onChangeBuilderState({ ...builderState, currencySymbol: e.target.value })
                        }
                        className="w-20 rounded bg-surface-container border border-outline-variant px-2.5 py-2.5 font-mono text-body-md text-on-surface text-center focus:border-primary focus:outline-none"
                      />
                    </div>
                  </label>
                </div>
              </section>

              {/* SECTION 3: Informações complementares */}
              <section className="bg-surface-container-low border border-outline-variant rounded-md p-gutter-md sm:p-gutter-lg grid grid-cols-1 md:grid-cols-12 gap-gutter-md">
                <label className="md:col-span-4 flex flex-col gap-1.5">
                  <span className="font-label text-label-lg text-on-surface">
                    Qual valor dessa oferta? (Opcional)
                  </span>
                  <div className="flex items-center rounded bg-surface-container border border-outline-variant focus-within:border-primary overflow-hidden">
                    <span className="px-3 py-2.5 font-mono text-mono-md text-on-surface-variant border-r border-outline-variant bg-surface-container-high">
                      {builderState.currencySymbol}
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={builderState.priceInput}
                      onChange={(e) =>
                        onChangeBuilderState({ ...builderState, priceInput: e.target.value })
                      }
                      placeholder={`Sugestão auto (${selectedMarket.defaultMinPrice}–${selectedMarket.defaultMaxPrice})`}
                      className="flex-1 bg-transparent px-3 py-2.5 font-mono text-body-md text-on-surface placeholder:text-outline focus:outline-none"
                    />
                  </div>
                  <span className="font-body text-[12px] text-on-surface-variant">
                    Se ficar em branco, a IA sugere um valor adequado ao mercado.
                  </span>
                </label>

                <label className="md:col-span-8 flex flex-col gap-1.5">
                  <span className="font-label text-label-lg text-on-surface">
                    Quer melhorar algo? (Opcional)
                  </span>
                  <textarea
                    rows={3}
                    value={builderState.improvementsText}
                    onChange={(e) =>
                      onChangeBuilderState({ ...builderState, improvementsText: e.target.value })
                    }
                    placeholder="Ex.: melhorar diferenciação, promessa, público, mecanismo ou estrutura do produto"
                    className="rounded bg-surface-container border border-outline-variant px-3 py-2.5 text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:outline-none"
                  />
                </label>
              </section>

              {/* SECTION 4: Como você quer continuar? & Quantas variações? */}
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md">
                <div className="lg:col-span-7 bg-surface-container-low border border-outline-variant rounded-md p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-sm">
                  <h3 className="font-headline text-title-md text-on-surface">
                    Como você quer continuar?
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onChangeBuilderState({ ...builderState, continuationMode: 'automatic' })
                      }
                      className={`text-left p-3 rounded border flex flex-col gap-1.5 transition-colors ${
                        builderState.continuationMode === 'automatic'
                          ? 'bg-surface-container-high border-primary'
                          : 'bg-surface-container border-outline-variant hover:border-outline'
                      }`}
                    >
                      <span className="font-label text-label-lg text-on-surface">Automático</span>
                      <span className="font-body text-[12px] text-on-surface-variant">
                        O sistema utiliza as informações disponíveis para preparar uma proposta de oferta.
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onChangeBuilderState({ ...builderState, continuationMode: 'questions' })
                      }
                      className={`text-left p-3 rounded border flex flex-col gap-1.5 transition-colors ${
                        builderState.continuationMode === 'questions'
                          ? 'bg-surface-container-high border-primary'
                          : 'bg-surface-container border-outline-variant hover:border-outline'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-label text-label-lg text-on-surface">
                          Responder perguntas
                        </span>
                        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-sm bg-positive-container text-positive">
                          Recomendado
                        </span>
                      </div>
                      <span className="font-body text-[12px] text-on-surface-variant">
                        Apresenta primeiro um resumo do que compreendeu e pergunta apenas o que ainda estiver ambíguo.
                      </span>
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-5 bg-surface-container-low border border-outline-variant rounded-md p-gutter-md sm:p-gutter-lg flex flex-col justify-between gap-gutter-sm">
                  <div>
                    <h3 className="font-headline text-title-md text-on-surface">
                      Quantas variações dessa oferta você quer comparar?
                    </h3>
                    <p className="font-body text-[12px] text-on-surface-variant mt-0.5">
                      Cada variação usa público, mecanismo, formato ou posicionamento distinto.
                    </p>
                  </div>

                  <div className="grid grid-cols-5 gap-1.5">
                    {([1, 2, 3, 4, 5] as const).map((count) => {
                      const active = builderState.variationCount === count;
                      return (
                        <button
                          key={count}
                          type="button"
                          onClick={() =>
                            onChangeBuilderState({ ...builderState, variationCount: count })
                          }
                          aria-pressed={active}
                          className={`py-2 px-1 rounded-sm border font-label text-label-sm text-center transition-colors ${
                            active
                              ? 'bg-primary border-primary text-on-primary'
                              : 'bg-surface-container border-outline-variant text-on-surface-variant hover:text-on-surface'
                          }`}
                        >
                          {count} {count === 1 ? 'variação' : 'variações'}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </section>
            </div>
          ) : (
            /* STEP 2: Proposal Summary + Smart Ambiguity Questions + Variations Comparison + Save */
            <div className="flex flex-col gap-gutter-lg">
              {/* Demo Mode & Limitations Notice */}
              <div className="rounded bg-surface-container-low border border-primary/50 p-gutter-md flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-start gap-2.5">
                  <span className="material-symbols-outlined text-[20px] text-primary shrink-0">
                    science
                  </span>
                  <div className="flex flex-col gap-1">
                    <span className="font-label text-label-lg text-on-surface">
                      Fluxo demonstrativo (progresso preservado localmente)
                    </span>
                    <ul className="flex flex-col gap-0.5">
                      {builderState.sourceModeNotices.map((note, idx) => (
                        <li key={idx} className="font-body text-[12px] text-on-surface-variant">
                          • {note}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onChangeBuilderState({ ...builderState, step: 'input' })}
                  className="px-3 py-1.5 rounded bg-surface-container border border-outline-variant hover:border-outline font-label text-label-sm text-on-surface"
                >
                  Editar fontes &amp; mercado
                </button>
              </div>

              {/* Summary of what was understood */}
              <section className="bg-surface-container-low border border-outline-variant rounded-md p-gutter-md flex flex-col gap-2">
                <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                  Resumo do que o sistema compreendeu
                </span>
                <ul className="flex flex-col gap-1">
                  {builderState.understoodSummary.map((line, idx) => (
                    <li
                      key={idx}
                      className="font-body text-body-md text-on-surface flex items-start gap-2"
                    >
                      <span className="text-positive font-mono">✓</span>
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </section>

              {/* Smart Ambiguity Questions (only when continuationMode === 'questions') */}
              {builderState.continuationMode === 'questions' && (
                <section className="bg-surface-container-low border border-outline-variant rounded-md p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-headline text-title-md text-on-surface">
                        Dúvidas relevantes para refinar a oferta
                      </h3>
                      <p className="font-body text-body-md text-on-surface-variant">
                        Perguntas geradas apenas sobre pontos que ainda estavam abertos ou ambíguos. Pode editar as respostas abaixo.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleRegenerateWithAnswers}
                      className="px-3 py-1.5 rounded bg-surface-container-high border border-outline-variant hover:border-outline font-label text-label-sm text-on-surface"
                    >
                      Aplicar respostas nas variações
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                    {builderState.smartQuestions.map((q) => (
                      <div
                        key={q.id}
                        className="bg-surface-container border border-outline-variant rounded p-3 flex flex-col gap-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-mono-sm text-primary uppercase">
                            {q.dimension}
                          </span>
                        </div>
                        <p className="font-title text-body-md text-on-surface">{q.question}</p>
                        <p className="font-body text-[12px] text-on-surface-variant">{q.reason}</p>
                        <div className="flex flex-wrap gap-1">
                          {q.suggestedOptions.map((opt) => (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => {
                                const updatedQs = builderState.smartQuestions.map((item) =>
                                  item.id === q.id ? { ...item, answer: opt } : item
                                );
                                onChangeBuilderState({ ...builderState, smartQuestions: updatedQs });
                              }}
                              className={`text-left px-2 py-1 rounded-sm border text-[11px] font-body transition-colors ${
                                q.answer === opt
                                  ? 'bg-primary border-primary text-on-primary'
                                  : 'bg-surface-container-low border-outline-variant text-on-surface-variant hover:text-on-surface'
                              }`}
                            >
                              {opt}
                            </button>
                          ))}
                        </div>
                        <textarea
                          rows={2}
                          value={q.answer}
                          onChange={(e) => {
                            const val = e.target.value;
                            const updatedQs = builderState.smartQuestions.map((item) =>
                              item.id === q.id ? { ...item, answer: val } : item
                            );
                            onChangeBuilderState({ ...builderState, smartQuestions: updatedQs });
                          }}
                          placeholder={q.placeholder}
                          className="rounded bg-surface-container-low border border-outline-variant px-2.5 py-2 text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:outline-none"
                        />
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Variations Comparison */}
              <section className="flex flex-col gap-gutter-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-headline text-title-md text-on-surface">
                      Comparar variações geradas ({builderState.variations.length})
                    </h3>
                    <p className="font-body text-body-md text-on-surface-variant">
                      Selecione a abordagem que deseja assumir como oferta principal antes de guardar.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-md">
                  {builderState.variations.map((v) => {
                    const isSelected = selectedVariation?.id === v.id;
                    return (
                      <article
                        key={v.id}
                        className={`rounded-md border p-gutter-md flex flex-col justify-between gap-3 transition-colors ${
                          isSelected
                            ? 'bg-surface-container-high border-primary'
                            : 'bg-surface-container-low border-outline-variant'
                        }`}
                      >
                        <div className="flex flex-col gap-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-mono-sm text-primary uppercase">
                              {v.label}
                            </span>
                            <span className="font-mono text-mono-sm text-positive bg-positive-container px-2 py-0.5 rounded-sm tabular-nums">
                              {v.priceText}
                            </span>
                          </div>
                          <h4 className="font-headline text-title-md text-on-surface">
                            {v.approachTitle}
                          </h4>
                          <p className="font-body text-[12px] text-on-surface-variant">
                            {v.positioning}
                          </p>
                          <div className="pt-2 border-t border-outline-variant flex flex-col gap-1.5 text-[12px]">
                            <div>
                              <span className="font-mono text-on-surface-variant">Público: </span>
                              <span className="text-on-surface">{v.targetAudience}</span>
                            </div>
                            <div>
                              <span className="font-mono text-on-surface-variant">Formato: </span>
                              <span className="text-on-surface">{v.format}</span>
                            </div>
                            <div>
                              <span className="font-mono text-on-surface-variant">Mecanismo: </span>
                              <span className="text-on-surface">{v.mechanism}</span>
                            </div>
                            <div>
                              <span className="font-mono text-on-surface-variant">Promessa: </span>
                              <span className="text-on-surface">{v.promise}</span>
                            </div>
                            <div className="text-on-surface-variant italic">
                              {v.differentiationNote}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleSelectVariation(v)}
                          className={`w-full py-2 px-3 rounded font-label text-label-sm border transition-colors ${
                            isSelected
                              ? 'bg-primary border-primary text-on-primary'
                              : 'bg-surface-container border-outline-variant text-on-surface hover:border-outline'
                          }`}
                        >
                          {isSelected ? 'Variação selecionada' : 'Escolher esta variação'}
                        </button>
                      </article>
                    );
                  })}
                </div>
              </section>

              {/* Final Offer Fields Editable before Saving */}
              <section className="bg-surface-container-low border border-outline-variant rounded-md p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md">
                <h3 className="font-headline text-title-md text-on-surface">
                  Dados finais da oferta para guardar
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-sm text-on-surface">Nome da oferta</span>
                    <input
                      type="text"
                      value={reviewName}
                      onChange={(e) => setReviewName(e.target.value)}
                      placeholder="Nome da oferta"
                      className="rounded bg-surface-container border border-outline-variant px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-sm text-on-surface">Nicho</span>
                    <input
                      type="text"
                      value={reviewNiche}
                      onChange={(e) => setReviewNiche(e.target.value)}
                      placeholder="Nicho principal"
                      className="rounded bg-surface-container border border-outline-variant px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-sm text-on-surface">
                      Estado ({builderState.currencyCode})
                    </span>
                    <select
                      value={targetStatus}
                      onChange={(e) => setTargetStatus(e.target.value as OfferLifecycleStatus)}
                      className="rounded bg-surface-container border border-outline-variant px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
                    >
                      {STATUS_SAVE_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-sm text-on-surface">Público</span>
                    <input
                      type="text"
                      value={reviewAudience}
                      onChange={(e) => setReviewAudience(e.target.value)}
                      placeholder="Público-alvo"
                      className="rounded bg-surface-container border border-outline-variant px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-sm text-on-surface">
                      Preço ({builderState.currencySymbol})
                    </span>
                    <input
                      type="text"
                      value={reviewPriceNumeric}
                      onChange={(e) => setReviewPriceNumeric(e.target.value)}
                      placeholder={String(selectedMarket.defaultMinPrice)}
                      className="rounded bg-surface-container border border-outline-variant px-3 py-2 font-mono text-body-md text-on-surface focus:border-primary focus:outline-none"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-sm text-on-surface">Promessa</span>
                    <textarea
                      rows={2}
                      value={reviewPromise}
                      onChange={(e) => setReviewPromise(e.target.value)}
                      placeholder="Promessa principal da oferta"
                      className="rounded bg-surface-container border border-outline-variant px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-sm text-on-surface">Mecanismo</span>
                    <textarea
                      rows={2}
                      value={reviewMechanism}
                      onChange={(e) => setReviewMechanism(e.target.value)}
                      placeholder="Mecanismo único de diferenciação"
                      className="rounded bg-surface-container border border-outline-variant px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
                    />
                  </label>
                </div>
              </section>
            </div>
          )}
        </div>

        {/* Sticky Modal Footer: Cancelar & Continuar ALWAYS visible */}
        <footer className="px-gutter-md sm:px-gutter-lg py-gutter-md border-t border-outline-variant bg-surface-container-low flex flex-wrap items-center justify-between gap-gutter-sm shrink-0">
          <div className="font-mono text-mono-sm text-on-surface-variant">
            {selectedMarket.flag} {selectedMarket.name} · {builderState.language} ·{' '}
            {builderState.currencyCode} ({builderState.currencySymbol}) ·{' '}
            {builderState.variationCount}{' '}
            {builderState.variationCount === 1 ? 'variação' : 'variações'}
          </div>

          <div className="flex items-center gap-gutter-sm ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded bg-surface-container border border-outline-variant hover:border-outline text-on-surface font-label text-label-lg transition-colors"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleFooterContinue}
              className="px-5 py-2.5 rounded bg-primary text-on-primary hover:opacity-90 font-label text-label-lg transition-opacity inline-flex items-center gap-2"
            >
              <span>
                {builderState.step === 'input' ? 'Continuar' : 'Continuar e guardar oferta'}
              </span>
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                {builderState.step === 'input' ? 'arrow_forward' : 'check'}
              </span>
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
};
