import React, { useState } from 'react';
import type { WatchedOffer } from '../../types/radar';
import {
  STATUS_LABEL,
  discoveredAt,
  normalizeOfferUrl,
  offerLanguage,
  offerStatus,
  verifiedAds,
  type OfferStatus,
} from '../../lib/mining/library';

const STATUS_TONE: Record<OfferStatus, string> = {
  demo: 'bg-surface-container-high text-on-surface-variant border-outline-variant',
  url: 'bg-surface-container-high text-on-surface border-outline',
  'url-ai': 'bg-primary/15 text-primary border-primary/40',
  ads: 'bg-positive-container text-positive border-positive/40',
};

export const fmtDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' }) : null;

/** Imagem da oferta; se falhar ou não existir, mostra um marcador neutro (nunca uma imagem inventada). */
export function OfferImage({ offer, className = '' }: { offer: WatchedOffer; className?: string }) {
  const [failed, setFailed] = useState(false);
  const host = normalizeOfferUrl(offer.url).split('/')[0];
  if (!offer.imageUrl || failed) {
    return (
      <div className={`flex flex-col items-center justify-center gap-1 bg-surface-container-high text-on-surface-variant ${className}`}>
        <span className="material-symbols-outlined text-[28px]" aria-hidden="true">image_not_supported</span>
        <span className="font-mono text-mono-sm truncate max-w-[90%]">{host || 'sem imagem'}</span>
      </div>
    );
  }
  return (
    <img
      src={offer.imageUrl}
      alt={offer.imageAlt || offer.title}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover bg-surface-container-high ${className}`}
    />
  );
}

export function StatusChip({ offer }: { offer: WatchedOffer }) {
  const s = offerStatus(offer);
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-sm border font-mono text-mono-sm ${STATUS_TONE[s]}`}>
      {STATUS_LABEL[s]}
    </span>
  );
}

export interface OfferCardActions {
  onOpen: (offer: WatchedOffer) => void;
  onToggleWatch: (offerId: string) => void;
  onAnalyze: (offer: WatchedOffer) => void;
  onBuild: (offer: WatchedOffer) => void;
  onToggleCompare: (offerId: string) => void;
  isCompared: (offerId: string) => boolean;
  compareFull: boolean;
  busy: boolean;
}

/** Pode ser analisada com a leitura real: oferta real com página http própria. */
export const canAnalyze = (o: WatchedOffer) => o.isFictionalDemo === false && !!normalizeOfferUrl(o.url);

export function OfferCard({ offer, actions, compact = false }: { offer: WatchedOffer; actions: OfferCardActions; compact?: boolean }) {
  const ads = verifiedAds(offer);
  const lang = offerLanguage(offer);
  const found = fmtDate(discoveredAt(offer));
  const compared = actions.isCompared(offer.id);
  const iconBtn =
    'w-9 h-9 rounded flex items-center justify-center border border-outline-variant bg-surface-container-low hover:border-outline text-on-surface disabled:opacity-40 disabled:cursor-not-allowed transition-colors';

  return (
    <article
      className={`group flex flex-col bg-surface-container border rounded-md overflow-hidden transition-colors ${
        compared ? 'border-primary' : 'border-outline-variant hover:border-outline'
      } ${compact ? 'w-[260px] sm:w-[280px] shrink-0 snap-start' : ''}`}
    >
      <button type="button" onClick={() => actions.onOpen(offer)} className="relative text-left" aria-label={`Abrir detalhes de ${offer.title}`}>
        <OfferImage offer={offer} className="w-full aspect-[16/9]" />
        <span className="absolute top-2 left-2"><StatusChip offer={offer} /></span>
        {offer.isWatched && (
          <span className="absolute top-2 right-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-surface/90 text-positive font-label text-label-sm">
            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">bookmark_added</span>Guardada
          </span>
        )}
      </button>

      <div className="p-gutter-md flex flex-col gap-2 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-mono-sm text-on-surface-variant">
          <span className="text-primary truncate max-w-[60%]">{offer.niche}</span>
          <span aria-hidden="true">·</span>
          <span>{offer.countryName || offer.countryCode}</span>
          {lang && (<><span aria-hidden="true">·</span><span>{lang.toUpperCase()}</span></>)}
        </div>
        <button type="button" onClick={() => actions.onOpen(offer)} className="text-left">
          <h3 className="font-headline text-title-md text-on-surface line-clamp-2 group-hover:underline">{offer.title}</h3>
        </button>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-mono-sm">
          <span className="text-on-surface tabular-nums">{offer.priceNumericEur > 0 ? offer.priceDisplay : 'Preço não visível'}</span>
          {offer.platform && <span className="text-on-surface-variant">{offer.platform}</span>}
        </div>
        {ads ? (
          <p className="font-mono text-mono-sm text-positive" title={`Contado em ${ads.sample} anúncios observados na Meta Ad Library`}>
            {ads.activeAds} anúncios ativos · {ads.daysRunning} dias no ar · verificado
          </p>
        ) : (
          !compact && <p className="font-mono text-mono-sm text-on-surface-variant">Sem dados de anúncios recolhidos</p>
        )}
        {(offer.collections?.length ?? 0) > 0 && (
          <div className="flex flex-wrap gap-1">
            {offer.collections!.map((c) => (
              <span key={c} className="px-1.5 py-0.5 rounded-sm bg-surface-container-high font-label text-label-sm text-on-surface-variant">{c}</span>
            ))}
          </div>
        )}
        <p className="mt-auto font-mono text-mono-sm text-on-surface-variant truncate" title={offer.source}>
          {found ? `Descoberta ${found}` : 'Exemplo do catálogo'}
          {offer.source ? ` · ${offer.source}` : ''}
        </p>
      </div>

      <div className="px-gutter-md pb-gutter-md flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => actions.onToggleWatch(offer.id)}
          className={iconBtn}
          aria-pressed={offer.isWatched}
          aria-label={offer.isWatched ? 'Remover dos guardados' : 'Guardar oferta'}
          title={offer.isWatched ? 'Remover dos guardados' : 'Guardar oferta'}
        >
          <span className={`material-symbols-outlined text-[18px] ${offer.isWatched ? 'text-positive' : ''}`} aria-hidden="true">
            {offer.isWatched ? 'bookmark_added' : 'bookmark_add'}
          </span>
        </button>
        <button
          type="button"
          onClick={() => actions.onAnalyze(offer)}
          disabled={!canAnalyze(offer) || actions.busy}
          className={iconBtn}
          aria-label="Analisar com IA"
          title={canAnalyze(offer) ? 'Analisar a página com IA (leitura real)' : 'Exemplo fictício: não tem página real para analisar'}
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">travel_explore</span>
        </button>
        <label
          className={`${iconBtn} relative cursor-pointer ${!compared && actions.compareFull ? 'opacity-40 cursor-not-allowed' : ''}`}
          title={compared ? 'Retirar da comparação' : actions.compareFull ? 'Máximo de 3 ofertas na comparação' : 'Comparar'}
        >
          <input
            type="checkbox"
            className="sr-only"
            checked={compared}
            disabled={!compared && actions.compareFull}
            onChange={() => actions.onToggleCompare(offer.id)}
            aria-label="Selecionar para comparar"
          />
          <span className={`material-symbols-outlined text-[18px] ${compared ? 'text-primary' : ''}`} aria-hidden="true">compare_arrows</span>
        </label>
        <button
          type="button"
          onClick={() => actions.onBuild(offer)}
          className="ml-auto h-9 px-3 rounded bg-primary text-on-primary hover:opacity-90 font-label text-label-sm inline-flex items-center gap-1 transition-opacity"
          title="Criar uma oferta própria inspirada nesta oportunidade"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">auto_awesome</span>
          Criar oferta
        </button>
      </div>
    </article>
  );
}
