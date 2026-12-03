import React, { useMemo, useState } from 'react';
import { SeasonalOpportunity, WatchedOffer } from '../../types/radar';
import { ResilientImage } from '../ResilientImage';

interface CalendarViewProps {
  opportunities: SeasonalOpportunity[];
  onStartNicheMining: (niche: string) => void;
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  opportunities,
  onStartNicheMining,
}) => {
  const [quarterFilter, setQuarterFilter] = useState<'ALL' | 'Q4' | 'Q1' | 'Q2'>('ALL');

  const filtered = useMemo(() => {
    if (quarterFilter === 'ALL') return opportunities;
    return opportunities.filter((item) => item.quarter === quarterFilter);
  }, [opportunities, quarterFilter]);

  return (
    <div className="flex flex-col gap-gutter-xl">
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs max-w-2xl">
          <span className="font-mono text-mono-sm text-on-surface-variant uppercase tracking-wider">
            Planeamento Sazonal · Janelas de Procura
          </span>
          <h1 className="font-headline text-display-lg-mobile lg:text-headline-lg text-on-surface">
            Calendário Sazonal de Oportunidades
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Antecipe picos de intenção de compra em produtos Low Ticket antes da saturação dos leilões.
          </p>
        </div>

        <div className="inline-flex items-center bg-surface-container border border-outline-variant rounded p-0.5 self-start shrink-0">
          {(['ALL', 'Q4', 'Q1', 'Q2'] as const).map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => setQuarterFilter(q)}
              className={`px-3 py-1.5 rounded-sm font-label text-label-sm whitespace-nowrap transition-colors ${
                quarterFilter === q
                  ? 'bg-surface-container-high text-on-surface'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {q === 'ALL' ? 'Todos' : q}
            </button>
          ))}
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-gutter-md items-stretch">
        {filtered.map((item) => (
          <article
            key={item.id}
            className="h-full bg-surface-container border border-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md"
          >
            <div className="flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between gap-gutter-sm">
                <span
                  className={`font-mono text-mono-sm ${
                    item.badgeTone === 'positive' ? 'text-primary' : 'text-on-surface-variant'
                  }`}
                >
                  {item.dateLabel} · {item.countdownLabel}
                </span>
                <span
                  className={`font-label text-label-sm px-2 py-0.5 rounded-sm ${
                    item.badgeTone === 'positive'
                      ? 'text-positive bg-positive-container'
                      : 'text-on-surface-variant bg-surface-container-high'
                  }`}
                >
                  {item.badgeLabel}
                </span>
              </div>

              <h2 className="font-headline text-headline-md text-on-surface">{item.title}</h2>
              <p className="font-body text-body-md text-on-surface-variant">
                Nicho sugerido: <span className="text-on-surface">{item.suggestedNiche}</span>
              </p>
              <p className="font-body text-body-md text-on-surface-variant">{item.angleIdea}</p>
            </div>

            <div className="pt-gutter-md border-t border-outline-variant flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between font-mono text-mono-sm">
                <span className="text-on-surface-variant">Índice de procura</span>
                <span className="text-positive tabular-nums">{item.demandIndex}/100</span>
              </div>
              <div className="flex items-center justify-between font-mono text-mono-sm">
                <span className="text-on-surface-variant">Ticket recomendado</span>
                <span className="text-on-surface tabular-nums">{item.recommendedTicket}</span>
              </div>
              <button
                type="button"
                onClick={() => onStartNicheMining(item.suggestedNiche)}
                className="mt-1 w-full inline-flex items-center justify-center gap-gutter-xs px-3 py-2 rounded bg-surface-container-high border border-outline-variant hover:border-outline text-on-surface font-label text-label-lg transition-colors"
              >
                <span className="material-symbols-outlined text-[18px] text-primary">
                  manage_search
                </span>
                <span>Minerar este nicho</span>
              </button>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
};

interface MiningViewProps {
  offers: WatchedOffer[];
  onSelectOffer: (offer: WatchedOffer) => void;
  onToggleWatch: (offerId: string) => void;
  onOpenNewMining: () => void;
  onOpenUrlAnalyzer: () => void;
}

export const MiningView: React.FC<MiningViewProps> = ({
  offers,
  onSelectOffer,
  onToggleWatch,
  onOpenNewMining,
  onOpenUrlAnalyzer,
}) => {
  const [nicheFilter, setNicheFilter] = useState<string>('Todos');
  const [onlyHot, setOnlyHot] = useState(false);

  const niches = useMemo(() => {
    const unique = Array.from(new Set(offers.map((o) => o.niche)));
    return ['Todos', ...unique];
  }, [offers]);

  const filteredOffers = useMemo(() => {
    return offers.filter((offer) => {
      if (nicheFilter !== 'Todos' && offer.niche !== nicheFilter) return false;
      if (onlyHot && !offer.isHot) return false;
      return true;
    });
  }, [offers, nicheFilter, onlyHot]);

  return (
    <div className="flex flex-col gap-gutter-xl">
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs max-w-2xl">
          <span className="font-mono text-mono-sm text-on-surface-variant uppercase tracking-wider">
            Ad Library Intelligence · Descoberta Ativa
          </span>
          <h1 className="font-headline text-display-lg-mobile lg:text-headline-lg text-on-surface">
            Mineração de Ofertas
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Monitore produtos digitais com anúncios ativos em escala, extraia promessas e guarde referências.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
          <button
            type="button"
            onClick={onOpenUrlAnalyzer}
            className="inline-flex items-center gap-gutter-xs px-4 py-2.5 rounded bg-surface-container border border-outline-variant hover:border-outline text-on-surface font-label text-label-lg transition-colors"
          >
            <span className="material-symbols-outlined text-[18px] text-primary">link</span>
            <span>Analisar URL</span>
          </button>
          <button
            type="button"
            onClick={onOpenNewMining}
            className="inline-flex items-center gap-gutter-xs px-4 py-2.5 rounded bg-primary text-on-primary hover:opacity-90 font-label text-label-lg transition-opacity"
          >
            <span>+ Nova mineração</span>
          </button>
        </div>
      </section>

      {/* Filter Toolbar */}
      <section className="flex flex-wrap items-center justify-between gap-gutter-md bg-surface-container border border-outline-variant rounded-md p-gutter-md">
        <div className="flex flex-wrap items-center gap-gutter-xs">
          {niches.map((niche) => (
            <button
              key={niche}
              type="button"
              onClick={() => setNicheFilter(niche)}
              className={`px-3 py-1.5 rounded-sm font-label text-label-sm whitespace-nowrap transition-colors ${
                nicheFilter === niche
                  ? 'bg-surface-container-high text-on-surface border border-outline-variant'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {niche}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setOnlyHot((prev) => !prev)}
          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-sm border font-label text-label-sm transition-colors ${
            onlyHot
              ? 'bg-positive-container border-positive text-positive'
              : 'bg-surface-container-low border-outline-variant text-on-surface-variant hover:text-on-surface'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${onlyHot ? 'bg-positive' : 'bg-outline'}`}
            aria-hidden="true"
          />
          <span>Em aceleração (50+ anúncios)</span>
        </button>
      </section>

      {/* Offers Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-gutter-md items-stretch">
        {filteredOffers.map((offer) => (
          <article
            key={offer.id}
            className="h-full bg-surface-container border border-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-gutter-md"
          >
            <div className="flex flex-col gap-gutter-sm">
              <div className="relative overflow-hidden rounded border border-outline-variant">
                <ResilientImage
                  src={offer.imageUrl}
                  alt={offer.imageAlt}
                  fallbackIcon="analytics"
                  fallbackLabel={offer.niche}
                  className="w-full h-36 object-cover"
                />
                <span className="absolute top-2 left-2 font-mono text-mono-sm bg-surface/90 text-on-surface px-2 py-0.5 rounded-sm border border-outline-variant">
                  {offer.priceDisplay}
                </span>
              </div>

              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-label text-label-sm text-on-surface-variant">
                    {offer.niche}
                  </span>
                  <h2 className="font-title text-title-md text-on-surface">{offer.title}</h2>
                </div>
              </div>

              <p className="font-body text-body-md text-on-surface-variant">{offer.promise}</p>
            </div>

            <div className="pt-gutter-sm border-t border-outline-variant flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      offer.isHot ? 'bg-positive' : 'bg-outline'
                    }`}
                  />
                  <span className="font-mono text-mono-sm text-on-surface tabular-nums">
                    {offer.activeAds} anúncios ativos
                  </span>
                </div>
                <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                  {offer.daysRunning}d no ar
                </span>
              </div>

              <div className="flex items-center gap-gutter-sm">
                <button
                  type="button"
                  onClick={() => onSelectOffer(offer)}
                  className="flex-1 px-3 py-1.5 rounded bg-surface-container-high border border-outline-variant hover:border-outline text-on-surface font-label text-label-sm transition-colors"
                >
                  Inspecionar funil
                </button>
                <button
                  type="button"
                  onClick={() => onToggleWatch(offer.id)}
                  className={`px-3 py-1.5 rounded border font-label text-label-sm transition-colors ${
                    offer.isWatched
                      ? 'bg-positive-container border-positive/40 text-positive'
                      : 'bg-surface-container-low border-outline-variant text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {offer.isWatched ? 'Monitorizada' : 'Observar'}
                </button>
              </div>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
};
