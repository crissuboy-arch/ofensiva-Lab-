import React from 'react';
import { WatchedOffer } from '../../types/radar';
import { ResilientImage } from '../ResilientImage';

interface OfferDetailModalProps {
  offer: WatchedOffer | null;
  onClose: () => void;
  onToggleWatch: (offerId: string) => void;
  onCloneToConception: (offer: WatchedOffer) => void;
}

export const OfferDetailModal: React.FC<OfferDetailModalProps> = ({
  offer,
  onClose,
  onToggleWatch,
  onCloneToConception,
}) => {
  if (!offer) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-surface/80 p-gutter-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="offer-modal-title"
    >
      <div className="w-full max-w-2xl bg-surface-container border border-outline-variant rounded-md overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
        <header className="flex items-center justify-between px-gutter-lg py-gutter-md border-b border-outline-variant bg-surface-container-low">
          <div className="flex flex-col">
            <span className="font-mono text-mono-sm text-primary uppercase">
              {offer.niche} · {offer.priceDisplay}
            </span>
            <h2 id="offer-modal-title" className="font-headline text-headline-md text-on-surface">
              {offer.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar detalhes da oferta"
            className="w-8 h-8 rounded flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </header>

        <div className="p-gutter-lg overflow-y-auto flex flex-col gap-gutter-lg">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-gutter-md items-stretch">
            <div className="sm:col-span-5 rounded overflow-hidden border border-outline-variant">
              <ResilientImage
                src={offer.imageUrl}
                alt={offer.imageAlt}
                fallbackIcon="analytics"
                fallbackLabel={offer.niche}
                className="w-full h-40 sm:h-full object-cover"
              />
            </div>

            <div className="sm:col-span-7 flex flex-col justify-between gap-gutter-sm">
              <div className="grid grid-cols-2 gap-gutter-sm">
                <div className="p-3 rounded bg-surface-container-low border border-outline-variant">
                  <span className="font-label text-label-sm text-on-surface-variant">
                    Anúncios ativos
                  </span>
                  <p className="font-headline text-headline-md text-positive tabular-nums mt-0.5">
                    {offer.activeAds}
                  </p>
                </div>
                <div className="p-3 rounded bg-surface-container-low border border-outline-variant">
                  <span className="font-label text-label-sm text-on-surface-variant">
                    Tempo no ar
                  </span>
                  <p className="font-headline text-headline-md text-on-surface tabular-nums mt-0.5">
                    {offer.daysRunning} dias
                  </p>
                </div>
              </div>

              <div className="p-3 rounded bg-surface-container-low border border-outline-variant">
                <span className="font-label text-label-sm text-on-surface-variant">
                  URL de destino
                </span>
                <p className="font-mono text-mono-sm text-on-surface truncate mt-0.5">{offer.url}</p>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-gutter-md">
            <div className="p-gutter-md rounded bg-surface-container-low border border-outline-variant flex flex-col gap-1">
              <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                Promessa extraída
              </span>
              <p className="font-body text-body-lg text-on-surface">{offer.promise}</p>
            </div>

            <div className="p-gutter-md rounded bg-surface-container-low border border-outline-variant flex flex-col gap-1">
              <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                Mecanismo único detetado
              </span>
              <p className="font-body text-body-md text-on-surface">{offer.mechanism}</p>
            </div>

            <div className="p-gutter-md rounded bg-surface-container-low border border-outline-variant flex flex-col gap-1">
              <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                Gancho principal de anúncio
              </span>
              <p className="font-body text-body-md text-on-surface">&ldquo;{offer.adHook}&rdquo;</p>
            </div>

            <div className="flex flex-col gap-gutter-sm">
              <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                Arquitetura do funil
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                {offer.funnelSteps.map((step, index) => (
                  <div
                    key={index}
                    className="flex items-center gap-gutter-sm p-2.5 rounded bg-surface-container-low border border-outline-variant"
                  >
                    <span className="font-mono text-mono-sm text-primary tabular-nums">
                      0{index + 1}
                    </span>
                    <span className="font-body text-body-md text-on-surface">{step}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <footer className="px-gutter-lg py-gutter-md border-t border-outline-variant bg-surface-container-low flex flex-wrap items-center justify-between gap-gutter-sm">
          <button
            type="button"
            onClick={() => onToggleWatch(offer.id)}
            className="inline-flex items-center gap-gutter-xs px-4 py-2 rounded bg-surface-container border border-outline-variant text-on-surface hover:bg-surface-container-high font-label text-label-lg transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]">
              {offer.isWatched ? 'visibility_off' : 'visibility'}
            </span>
            <span>{offer.isWatched ? 'Remover observação' : 'Adicionar à observação'}</span>
          </button>

          <button
            type="button"
            onClick={() => onCloneToConception(offer)}
            className="inline-flex items-center gap-gutter-xs px-4 py-2 rounded bg-primary text-on-primary hover:opacity-90 font-label text-label-lg transition-opacity"
          >
            <span className="material-symbols-outlined text-[18px]">psychology</span>
            <span>Gerar concepção diferenciada</span>
          </button>
        </footer>
      </div>
    </div>
  );
};
