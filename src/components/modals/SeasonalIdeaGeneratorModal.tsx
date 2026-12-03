import React, { useEffect, useMemo, useState } from 'react';
import {
  CURRENCY_OPTIONS,
  INTERNATIONAL_MARKETS,
  MONTH_FULL_NAMES,
  MONTH_SHORT_NAMES,
  NICHE_SUGGESTIONS,
  PRIMARY_MARKET_CODES,
} from '../../data/marketsData';
import {
  AudienceType,
  CompetitionPreference,
  GeneratedSeasonalIdea,
  MarketCountry,
  ProductFormatType,
  SeasonalIdeaFormState,
} from '../../types/radar';
import { generateDemonstrativeSeasonalIdeas } from '../../utils/seasonalIdeaGenerator';

const AUDIENCE_OPTIONS: AudienceType[] = [
  'Cliente final (B2C)',
  'Empresas (B2B)',
  'Profissionais independentes',
  'Infoprodutores',
  'Afiliados',
  'Público misto',
];

const FORMAT_OPTIONS: ProductFormatType[] = [
  'eBook',
  'Cartas imprimíveis',
  'Calendário',
  'Planilha',
  'Kit digital',
  'Curso',
  'Templates',
  'Ferramenta',
  'Outro',
];

const COMPETITION_OPTIONS: CompetitionPreference[] = [
  'Baixo',
  'Médio',
  'Alto',
  'Indiferente',
];

interface SeasonalIdeaGeneratorModalProps {
  isOpen: boolean;
  formState: SeasonalIdeaFormState;
  onChangeFormState: (next: SeasonalIdeaFormState) => void;
  generatedIdeas: GeneratedSeasonalIdea[];
  onChangeGeneratedIdeas: (next: GeneratedSeasonalIdea[]) => void;
  onClose: () => void;
  onSaveIdeaToPortfolio: (idea: GeneratedSeasonalIdea) => void;
  onSendToConception: (idea: GeneratedSeasonalIdea) => void;
  onCreateOfferFromIdea: (idea: GeneratedSeasonalIdea) => void;
}

export const SeasonalIdeaGeneratorModal: React.FC<SeasonalIdeaGeneratorModalProps> = ({
  isOpen,
  formState,
  onChangeFormState,
  generatedIdeas,
  onChangeGeneratedIdeas,
  onClose,
  onSaveIdeaToPortfolio,
  onSendToConception,
  onCreateOfferFromIdea,
}) => {
  const [activeTab, setActiveTab] = useState<'form' | 'results'>('form');
  const [countrySearch, setCountrySearch] = useState('');
  const [showCountryPicker, setShowCountryPicker] = useState(false);
  const [nicheSearch, setNicheSearch] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [editingIdeaId, setEditingIdeaId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<GeneratedSeasonalIdea | null>(null);

  useEffect(() => {
    if (isOpen) {
      setActiveTab('form');
      setShowCountryPicker(false);
      setErrorMsg(null);
      setEditingIdeaId(null);
      setEditDraft(null);
    }
  }, [isOpen]);

  const selectedMarket: MarketCountry = useMemo(() => {
    if (formState.countryCode === 'CUSTOM' && formState.customCountryName?.trim()) {
      return {
        code: 'CUSTOM',
        name: formState.customCountryName.trim(),
        flag: '🌍',
        language: formState.language || 'Português',
        currencyCode: formState.currencyCode || 'USD',
        currencySymbol: formState.currencySymbol || '$',
        defaultMinPrice: formState.minPrice || 15,
        defaultMaxPrice: formState.maxPrice || 35,
        commercialDates: [],
      };
    }
    return (
      INTERNATIONAL_MARKETS.find((m) => m.code === formState.countryCode) ||
      INTERNATIONAL_MARKETS[0]
    );
  }, [
    formState.countryCode,
    formState.customCountryName,
    formState.language,
    formState.currencyCode,
    formState.currencySymbol,
    formState.minPrice,
    formState.maxPrice,
  ]);

  const primaryMarkets = useMemo(
    () => INTERNATIONAL_MARKETS.filter((m) => PRIMARY_MARKET_CODES.includes(m.code)),
    []
  );

  const filteredInternationalMarkets = useMemo(() => {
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

  const filteredNiches = useMemo(() => {
    const q = nicheSearch.trim().toLowerCase();
    const list = !q
      ? NICHE_SUGGESTIONS
      : NICHE_SUGGESTIONS.filter((n) => n.toLowerCase().includes(q));
    return [...list, 'Outro'];
  }, [nicheSearch]);

  const availableCommercialDates = useMemo(() => {
    if (formState.selectedMonths.length === 0) {
      return selectedMarket.commercialDates;
    }
    return selectedMarket.commercialDates.filter((d) =>
      formState.selectedMonths.includes(d.month)
    );
  }, [selectedMarket, formState.selectedMonths]);

  if (!isOpen) return null;

  const handleSelectMarket = (market: MarketCountry) => {
    const matchingEvents = market.commercialDates
      .filter((d) => formState.selectedMonths.includes(d.month))
      .map((d) => d.name);

    onChangeFormState({
      ...formState,
      countryCode: market.code,
      customCountryName: undefined,
      language: market.language,
      currencyCode: market.currencyCode,
      currencySymbol: market.currencySymbol,
      minPrice: market.defaultMinPrice,
      maxPrice: market.defaultMaxPrice,
      selectedEventTitles: matchingEvents.slice(0, 2),
    });
    setShowCountryPicker(false);
    setCountrySearch('');
  };

  const handleSelectCustomCountry = (rawName: string) => {
    const cleanName = rawName.trim();
    if (!cleanName) return;
    onChangeFormState({
      ...formState,
      countryCode: 'CUSTOM',
      customCountryName: cleanName,
      selectedEventTitles: [],
    });
    setShowCountryPicker(false);
    setCountrySearch('');
  };

  const handleToggleMonth = (monthIdx: number) => {
    const exists = formState.selectedMonths.includes(monthIdx);
    const nextMonths = exists
      ? formState.selectedMonths.filter((m) => m !== monthIdx)
      : [...formState.selectedMonths, monthIdx].sort((a, b) => a - b);

    // Filter out selected commercial events that no longer belong to chosen months
    const validEventNames = new Set(
      selectedMarket.commercialDates
        .filter((d) => nextMonths.includes(d.month))
        .map((d) => d.name)
    );
    const nextEvents = formState.selectedEventTitles.filter((t) => validEventNames.has(t));

    onChangeFormState({
      ...formState,
      selectedMonths: nextMonths,
      selectedEventTitles: nextEvents,
    });
  };

  const handleToggleCommercialDate = (eventName: string) => {
    const exists = formState.selectedEventTitles.includes(eventName);
    const next = exists
      ? formState.selectedEventTitles.filter((t) => t !== eventName)
      : [...formState.selectedEventTitles, eventName];
    onChangeFormState({ ...formState, selectedEventTitles: next });
  };

  const handleClearDateFilters = () => {
    onChangeFormState({
      ...formState,
      selectedMonths: [],
      selectedEventTitles: [],
      customDate: '',
      customEventName: '',
    });
  };

  const handleCurrencyChange = (currencyCode: string) => {
    const opt = CURRENCY_OPTIONS.find((c) => c.code === currencyCode);
    onChangeFormState({
      ...formState,
      currencyCode,
      currencySymbol: opt ? opt.symbol : currencyCode,
    });
  };

  const handleGenerate = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMsg(null);

    if (formState.selectedMonths.length === 0 && !formState.customDate) {
      setErrorMsg('Selecione pelo menos um mês ou defina uma data personalizada.');
      setActiveTab('form');
      return;
    }
    if (!Number.isFinite(formState.quantity) || formState.quantity < 1 || formState.quantity > 20) {
      setErrorMsg('A quantidade de ideias deve estar entre 1 e 20.');
      setActiveTab('form');
      return;
    }
    if (formState.niche === 'Outro' && !formState.customNiche.trim()) {
      setErrorMsg('Indique o nome do nicho no campo "Outro nicho".');
      setActiveTab('form');
      return;
    }
    if (formState.productFormat === 'Outro' && !formState.customProductFormat.trim()) {
      setErrorMsg('Indique o formato do produto no campo "Outro formato".');
      setActiveTab('form');
      return;
    }
    if (formState.minPrice < 0 || formState.maxPrice < formState.minPrice) {
      setErrorMsg('O preço máximo deve ser maior ou igual ao preço mínimo.');
      setActiveTab('form');
      return;
    }
    if (!formState.mainPain.trim() && !formState.desiredTransformation.trim()) {
      setErrorMsg('Preencha a dor principal ou o desejo/transformação do público.');
      setActiveTab('form');
      return;
    }

    setIsGenerating(true);
    setTimeout(() => {
      const ideas = generateDemonstrativeSeasonalIdeas(formState, selectedMarket);
      onChangeGeneratedIdeas(ideas);
      setIsGenerating(false);
      setActiveTab('results');
    }, 350);
  };

  const handleStartEdit = (idea: GeneratedSeasonalIdea) => {
    setEditingIdeaId(idea.id);
    setEditDraft({ ...idea });
  };

  const handleSaveEdit = () => {
    if (!editDraft) return;
    onChangeGeneratedIdeas(
      generatedIdeas.map((item) => (item.id === editDraft.id ? editDraft : item))
    );
    setEditingIdeaId(null);
    setEditDraft(null);
  };

  const handleApproveIdea = (id: string) => {
    onChangeGeneratedIdeas(
      generatedIdeas.map((item) =>
        item.id === id
          ? {
              ...item,
              status: item.status === 'aprovada' ? 'pendente' : 'aprovada',
            }
          : item
      )
    );
  };

  const handleDiscardIdea = (id: string) => {
    onChangeGeneratedIdeas(
      generatedIdeas.map((item) =>
        item.id === id ? { ...item, status: 'descartada' } : item
      )
    );
  };

  const handleRestoreIdea = (id: string) => {
    onChangeGeneratedIdeas(
      generatedIdeas.map((item) =>
        item.id === id ? { ...item, status: 'pendente' } : item
      )
    );
  };

  const handleSaveIdea = (idea: GeneratedSeasonalIdea) => {
    const marked = { ...idea, isSaved: true };
    onChangeGeneratedIdeas(
      generatedIdeas.map((item) => (item.id === idea.id ? marked : item))
    );
    onSaveIdeaToPortfolio(marked);
  };

  const activeIdeas = generatedIdeas.filter((i) => i.status !== 'descartada');
  const discardedCount = generatedIdeas.filter((i) => i.status === 'descartada').length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-surface/85 p-2 sm:p-gutter-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="seasonal-generator-title"
    >
      <div className="w-full max-w-6xl bg-surface-container border border-outline-variant rounded-md shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
        {/* Sticky Modal Header */}
        <header className="px-gutter-md sm:px-gutter-lg py-gutter-md border-b border-outline-variant bg-surface-container-low flex flex-wrap items-center justify-between gap-gutter-sm shrink-0">
          <div className="flex flex-col gap-0.5">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
                lightbulb
              </span>
              <h2
                id="seasonal-generator-title"
                className="font-headline text-headline-md text-on-surface"
              >
                Gerar Ideias Sazonais
              </h2>
            </div>
            <p className="font-body text-body-md text-on-surface-variant">
              Configure mercado, meses, datas comerciais e hipóteses antes de gerar.
            </p>
          </div>

          <div className="flex items-center gap-gutter-sm">
            {/* Switch between Form & Generated Results */}
            <div className="inline-flex items-center bg-surface-container border border-outline-variant rounded p-0.5">
              <button
                type="button"
                onClick={() => setActiveTab('form')}
                className={`px-3 py-1.5 rounded-sm font-label text-label-sm whitespace-nowrap transition-colors ${
                  activeTab === 'form'
                    ? 'bg-surface-container-high text-on-surface'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                1. Configurar critérios
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('results')}
                className={`px-3 py-1.5 rounded-sm font-label text-label-sm whitespace-nowrap transition-colors ${
                  activeTab === 'results'
                    ? 'bg-surface-container-high text-on-surface'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                2. Ideias geradas ({activeIdeas.length})
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar modal Gerar Ideias Sazonais"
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

          {activeTab === 'form' ? (
            <form id="seasonal-idea-form" onSubmit={handleGenerate} className="flex flex-col gap-gutter-lg">
              {/* SECTION A: Para quem você vai vender? (País, Idioma, Moeda) */}
              <section className="bg-surface-container-low border border-outline-variant rounded-md p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-headline text-title-md text-on-surface">
                      Para quem você vai vender?
                    </h3>
                    <p className="font-body text-body-md text-on-surface-variant">
                      Selecione um mercado prioritário ou pesquise qualquer país na lista internacional.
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
                          {filteredInternationalMarkets.map((m) => (
                            <button
                              key={m.code}
                              type="button"
                              onClick={() => handleSelectMarket(m)}
                              className={`w-full text-left px-3 py-2 rounded flex items-center justify-between gap-2 hover:bg-surface-container-high transition-colors ${
                                m.code === formState.countryCode ? 'bg-surface-container-high' : ''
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

                {/* Quick Market Chips (11 Priority Countries) */}
                <div className="flex flex-wrap gap-1.5">
                  {primaryMarkets.map((m) => {
                    const isSelected = m.code === formState.countryCode;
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

                {/* Manual Language & Currency Overrides */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md pt-2 border-t border-outline-variant">
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-lg text-on-surface">
                      Idioma das ideias (editável)
                    </span>
                    <input
                      type="text"
                      value={formState.language}
                      onChange={(e) =>
                        onChangeFormState({ ...formState, language: e.target.value })
                      }
                      placeholder="Ex.: Português, Espanhol, Inglês..."
                      className="rounded bg-surface-container border border-outline-variant px-3 py-2.5 text-body-md text-on-surface focus:border-primary focus:outline-none"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-lg text-on-surface">
                      Moeda de venda (editável)
                    </span>
                    <div className="flex gap-2">
                      <select
                        value={
                          CURRENCY_OPTIONS.some((c) => c.code === formState.currencyCode)
                            ? formState.currencyCode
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
                        {!CURRENCY_OPTIONS.some((c) => c.code === formState.currencyCode) && (
                          <option value="CUSTOM">
                            {formState.currencyCode} ({formState.currencySymbol})
                          </option>
                        )}
                      </select>
                      <input
                        type="text"
                        aria-label="Símbolo personalizado da moeda"
                        value={formState.currencySymbol}
                        onChange={(e) =>
                          onChangeFormState({ ...formState, currencySymbol: e.target.value })
                        }
                        className="w-20 rounded bg-surface-container border border-outline-variant px-2.5 py-2.5 font-mono text-body-md text-on-surface text-center focus:border-primary focus:outline-none"
                      />
                    </div>
                  </label>
                </div>
              </section>

              {/* SECTION B: Meses e Datas Específicas */}
              <section className="bg-surface-container-low border border-outline-variant rounded-md p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-headline text-title-md text-on-surface">
                      Meses e Datas Sazonais
                    </h3>
                    <p className="font-body text-body-md text-on-surface-variant">
                      As ideias geradas respeitarão estritamente os meses e datas escolhidos.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      aria-label="Ano de referência"
                      value={formState.selectedYear}
                      onChange={(e) =>
                        onChangeFormState({
                          ...formState,
                          selectedYear: Number(e.target.value),
                        })
                      }
                      className="rounded bg-surface-container border border-outline-variant px-3 py-1.5 font-mono text-mono-md text-on-surface focus:border-primary focus:outline-none"
                    >
                      {[2026, 2027, 2028].map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={handleClearDateFilters}
                      className="px-3 py-1.5 rounded bg-surface-container border border-outline-variant hover:border-outline font-label text-label-sm text-on-surface-variant hover:text-on-surface"
                    >
                      Limpar filtros de datas
                    </button>
                  </div>
                </div>

                {/* 12 Selectable Month Buttons */}
                <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-12 gap-1.5">
                  {MONTH_SHORT_NAMES.map((mLabel, idx) => {
                    const active = formState.selectedMonths.includes(idx);
                    return (
                      <button
                        key={mLabel}
                        type="button"
                        onClick={() => handleToggleMonth(idx)}
                        aria-pressed={active}
                        className={`py-2 px-2 rounded-sm border font-label text-label-sm text-center transition-colors ${
                          active
                            ? 'bg-primary border-primary text-on-primary'
                            : 'bg-surface-container border-outline-variant text-on-surface-variant hover:text-on-surface hover:border-outline'
                        }`}
                      >
                        {mLabel}
                      </button>
                    );
                  })}
                </div>

                {/* Commercial Dates for Selected Country & Months */}
                <div className="flex flex-col gap-2">
                  <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                    Datas específicas em {selectedMarket.flag} {selectedMarket.name}
                  </span>
                  {availableCommercialDates.length === 0 ? (
                    <p className="font-body text-body-md text-on-surface-variant">
                      Nenhuma data comercial pré-listada nos meses escolhidos para {selectedMarket.name}. Pode usar a data e evento personalizados abaixo.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {availableCommercialDates.map((ev) => {
                        const checked = formState.selectedEventTitles.includes(ev.name);
                        return (
                          <button
                            key={`${ev.dateLabel}-${ev.name}`}
                            type="button"
                            onClick={() => handleToggleCommercialDate(ev.name)}
                            className={`text-left p-2.5 rounded border flex items-start gap-2.5 transition-colors ${
                              checked
                                ? 'bg-surface-container-high border-primary'
                                : 'bg-surface-container border-outline-variant hover:border-outline'
                            }`}
                          >
                            <span
                              className={`mt-0.5 w-4 h-4 rounded-sm border flex items-center justify-center shrink-0 ${
                                checked
                                  ? 'bg-primary border-primary text-on-primary'
                                  : 'border-outline'
                              }`}
                            >
                              {checked && (
                                <span className="material-symbols-outlined text-[14px]">check</span>
                              )}
                            </span>
                            <div className="min-w-0">
                              <div className="font-mono text-mono-sm text-primary">
                                {ev.dateLabel}
                              </div>
                              <div className="font-title text-body-md text-on-surface">
                                {ev.name}
                              </div>
                              <div className="font-body text-[12px] text-on-surface-variant">
                                {ev.context}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Custom Date & Custom Event */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md pt-2 border-t border-outline-variant">
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-lg text-on-surface">
                      Data personalizada (opcional)
                    </span>
                    <input
                      type="date"
                      value={formState.customDate}
                      onChange={(e) =>
                        onChangeFormState({ ...formState, customDate: e.target.value })
                      }
                      className="rounded bg-surface-container border border-outline-variant px-3 py-2.5 text-body-md font-mono text-on-surface focus:border-primary focus:outline-none"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-lg text-on-surface">
                      Nome de evento personalizado (opcional)
                    </span>
                    <input
                      type="text"
                      value={formState.customEventName}
                      onChange={(e) =>
                        onChangeFormState({ ...formState, customEventName: e.target.value })
                      }
                      placeholder="Ex.: Campanha de Regresso às Aulas, Semana do Consumidor..."
                      className="rounded bg-surface-container border border-outline-variant px-3 py-2.5 text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:outline-none"
                    />
                  </label>
                </div>
              </section>

              {/* SECTION C: Público, Nicho, Formato, Preço & Concorrência */}
              <section className="bg-surface-container-low border border-outline-variant rounded-md p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md">
                <h3 className="font-headline text-title-md text-on-surface">
                  Posicionamento do Produto & Público
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
                  {/* Quantidade de ideias */}
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-lg text-on-surface">
                      Quantidade de ideias (1–20)
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={formState.quantity}
                      onChange={(e) =>
                        onChangeFormState({
                          ...formState,
                          quantity: Number(e.target.value),
                        })
                      }
                      className="rounded bg-surface-container border border-outline-variant px-3 py-2.5 font-mono text-body-md text-on-surface focus:border-primary focus:outline-none"
                    />
                  </label>

                  {/* Tipo de público */}
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-lg text-on-surface">Tipo de público</span>
                    <select
                      value={formState.audienceType}
                      onChange={(e) =>
                        onChangeFormState({
                          ...formState,
                          audienceType: e.target.value as AudienceType,
                        })
                      }
                      className="rounded bg-surface-container border border-outline-variant px-3 py-2.5 text-body-md text-on-surface focus:border-primary focus:outline-none"
                    >
                      {AUDIENCE_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </label>

                  {/* Formato de produto */}
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-lg text-on-surface">
                      Formato de produto
                    </span>
                    <select
                      value={formState.productFormat}
                      onChange={(e) =>
                        onChangeFormState({
                          ...formState,
                          productFormat: e.target.value as ProductFormatType,
                        })
                      }
                      className="rounded bg-surface-container border border-outline-variant px-3 py-2.5 text-body-md text-on-surface focus:border-primary focus:outline-none"
                    >
                      {FORMAT_OPTIONS.map((fmt) => (
                        <option key={fmt} value={fmt}>
                          {fmt}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {formState.productFormat === 'Outro' && (
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-lg text-on-surface">
                      Especificar outro formato
                    </span>
                    <input
                      type="text"
                      value={formState.customProductFormat}
                      onChange={(e) =>
                        onChangeFormState({
                          ...formState,
                          customProductFormat: e.target.value,
                        })
                      }
                      placeholder="Ex.: Mini-aplicação web, Pacote de áudios guiados..."
                      className="rounded bg-surface-container border border-outline-variant px-3 py-2.5 text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:outline-none"
                    />
                  </label>
                )}

                {/* Nicho com pesquisa + Outro + Subnicho */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                  <div className="flex flex-col gap-1.5">
                    <span className="font-label text-label-lg text-on-surface">Nicho</span>
                    <input
                      type="search"
                      value={nicheSearch}
                      onChange={(e) => setNicheSearch(e.target.value)}
                      placeholder="Filtrar nicho..."
                      className="rounded bg-surface-container border border-outline-variant px-3 py-2 text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:outline-none"
                    />
                    <select
                      value={formState.niche}
                      onChange={(e) =>
                        onChangeFormState({ ...formState, niche: e.target.value })
                      }
                      className="rounded bg-surface-container border border-outline-variant px-3 py-2.5 text-body-md text-on-surface focus:border-primary focus:outline-none"
                    >
                      {filteredNiches.map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                    {formState.niche === 'Outro' && (
                      <input
                        type="text"
                        value={formState.customNiche}
                        onChange={(e) =>
                          onChangeFormState({ ...formState, customNiche: e.target.value })
                        }
                        placeholder="Escreva o nicho personalizado..."
                        className="mt-1 rounded bg-surface-container border border-outline-variant px-3 py-2 text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:outline-none"
                      />
                    )}
                  </div>

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-lg text-on-surface">Subnicho</span>
                    <input
                      type="text"
                      value={formState.subniche}
                      onChange={(e) =>
                        onChangeFormState({ ...formState, subniche: e.target.value })
                      }
                      placeholder="Ex.: Controlo de cartão para recém-casados, Prompts para clínicas..."
                      className="rounded bg-surface-container border border-outline-variant px-3 py-2.5 text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:outline-none"
                    />
                    <span className="font-body text-[12px] text-on-surface-variant">
                      Quanto mais específico o subnicho, mais focadas serão as ideias geradas.
                    </span>
                  </label>
                </div>

                {/* Dor principal & Desejo/transformação */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-lg text-on-surface">Dor principal</span>
                    <textarea
                      rows={3}
                      value={formState.mainPain}
                      onChange={(e) =>
                        onChangeFormState({ ...formState, mainPain: e.target.value })
                      }
                      placeholder="Ex.: Sente que o salário desaparece nos primeiros 15 dias e evita abrir o extrato bancário..."
                      className="rounded bg-surface-container border border-outline-variant px-3 py-2.5 text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:outline-none"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="font-label text-label-lg text-on-surface">
                      Desejo ou transformação
                    </span>
                    <textarea
                      rows={3}
                      value={formState.desiredTransformation}
                      onChange={(e) =>
                        onChangeFormState({
                          ...formState,
                          desiredTransformation: e.target.value,
                        })
                      }
                      placeholder="Ex.: Ter um plano simples em 15 minutos por semana e entrar em janeiro com dívidas mapeadas..."
                      className="rounded bg-surface-container border border-outline-variant px-3 py-2.5 text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:outline-none"
                    />
                  </label>
                </div>

                {/* Faixa de preço & Nível de concorrência desejado */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md pt-2 border-t border-outline-variant">
                  <div className="flex flex-col gap-1.5">
                    <span className="font-label text-label-lg text-on-surface">
                      Faixa de preço ({formState.currencyCode} · {formState.currencySymbol})
                    </span>
                    <div className="grid grid-cols-2 gap-gutter-sm">
                      <label className="flex flex-col gap-1">
                        <span className="font-mono text-mono-sm text-on-surface-variant">
                          Mínimo
                        </span>
                        <input
                          type="number"
                          min={0}
                          value={formState.minPrice}
                          onChange={(e) =>
                            onChangeFormState({
                              ...formState,
                              minPrice: Number(e.target.value),
                            })
                          }
                          className="rounded bg-surface-container border border-outline-variant px-3 py-2 font-mono text-body-md text-on-surface focus:border-primary focus:outline-none"
                        />
                      </label>

                      <label className="flex flex-col gap-1">
                        <span className="font-mono text-mono-sm text-on-surface-variant">
                          Máximo
                        </span>
                        <input
                          type="number"
                          min={0}
                          value={formState.maxPrice}
                          onChange={(e) =>
                            onChangeFormState({
                              ...formState,
                              maxPrice: Number(e.target.value),
                            })
                          }
                          className="rounded bg-surface-container border border-outline-variant px-3 py-2 font-mono text-body-md text-on-surface focus:border-primary focus:outline-none"
                        />
                      </label>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <span className="font-label text-label-lg text-on-surface">
                      Nível de concorrência desejado
                    </span>
                    <div className="grid grid-cols-4 gap-1.5">
                      {COMPETITION_OPTIONS.map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() =>
                            onChangeFormState({ ...formState, competitionLevel: lvl })
                          }
                          className={`py-2 px-2 rounded-sm border font-label text-label-sm transition-colors ${
                            formState.competitionLevel === lvl
                              ? 'bg-surface-container-high border-primary text-on-surface'
                              : 'bg-surface-container border-outline-variant text-on-surface-variant hover:text-on-surface'
                          }`}
                        >
                          {lvl}
                        </button>
                      ))}
                    </div>
                    <span className="font-body text-[12px] text-on-surface-variant">
                      Usado apenas como preferência de posicionamento (sem classificação real de mercado).
                    </span>
                  </div>
                </div>
              </section>

              {/* SECTION D: O que você quer testar nesta leva? */}
              <section className="bg-surface-container-low border border-outline-variant rounded-md p-gutter-md sm:p-gutter-lg flex flex-col gap-2">
                <label className="flex flex-col gap-1.5">
                  <span className="font-headline text-title-md text-on-surface">
                    O que você quer testar nesta leva? (opcional)
                  </span>
                  <span className="font-body text-body-md text-on-surface-variant">
                    Escreva instruções livres, hipóteses de oferta, formatos de entrega ou ângulos que deseja explorar.
                  </span>
                  <textarea
                    rows={4}
                    value={formState.testInstructions}
                    onChange={(e) =>
                      onChangeFormState({ ...formState, testInstructions: e.target.value })
                    }
                    placeholder="Ex.: Quero testar ofertas com entrega em 15 minutos, evitar promessas agressivas, focar em quem já tentou apps gratuitos e desistiu..."
                    className="mt-1 rounded bg-surface-container border border-outline-variant px-3 py-2.5 text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:outline-none"
                  />
                </label>
              </section>
            </form>
          ) : (
            /* TAB 2: GENERATED IDEAS RESULTS */
            <div className="flex flex-col gap-gutter-lg">
              {/* Demo Mode Disclaimer */}
              <div className="rounded bg-surface-container-low border border-primary/50 p-gutter-md flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-start gap-2.5">
                  <span className="material-symbols-outlined text-[20px] text-primary shrink-0">
                    science
                  </span>
                  <div className="flex flex-col gap-0.5">
                    <span className="font-label text-label-lg text-on-surface">
                      Modo demonstrativo (sem serviço de IA externo ligado)
                    </span>
                    <span className="font-body text-body-md text-on-surface-variant">
                      As ideias abaixo foram montadas deterministicamente com os seus critérios e não incluem previsões reais de procura, número de anúncios ou faturação.
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('form')}
                  className="px-3 py-1.5 rounded bg-surface-container border border-outline-variant hover:border-outline font-label text-label-sm text-on-surface"
                >
                  Editar critérios
                </button>
              </div>

              {/* Criteria Summary Strip */}
              <div className="bg-surface-container-low border border-outline-variant rounded-md p-gutter-md flex flex-col gap-2">
                <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                  Resumo dos critérios aplicados
                </span>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-body text-body-md text-on-surface">
                  <span>
                    {selectedMarket.flag} {selectedMarket.name} ({formState.language} ·{' '}
                    {formState.currencyCode})
                  </span>
                  <span className="text-outline">·</span>
                  <span>
                    Meses:{' '}
                    {formState.selectedMonths.length > 0
                      ? formState.selectedMonths.map((m) => MONTH_SHORT_NAMES[m]).join(', ')
                      : 'Data personalizada'}{' '}
                    ({formState.selectedYear})
                  </span>
                  <span className="text-outline">·</span>
                  <span>
                    {formState.audienceType} ·{' '}
                    {formState.niche === 'Outro' ? formState.customNiche : formState.niche}
                  </span>
                  <span className="text-outline">·</span>
                  <span>
                    {formState.productFormat === 'Outro'
                      ? formState.customProductFormat
                      : formState.productFormat}{' '}
                    ({formState.currencySymbol} {formState.minPrice}–{formState.maxPrice})
                  </span>
                </div>
              </div>

              {isGenerating ? (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md" aria-busy="true">
                  {[1, 2, 3, 4].map((n) => (
                    <div
                      key={n}
                      className="h-64 bg-surface-container-low border border-outline-variant rounded-md p-gutter-md animate-pulse"
                    />
                  ))}
                </div>
              ) : activeIdeas.length === 0 ? (
                <div className="rounded-md border border-dashed border-outline bg-surface-container-low p-gutter-xl text-center flex flex-col items-center gap-3">
                  <span className="material-symbols-outlined text-[28px] text-on-surface-variant">
                    lightbulb
                  </span>
                  <h3 className="font-headline text-headline-md text-on-surface">
                    {generatedIdeas.length === 0
                      ? 'Ainda não gerou ideias nesta sessão'
                      : 'Todas as ideias desta leva foram descartadas'}
                  </h3>
                  <p className="font-body text-body-md text-on-surface-variant max-w-md">
                    Configure os critérios no separador anterior e clique em &ldquo;Gerar ideias&rdquo;.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('form')}
                    className="px-4 py-2 rounded bg-primary text-on-primary font-label text-label-lg"
                  >
                    Ir para critérios
                  </button>
                </div>
              ) : (
                <>
                  {discardedCount > 0 && (
                    <div className="flex items-center justify-between px-3 py-2 rounded bg-surface-container-low border border-outline-variant font-body text-body-md text-on-surface-variant">
                      <span>{discardedCount} ideia(s) descartada(s)</span>
                      <button
                        type="button"
                        onClick={() =>
                          onChangeGeneratedIdeas(
                            generatedIdeas.map((i) =>
                              i.status === 'descartada' ? { ...i, status: 'pendente' } : i
                            )
                          )
                        }
                        className="font-label text-label-sm text-primary hover:underline"
                      >
                        Restaurar descartadas
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md">
                    {activeIdeas.map((idea) => {
                      const isEditing = editingIdeaId === idea.id && editDraft;
                      return (
                        <article
                          key={idea.id}
                          className={`bg-surface-container-low border rounded-md p-gutter-md sm:p-gutter-lg flex flex-col justify-between gap-gutter-md ${
                            idea.status === 'aprovada'
                              ? 'border-positive/60'
                              : 'border-outline-variant'
                          }`}
                        >
                          {isEditing && editDraft ? (
                            <div className="flex flex-col gap-gutter-sm">
                              <span className="font-mono text-mono-sm text-primary uppercase">
                                Editar ideia
                              </span>
                              <input
                                type="text"
                                value={editDraft.provisionalName}
                                onChange={(e) =>
                                  setEditDraft({ ...editDraft, provisionalName: e.target.value })
                                }
                                className="rounded bg-surface-container border border-outline-variant px-3 py-2 text-body-md text-on-surface"
                              />
                              <textarea
                                rows={2}
                                value={editDraft.suggestedPromise}
                                onChange={(e) =>
                                  setEditDraft({ ...editDraft, suggestedPromise: e.target.value })
                                }
                                className="rounded bg-surface-container border border-outline-variant px-3 py-2 text-body-md text-on-surface"
                              />
                              <input
                                type="text"
                                value={editDraft.differentiationMechanism}
                                onChange={(e) =>
                                  setEditDraft({
                                    ...editDraft,
                                    differentiationMechanism: e.target.value,
                                  })
                                }
                                className="rounded bg-surface-container border border-outline-variant px-3 py-2 text-body-md text-on-surface"
                              />
                              <input
                                type="text"
                                value={editDraft.priceRange}
                                onChange={(e) =>
                                  setEditDraft({ ...editDraft, priceRange: e.target.value })
                                }
                                className="rounded bg-surface-container border border-outline-variant px-3 py-2 font-mono text-body-md text-on-surface"
                              />
                              <div className="flex justify-end gap-2 pt-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingIdeaId(null);
                                    setEditDraft(null);
                                  }}
                                  className="px-3 py-1.5 rounded bg-surface-container border border-outline-variant text-on-surface font-label text-label-sm"
                                >
                                  Cancelar
                                </button>
                                <button
                                  type="button"
                                  onClick={handleSaveEdit}
                                  className="px-3 py-1.5 rounded bg-primary text-on-primary font-label text-label-sm"
                                >
                                  Guardar edição
                                </button>
                              </div>
                            </div>
                          ) : (
                            <>
                              <div className="flex flex-col gap-gutter-sm">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="font-mono text-mono-sm text-primary">
                                    {idea.niche} · {idea.subniche}
                                  </span>
                                  <div className="flex items-center gap-1.5">
                                    {idea.status === 'aprovada' && (
                                      <span className="font-label text-label-sm px-2 py-0.5 rounded-sm bg-positive-container text-positive">
                                        Aprovada
                                      </span>
                                    )}
                                    {idea.isSaved && (
                                      <span className="font-label text-label-sm px-2 py-0.5 rounded-sm bg-surface-container-high text-on-surface">
                                        Guardada
                                      </span>
                                    )}
                                    <span className="font-mono text-mono-sm text-on-surface bg-surface-container border border-outline-variant px-2 py-0.5 rounded-sm tabular-nums">
                                      {idea.priceRange}
                                    </span>
                                  </div>
                                </div>

                                <h3 className="font-headline text-headline-md text-on-surface">
                                  {idea.provisionalName}
                                </h3>

                                <div className="grid grid-cols-1 gap-2 text-body-md">
                                  <div>
                                    <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                                      Público-alvo:{' '}
                                    </span>
                                    <span className="text-on-surface">{idea.targetAudience}</span>
                                  </div>
                                  <div>
                                    <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                                      Problema específico:{' '}
                                    </span>
                                    <span className="text-on-surface">{idea.specificProblem}</span>
                                  </div>
                                  <div>
                                    <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                                      Mecanismo de diferenciação:{' '}
                                    </span>
                                    <span className="text-on-surface">
                                      {idea.differentiationMechanism}
                                    </span>
                                  </div>
                                  <div>
                                    <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                                      Produto recomendado:{' '}
                                    </span>
                                    <span className="text-on-surface">
                                      {idea.recommendedProduct}
                                    </span>
                                  </div>
                                  <div>
                                    <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                                      Promessa sugerida:{' '}
                                    </span>
                                    <span className="text-on-surface">{idea.suggestedPromise}</span>
                                  </div>
                                  <div>
                                    <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                                      Relação com a data sazonal:{' '}
                                    </span>
                                    <span className="text-on-surface">{idea.seasonalRelation}</span>
                                  </div>
                                  <div>
                                    <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                                      Justificação comercial:{' '}
                                    </span>
                                    <span className="text-on-surface-variant">
                                      {idea.commercialJustification}
                                    </span>
                                  </div>
                                </div>

                                <div className="p-2.5 rounded bg-surface-container border border-outline-variant">
                                  <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                                    Hipóteses que precisam de validação
                                  </span>
                                  <ul className="mt-1 flex flex-col gap-1">
                                    {idea.hypothesesToValidate.map((h, idx) => (
                                      <li
                                        key={idx}
                                        className="font-body text-[12px] text-on-surface-variant flex items-start gap-1.5"
                                      >
                                        <span className="text-primary" aria-hidden="true">
                                          •
                                        </span>
                                        <span>{h}</span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              </div>

                              {/* 6 Functional Card Actions */}
                              <footer className="pt-gutter-sm border-t border-outline-variant flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleApproveIdea(idea.id)}
                                  className={`px-2.5 py-1.5 rounded font-label text-label-sm border transition-colors ${
                                    idea.status === 'aprovada'
                                      ? 'bg-positive-container border-positive/50 text-positive'
                                      : 'bg-surface-container border-outline-variant text-on-surface hover:border-outline'
                                  }`}
                                >
                                  {idea.status === 'aprovada' ? 'Aprovada' : 'Aprovar ideia'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDiscardIdea(idea.id)}
                                  className="px-2.5 py-1.5 rounded bg-surface-container border border-outline-variant hover:border-error/60 text-on-surface-variant hover:text-error font-label text-label-sm transition-colors"
                                >
                                  Descartar ideia
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleStartEdit(idea)}
                                  className="px-2.5 py-1.5 rounded bg-surface-container border border-outline-variant hover:border-outline text-on-surface font-label text-label-sm transition-colors"
                                >
                                  Editar ideia
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleSaveIdea(idea)}
                                  className="px-2.5 py-1.5 rounded bg-surface-container border border-outline-variant hover:border-outline text-on-surface font-label text-label-sm transition-colors"
                                >
                                  {idea.isSaved ? 'Guardada' : 'Guardar ideia'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onSendToConception(idea)}
                                  className="px-2.5 py-1.5 rounded bg-surface-container-high border border-outline-variant hover:border-outline text-on-surface font-label text-label-sm transition-colors"
                                >
                                  Enviar para Motor de Concepções
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onCreateOfferFromIdea(idea)}
                                  className="px-2.5 py-1.5 rounded bg-primary text-on-primary hover:opacity-90 font-label text-label-sm transition-opacity"
                                >
                                  Criar Oferta
                                </button>
                              </footer>
                            </>
                          )}
                        </article>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        {/* Sticky Modal Footer: Cancelar & Gerar ideias ALWAYS accessible */}
        <footer className="px-gutter-md sm:px-gutter-lg py-gutter-md border-t border-outline-variant bg-surface-container-low flex flex-wrap items-center justify-between gap-gutter-sm shrink-0">
          <div className="font-mono text-mono-sm text-on-surface-variant">
            {selectedMarket.flag} {selectedMarket.name} · {formState.currencyCode} ·{' '}
            {formState.selectedMonths.length > 0
              ? `${formState.selectedMonths.length} mês(es)`
              : formState.customDate || 'Sem mês selecionado'}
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
              onClick={() => handleGenerate()}
              disabled={isGenerating}
              className="px-5 py-2.5 rounded bg-primary text-on-primary hover:opacity-90 font-label text-label-lg transition-opacity disabled:opacity-60 inline-flex items-center gap-2"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                auto_awesome
              </span>
              <span>{isGenerating ? 'A gerar...' : 'Gerar ideias'}</span>
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
};
