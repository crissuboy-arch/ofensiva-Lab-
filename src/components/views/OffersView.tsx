import React, { useMemo, useState } from 'react';
import { INTERNATIONAL_MARKETS } from '../../data/marketsData';
import { OfferLifecycleStatus, OfferRecord } from '../../types/radar';
import { briefingProgress } from '../../lib/offers/workspace';

export type OfferFilterTab = 'Todas' | OfferLifecycleStatus;

const FILTER_TABS: OfferFilterTab[] = [
  'Todas',
  'Aprovadas',
  'Em produção',
  'Em teste',
  'Escalando',
  'Pausadas',
  'Mortas',
  'Avisos',
];

const STATUS_OPTIONS: OfferLifecycleStatus[] = [
  'Aprovadas',
  'Em produção',
  'Em teste',
  'Escalando',
  'Pausadas',
  'Mortas',
  'Avisos',
];

function formatPtDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('pt-PT', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getStatusBadgeClasses(status: OfferLifecycleStatus): string {
  switch (status) {
    case 'Aprovadas':
    case 'Escalando':
      return 'bg-positive-container text-positive border-positive/40';
    case 'Avisos':
      return 'bg-primary-container text-primary border-primary/50';
    case 'Mortas':
      return 'bg-error-container text-on-error-container border-error/40';
    case 'Em teste':
      return 'bg-surface-container-high text-primary border-primary/40';
    case 'Pausadas':
      return 'bg-surface-container-high text-on-surface-variant border-outline-variant';
    case 'Em produção':
    default:
      return 'bg-surface-container-high text-on-surface border-outline-variant';
  }
}

interface OffersViewProps {
  offers: OfferRecord[];
  activeFilter: OfferFilterTab;
  onChangeFilter: (filter: OfferFilterTab) => void;
  searchQuery: string;
  onChangeSearchQuery: (query: string) => void;
  hasInProgressDraft: boolean;
  onOpenNewOffer: () => void;
  onResumeDraft: () => void;
  onContinueOffer: (offer: OfferRecord) => void;
  onUpdateOfferMeta: (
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
  ) => void;
  onChangeOfferStatus: (offerId: string, nextStatus: OfferLifecycleStatus) => void;
  onDuplicateOffer: (offer: OfferRecord) => void;
  /** M7: abre (ou cria) o projeto de oferta. */
  onOpenProject: (offer: OfferRecord) => void;
  onCreateProjectFromIdea: (name: string, idea: string, countryCode: string) => void;
}

export const OffersView: React.FC<OffersViewProps> = ({
  offers,
  activeFilter,
  onChangeFilter,
  searchQuery,
  onChangeSearchQuery,
  hasInProgressDraft,
  onOpenNewOffer,
  onResumeDraft,
  onContinueOffer,
  onUpdateOfferMeta,
  onChangeOfferStatus,
  onDuplicateOffer,
  onOpenProject,
  onCreateProjectFromIdea,
}) => {
  const [ideaForm, setIdeaForm] = useState<{ name: string; idea: string; countryCode: string } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<{
    name: string;
    niche: string;
    targetAudience: string;
    promise: string;
    mechanism: string;
    priceInput: string;
    countryCode: string;
    status: OfferLifecycleStatus;
    statusNotice: string;
  } | null>(null);

  const statusCounts = useMemo(() => {
    const counts: Record<OfferFilterTab, number> = {
      Todas: offers.length,
      Aprovadas: 0,
      'Em produção': 0,
      'Em teste': 0,
      Escalando: 0,
      Pausadas: 0,
      Mortas: 0,
      Avisos: 0,
    };
    for (const item of offers) {
      counts[item.status] = (counts[item.status] || 0) + 1;
    }
    return counts;
  }, [offers]);

  const filteredOffers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return offers.filter((offer) => {
      if (activeFilter !== 'Todas' && offer.status !== activeFilter) {
        return false;
      }
      if (!q) return true;
      return (
        offer.name.toLowerCase().includes(q) ||
        offer.niche.toLowerCase().includes(q) ||
        offer.promise.toLowerCase().includes(q) ||
        offer.targetAudience.toLowerCase().includes(q) ||
        offer.mechanism.toLowerCase().includes(q)
      );
    });
  }, [offers, activeFilter, searchQuery]);

  const handleStartInlineEdit = (offer: OfferRecord) => {
    setEditingId(offer.id);
    setEditForm({
      name: offer.name,
      niche: offer.niche,
      targetAudience: offer.targetAudience,
      promise: offer.promise,
      mechanism: offer.mechanism,
      priceInput: offer.priceNumeric != null ? String(offer.priceNumeric) : '',
      countryCode: offer.countryCode,
      status: offer.status,
      statusNotice: offer.statusNotice || '',
    });
  };

  const handleSaveInlineEdit = (offer: OfferRecord) => {
    if (!editForm) return;
    const market =
      INTERNATIONAL_MARKETS.find((m) => m.code === editForm.countryCode) ||
      INTERNATIONAL_MARKETS[0];
    const parsed = Number(editForm.priceInput.replace(',', '.'));
    const validPrice = editForm.priceInput.trim() !== '' && Number.isFinite(parsed) && parsed > 0;
    const symbol = offer.countryCode === editForm.countryCode ? offer.currencySymbol : market.currencySymbol;
    const priceDisplay = validPrice ? `${symbol} ${parsed}` : offer.priceDisplay;

    onUpdateOfferMeta(offer.id, {
      name: editForm.name.trim() || offer.name,
      niche: editForm.niche.trim() || offer.niche,
      targetAudience: editForm.targetAudience.trim() || offer.targetAudience,
      promise: editForm.promise.trim() || offer.promise,
      mechanism: editForm.mechanism.trim() || offer.mechanism,
      priceNumeric: validPrice ? parsed : offer.priceNumeric,
      priceDisplay,
      countryCode: editForm.countryCode,
      status: editForm.status,
      statusNotice: editForm.statusNotice.trim() || undefined,
    });
    setEditingId(null);
    setEditForm(null);
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Header */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs max-w-2xl">
          <span className="font-mono text-mono-sm text-on-surface-variant uppercase tracking-wider">
            Gestão &amp; Construção Comercial · Modo demonstrativo
          </span>
          <h1 className="font-headline text-display-lg-mobile lg:text-headline-lg text-on-surface">
            Ofertas
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Construa, compare variações estratégicas e acompanhe o estado de cada oferta criada no sistema.
          </p>
        </div>

        {hasInProgressDraft && (
          <button
            type="button"
            onClick={onResumeDraft}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded bg-surface-container border border-primary/60 text-on-surface hover:border-primary font-label text-label-sm transition-colors self-start shrink-0"
          >
            <span className="w-2 h-2 rounded-full bg-primary shrink-0" aria-hidden="true" />
            <span>Retomar rascunho em andamento</span>
          </button>
        )}
        <button
          type="button"
          aria-expanded={ideaForm !== null}
          onClick={() => setIdeaForm((f) => (f ? null : { name: '', idea: '', countryCode: 'PT' }))}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded bg-surface-container border border-outline-variant hover:border-outline text-on-surface font-label text-label-sm transition-colors self-start shrink-0"
        >
          <span className="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">assignment</span>
          <span>Projeto a partir de uma ideia</span>
        </button>
      </section>

      {ideaForm && (
        <form
          className="bg-surface-container border border-outline-variant rounded-md p-gutter-md grid grid-cols-1 md:grid-cols-12 gap-gutter-sm"
          onSubmit={(e) => {
            e.preventDefault();
            if (!ideaForm.name.trim()) return;
            onCreateProjectFromIdea(ideaForm.name.trim(), ideaForm.idea, ideaForm.countryCode);
            setIdeaForm(null);
          }}
        >
          <label className="md:col-span-4 flex flex-col gap-1">
            <span className="font-mono text-mono-sm uppercase text-on-surface-variant">Nome do projeto</span>
            <input
              required
              value={ideaForm.name}
              onChange={(e) => setIdeaForm({ ...ideaForm, name: e.target.value })}
              className="rounded bg-surface-container-low border border-outline-variant px-3 py-1.5 text-body-md text-on-surface focus:border-primary focus:outline-none"
            />
          </label>
          <label className="md:col-span-3 flex flex-col gap-1">
            <span className="font-mono text-mono-sm uppercase text-on-surface-variant">Mercado</span>
            <select
              value={ideaForm.countryCode}
              onChange={(e) => setIdeaForm({ ...ideaForm, countryCode: e.target.value })}
              className="rounded bg-surface-container-low border border-outline-variant px-3 py-1.5 text-body-md text-on-surface focus:border-primary focus:outline-none"
            >
              {INTERNATIONAL_MARKETS.map((m) => (
                <option key={m.code} value={m.code}>
                  {m.flag} {m.name}
                </option>
              ))}
            </select>
          </label>
          <label className="md:col-span-12 flex flex-col gap-1">
            <span className="font-mono text-mono-sm uppercase text-on-surface-variant">A sua ideia</span>
            <textarea
              rows={3}
              value={ideaForm.idea}
              placeholder="Descreva a oferta com as suas palavras. Fica guardada no projeto; o briefing é preenchido por si."
              onChange={(e) => setIdeaForm({ ...ideaForm, idea: e.target.value })}
              className="rounded bg-surface-container-low border border-outline-variant px-3 py-1.5 text-body-md text-on-surface focus:border-primary focus:outline-none"
            />
          </label>
          <div className="md:col-span-12 flex gap-2 justify-end">
            <button type="button" onClick={() => setIdeaForm(null)} className="px-3 py-1.5 rounded bg-surface-container-low border border-outline-variant text-on-surface font-label text-label-sm">
              Cancelar
            </button>
            <button type="submit" className="px-3.5 py-1.5 rounded bg-primary text-on-primary hover:opacity-90 font-label text-label-sm">
              Criar projeto
            </button>
          </div>
        </form>
      )}

      {/* Search Bar & Action Card (+ Nova oferta) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-stretch">
        <div className="lg:col-span-7 bg-surface-container border border-outline-variant rounded-md p-gutter-md flex flex-col justify-center gap-2">
          <label htmlFor="offers-search-input" className="font-mono text-mono-sm text-on-surface-variant uppercase">
            Pesquisar no catálogo
          </label>
          <div className="relative flex items-center">
            <span
              className="material-symbols-outlined text-[18px] text-on-surface-variant absolute left-3 pointer-events-none"
              aria-hidden="true"
            >
              search
            </span>
            <input
              id="offers-search-input"
              type="search"
              value={searchQuery}
              onChange={(e) => onChangeSearchQuery(e.target.value)}
              placeholder="Buscar por nome, nicho ou promessa da oferta…"
              className="w-full rounded bg-surface-container-low border border-outline-variant pl-9 pr-3 py-2.5 text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:outline-none"
            />
          </div>
        </div>

        {/* + Nova oferta Action Card */}
        <button
          type="button"
          onClick={onOpenNewOffer}
          className="lg:col-span-5 text-left bg-surface-container border border-primary/60 hover:border-primary hover:bg-surface-container-high rounded-md p-gutter-md flex items-center justify-between gap-gutter-md transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded bg-primary text-on-primary flex items-center justify-center shrink-0 mt-0.5">
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                add
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="font-headline text-title-md text-on-surface">+ Nova oferta</span>
              <span className="font-body text-body-md text-on-surface-variant">
                Descreva com suas palavras, cole um criativo existente ou os dois. A IA constrói o resto.
              </span>
            </div>
          </div>
          <span
            className="material-symbols-outlined text-[20px] text-primary shrink-0"
            aria-hidden="true"
          >
            arrow_forward
          </span>
        </button>
      </section>

      {/* Status Filter Tabs with Counts */}
      <nav
        aria-label="Filtros por estado da oferta"
        className="flex flex-wrap items-center gap-1.5 pb-1 border-b border-outline-variant"
      >
        {FILTER_TABS.map((tab) => {
          const isActive = activeFilter === tab;
          const count = statusCounts[tab] || 0;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => onChangeFilter(tab)}
              aria-pressed={isActive}
              className={`inline-flex items-center gap-2 px-3 py-2 rounded-sm border font-label text-label-sm transition-colors ${
                isActive
                  ? 'bg-primary border-primary text-on-primary'
                  : 'bg-surface-container border-outline-variant text-on-surface-variant hover:text-on-surface hover:border-outline'
              }`}
            >
              <span>{tab}</span>
              <span
                className={`font-mono text-[11px] px-1.5 py-0.2 rounded-sm tabular-nums ${
                  isActive
                    ? 'bg-surface/20 text-on-primary'
                    : 'bg-surface-container-high text-on-surface'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Offers Grid or Empty State */}
      {filteredOffers.length === 0 ? (
        <section className="rounded-md border border-dashed border-outline bg-surface-container-low p-gutter-xl text-center flex flex-col items-center gap-gutter-md">
          <div className="w-12 h-12 rounded-full bg-surface-container-high border border-outline-variant flex items-center justify-center">
            <span className="material-symbols-outlined text-[24px] text-on-surface-variant">
              inventory_2
            </span>
          </div>
          <div className="flex flex-col gap-1 max-w-md">
            <h2 className="font-headline text-headline-md text-on-surface">
              Nenhuma oferta encontrada neste filtro
            </h2>
            <p className="font-body text-body-md text-on-surface-variant">
              {searchQuery.trim()
                ? `Sem resultados para "${searchQuery.trim()}" em "${activeFilter}".`
                : `Ainda não existem ofertas no estado "${activeFilter}".`}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {(activeFilter !== 'Todas' || searchQuery.trim() !== '') && (
              <button
                type="button"
                onClick={() => {
                  onChangeFilter('Todas');
                  onChangeSearchQuery('');
                }}
                className="px-4 py-2 rounded bg-surface-container border border-outline-variant hover:border-outline font-label text-label-lg text-on-surface"
              >
                Mostrar todas ({offers.length})
              </button>
            )}
            <button
              type="button"
              onClick={onOpenNewOffer}
              className="px-4 py-2 rounded bg-primary text-on-primary hover:opacity-90 font-label text-label-lg"
            >
              + Nova oferta
            </button>
          </div>
        </section>
      ) : (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md">
          {filteredOffers.map((offer) => {
            const isEditing = editingId === offer.id && editForm;
            return (
              <article
                key={offer.id}
                className="bg-surface-container border border-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md"
              >
                {isEditing && editForm ? (
                  <div className="flex flex-col gap-gutter-sm">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-mono-sm text-primary uppercase">
                        Editar oferta
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(null);
                          setEditForm(null);
                        }}
                        className="font-label text-label-sm text-on-surface-variant hover:text-on-surface"
                      >
                        Cancelar
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <label className="flex flex-col gap-1">
                        <span className="font-mono text-[11px] text-on-surface-variant">Nome</span>
                        <input
                          type="text"
                          value={editForm.name}
                          onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                          className="rounded bg-surface-container-low border border-outline-variant px-2.5 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="font-mono text-[11px] text-on-surface-variant">Nicho</span>
                        <input
                          type="text"
                          value={editForm.niche}
                          onChange={(e) => setEditForm({ ...editForm, niche: e.target.value })}
                          className="rounded bg-surface-container-low border border-outline-variant px-2.5 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <label className="flex flex-col gap-1">
                        <span className="font-mono text-[11px] text-on-surface-variant">País</span>
                        <select
                          value={editForm.countryCode}
                          onChange={(e) =>
                            setEditForm({ ...editForm, countryCode: e.target.value })
                          }
                          className="rounded bg-surface-container-low border border-outline-variant px-2.5 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
                        >
                          {INTERNATIONAL_MARKETS.map((m) => (
                            <option key={m.code} value={m.code}>
                              {m.flag} {m.name} ({m.currencyCode})
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="font-mono text-[11px] text-on-surface-variant">
                          Preço ({offer.currencySymbol})
                        </span>
                        <input
                          type="text"
                          value={editForm.priceInput}
                          onChange={(e) =>
                            setEditForm({ ...editForm, priceInput: e.target.value })
                          }
                          className="rounded bg-surface-container-low border border-outline-variant px-2.5 py-2 font-mono text-body-md text-on-surface focus:border-primary focus:outline-none"
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="font-mono text-[11px] text-on-surface-variant">Estado</span>
                        <select
                          value={editForm.status}
                          onChange={(e) =>
                            setEditForm({
                              ...editForm,
                              status: e.target.value as OfferLifecycleStatus,
                            })
                          }
                          className="rounded bg-surface-container-low border border-outline-variant px-2.5 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
                        >
                          {STATUS_OPTIONS.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <label className="flex flex-col gap-1">
                      <span className="font-mono text-[11px] text-on-surface-variant">Público</span>
                      <input
                        type="text"
                        value={editForm.targetAudience}
                        onChange={(e) =>
                          setEditForm({ ...editForm, targetAudience: e.target.value })
                        }
                        className="rounded bg-surface-container-low border border-outline-variant px-2.5 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="font-mono text-[11px] text-on-surface-variant">Promessa</span>
                      <textarea
                        rows={2}
                        value={editForm.promise}
                        onChange={(e) => setEditForm({ ...editForm, promise: e.target.value })}
                        className="rounded bg-surface-container-low border border-outline-variant px-2.5 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="font-mono text-[11px] text-on-surface-variant">Mecanismo</span>
                      <input
                        type="text"
                        value={editForm.mechanism}
                        onChange={(e) => setEditForm({ ...editForm, mechanism: e.target.value })}
                        className="rounded bg-surface-container-low border border-outline-variant px-2.5 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
                      />
                    </label>

                    {editForm.status === 'Avisos' && (
                      <label className="flex flex-col gap-1">
                        <span className="font-mono text-[11px] text-primary">Nota de aviso</span>
                        <input
                          type="text"
                          value={editForm.statusNotice}
                          onChange={(e) =>
                            setEditForm({ ...editForm, statusNotice: e.target.value })
                          }
                          placeholder="Descreva o aviso pendente..."
                          className="rounded bg-surface-container-low border border-primary/50 px-2.5 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
                        />
                      </label>
                    )}

                    <div className="flex justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => handleSaveInlineEdit(offer)}
                        className="px-4 py-2 rounded bg-primary text-on-primary font-label text-label-sm"
                      >
                        Guardar alterações
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-col gap-gutter-sm">
                      {/* Top Meta Row */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-mono-sm text-primary">{offer.niche}</span>
                          <span className="text-outline">·</span>
                          <span className="font-mono text-mono-sm text-on-surface-variant">
                            {offer.countryFlag} {offer.countryName} · {offer.currencyCode}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <span
                            className={`font-label text-label-sm px-2 py-0.5 rounded-sm border ${getStatusBadgeClasses(
                              offer.status
                            )}`}
                          >
                            {offer.status}
                          </span>
                          <span className="font-mono text-mono-md text-positive tabular-nums">
                            {offer.priceDisplay}
                          </span>
                        </div>
                      </div>

                      {/* Title & Origin */}
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-headline text-headline-md text-on-surface">
                          {offer.name}
                        </h2>
                        <span className="font-mono text-[11px] px-2 py-0.5 rounded-sm bg-surface-container-low border border-outline-variant text-on-surface-variant">
                          {offer.origin.label}
                        </span>
                        {offer.isDemoExample && (
                          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-sm bg-surface-container-high text-on-surface-variant">
                            Exemplo
                          </span>
                        )}
                      </div>

                      {/* Warning Notice when status === 'Avisos' */}
                      {offer.status === 'Avisos' && offer.statusNotice && (
                        <div className="rounded bg-primary-container/60 border border-primary/50 px-3 py-2 flex items-start gap-2 text-[12px] text-on-primary-container">
                          <span className="material-symbols-outlined text-[16px] text-primary shrink-0 mt-0.5">
                            warning
                          </span>
                          <span>{offer.statusNotice}</span>
                        </div>
                      )}

                      {/* Core Offer Properties */}
                      <div className="p-3 rounded bg-surface-container-low border border-outline-variant flex flex-col gap-1.5 text-body-md">
                        <div>
                          <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                            Público:{' '}
                          </span>
                          <span className="text-on-surface">{offer.targetAudience}</span>
                        </div>
                        <div>
                          <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                            Promessa:{' '}
                          </span>
                          <span className="text-on-surface">{offer.promise}</span>
                        </div>
                        <div>
                          <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                            Mecanismo:{' '}
                          </span>
                          <span className="text-on-surface">{offer.mechanism}</span>
                        </div>
                      </div>

                      {/* Dates & Variations Metadata */}
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-on-surface-variant">
                        <span>Criada: {formatPtDate(offer.createdAt)}</span>
                        <span>Alterada: {formatPtDate(offer.updatedAt)}</span>
                      </div>
                    </div>

                    {/* Footer Actions: Status Switch, Edit, Duplicate, Continue Construction */}
                    <footer className="pt-gutter-md border-t border-outline-variant flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <select
                          aria-label={`Mudar estado de ${offer.name}`}
                          value={offer.status}
                          onChange={(e) =>
                            onChangeOfferStatus(offer.id, e.target.value as OfferLifecycleStatus)
                          }
                          className="px-2.5 py-1.5 rounded bg-surface-container-low border border-outline-variant text-on-surface font-label text-label-sm focus:border-primary focus:outline-none"
                        >
                          {STATUS_OPTIONS.map((st) => (
                            <option key={st} value={st}>
                              Estado: {st}
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          onClick={() => handleStartInlineEdit(offer)}
                          className="px-3 py-1.5 rounded bg-surface-container-low border border-outline-variant hover:border-outline text-on-surface font-label text-label-sm transition-colors"
                        >
                          Editar
                        </button>

                        <button
                          type="button"
                          onClick={() => onDuplicateOffer(offer)}
                          className="px-3 py-1.5 rounded bg-surface-container-low border border-outline-variant hover:border-outline text-on-surface font-label text-label-sm transition-colors"
                        >
                          Duplicar
                        </button>

                        <button
                          type="button"
                          onClick={() => onOpenProject(offer)}
                          className="px-3 py-1.5 rounded bg-surface-container-low border border-primary/60 hover:border-primary text-on-surface font-label text-label-sm transition-colors inline-flex items-center gap-1"
                        >
                          <span className="material-symbols-outlined text-[15px] text-primary" aria-hidden="true">assignment</span>
                          {offer.workspace ? `Projeto · briefing ${briefingProgress(offer.workspace.briefing).pct}%` : 'Abrir projeto'}
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => onContinueOffer(offer)}
                        className="px-3.5 py-1.5 rounded bg-primary text-on-primary hover:opacity-90 font-label text-label-sm transition-opacity inline-flex items-center gap-1.5 ml-auto"
                      >
                        <span>Continuar construção</span>
                        <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                          arrow_forward
                        </span>
                      </button>
                    </footer>
                  </>
                )}
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
};
