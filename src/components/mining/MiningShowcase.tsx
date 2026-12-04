import React from 'react';
import type { WatchedOffer } from '../../types/radar';
import { TREND_MIN_REAL_OFFERS, verifiedAds, type Showcase } from '../../lib/mining/library';
import { OfferCard, OfferImage, StatusChip, fmtDate, type OfferCardActions } from './OfferCard';

function Row({
  title,
  hint,
  offers,
  actions,
  empty,
  onSeeAll,
}: {
  title: string;
  hint?: string;
  offers: WatchedOffer[];
  actions: OfferCardActions;
  empty: string;
  onSeeAll?: () => void;
}) {
  return (
    <section className="flex flex-col gap-gutter-sm" aria-label={title}>
      <header className="flex items-end justify-between gap-2">
        <div>
          <h2 className="font-headline text-headline-md text-on-surface">{title}</h2>
          {hint && <p className="font-body text-body-md text-on-surface-variant">{hint}</p>}
        </div>
        {onSeeAll && offers.length > 0 && (
          <button type="button" onClick={onSeeAll} className="font-label text-label-sm text-primary hover:underline whitespace-nowrap">
            Ver todas →
          </button>
        )}
      </header>
      {offers.length ? (
        <div className="flex gap-gutter-md overflow-x-auto snap-x snap-mandatory pb-2 -mx-1 px-1">
          {offers.map((o) => (
            <OfferCard key={o.id} offer={o} actions={actions} compact />
          ))}
        </div>
      ) : (
        <p className="rounded-md border border-dashed border-outline-variant p-gutter-md font-body text-body-md text-on-surface-variant">
          {empty}
        </p>
      )}
    </section>
  );
}

export function MiningShowcase({
  showcase,
  actions,
  onPickNiche,
  onSeeAll,
}: {
  showcase: Showcase;
  actions: OfferCardActions;
  onPickNiche: (niche: string) => void;
  onSeeAll: (preset: 'recent' | 'saved' | 'analyzed' | 'ads') => void;
}) {
  const f = showcase.featured;
  const fAds = f ? verifiedAds(f) : null;
  return (
    <div className="flex flex-col gap-gutter-xl">
      {f && (
        <section
          aria-label="Destaque"
          className="grid grid-cols-1 md:grid-cols-5 bg-surface-container border border-outline-variant rounded-md overflow-hidden"
        >
          <button type="button" onClick={() => actions.onOpen(f)} className="md:col-span-3 relative" aria-label={`Abrir ${f.title}`}>
            <OfferImage offer={f} className="w-full h-56 md:h-full min-h-[14rem]" />
          </button>
          <div className="md:col-span-2 p-gutter-lg flex flex-col gap-gutter-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-mono-sm text-on-surface-variant uppercase">Em destaque</span>
              <StatusChip offer={f} />
            </div>
            <h2 className="font-headline text-headline-lg text-on-surface">{f.title}</h2>
            <p className="font-mono text-mono-sm text-primary">
              {f.niche} · {f.countryName || f.countryCode} · {f.priceNumericEur > 0 ? f.priceDisplay : 'Preço não visível'}
            </p>
            <p className="font-body text-body-md text-on-surface-variant line-clamp-3">{f.promise}</p>
            {fAds && (
              <p className="font-mono text-mono-sm text-positive">
                {fAds.activeAds} anúncios ativos · {fAds.daysRunning} dias no ar · verificado na Meta Ad Library
              </p>
            )}
            {f.isFictionalDemo !== false && (
              <p className="font-body text-body-md text-on-surface-variant">
                Ainda não há ofertas reais na biblioteca. Analise um URL ou pesquise anúncios para a encher com dados reais.
              </p>
            )}
            <div className="mt-auto flex flex-wrap gap-gutter-sm pt-gutter-sm">
              <button type="button" onClick={() => actions.onOpen(f)} className="px-4 py-2 rounded bg-surface-container-high border border-outline-variant hover:border-outline text-on-surface font-label text-label-lg">
                Ver detalhes
              </button>
              <button type="button" onClick={() => actions.onBuild(f)} className="px-4 py-2 rounded bg-primary text-on-primary hover:opacity-90 font-label text-label-lg">
                Construir minha oferta
              </button>
            </div>
          </div>
        </section>
      )}

      <Row
        title="Ofertas recentes"
        hint={showcase.recentAreDemo ? 'Exemplos fictícios, até existirem ofertas reais na sua biblioteca.' : 'Descobertas reais, das mais recentes para as mais antigas.'}
        offers={showcase.recent}
        actions={actions}
        empty="Ainda não há ofertas."
        onSeeAll={() => onSeeAll('recent')}
      />
      <Row
        title="Minhas ofertas guardadas"
        offers={showcase.saved}
        actions={actions}
        empty="Ainda não guardou nenhuma oferta. Use o ícone de marcador num card para a guardar aqui."
        onSeeAll={() => onSeeAll('saved')}
      />
      <Row
        title="Ofertas analisadas"
        hint="Páginas lidas no servidor, com a interpretação da IA separada do que foi observado."
        offers={showcase.analyzed}
        actions={actions}
        empty='Ainda não analisou nenhuma página. Cole um URL em "URL de página de vendas" e clique em "Analisar URL".'
        onSeeAll={() => onSeeAll('analyzed')}
      />
      <Row
        title="Com anúncios reais na Meta"
        hint="Anúncios ativos e dias no ar contados na Meta Ad Library (amostra de cada pesquisa)."
        offers={showcase.withAds}
        actions={actions}
        empty='Ainda não há ofertas com anúncios verificados. Use "Pesquisar oportunidades" com uma palavra-chave (pede confirmação do custo).'
        onSeeAll={() => onSeeAll('ads')}
      />

      <section aria-label="Descobertas por nicho" className="flex flex-col gap-gutter-sm">
        <h2 className="font-headline text-headline-md text-on-surface">Descobertas por nicho</h2>
        <div className="flex flex-wrap gap-gutter-sm">
          {showcase.byNiche.map((g) => (
            <button
              key={g.niche}
              type="button"
              onClick={() => onPickNiche(g.niche)}
              className="px-3 py-1.5 rounded-full border border-outline-variant bg-surface-container hover:border-primary font-label text-label-lg text-on-surface inline-flex items-center gap-2"
            >
              <span>{g.niche}</span>
              <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                {g.offers.length}
                {g.realCount > 0 ? ` · ${g.realCount} reais` : ' · exemplos'}
              </span>
            </button>
          ))}
        </div>
      </section>

      <section aria-label="Tendências e oportunidades" className="flex flex-col gap-gutter-sm">
        <h2 className="font-headline text-headline-md text-on-surface">Tendências e oportunidades</h2>
        {showcase.trends.length ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
            {showcase.trends.map((t) => (
              <button
                key={t.niche}
                type="button"
                onClick={() => onPickNiche(t.niche)}
                className="text-left bg-surface-container border border-outline-variant hover:border-primary rounded-md p-gutter-md flex flex-col gap-1"
              >
                <span className="font-headline text-title-md text-on-surface">{t.niche}</span>
                <span className="font-mono text-mono-sm text-on-surface-variant">
                  {t.realOffers} ofertas reais na sua biblioteca
                  {t.verifiedActiveAds !== null ? ` · ${t.verifiedActiveAds} anúncios ativos verificados` : ''}
                </span>
                {t.lastSeen && <span className="font-mono text-mono-sm text-on-surface-variant">Última descoberta {fmtDate(t.lastSeen)}</span>}
              </button>
            ))}
          </div>
        ) : (
          <p className="rounded-md border border-dashed border-outline-variant p-gutter-md font-body text-body-md text-on-surface-variant">
            As tendências só aparecem com dados reais suficientes: pelo menos {TREND_MIN_REAL_OFFERS} ofertas reais do mesmo nicho na sua biblioteca. Não são mostradas tendências estimadas.
          </p>
        )}
      </section>
    </div>
  );
}
