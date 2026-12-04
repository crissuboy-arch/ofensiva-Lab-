import React, { useEffect } from 'react';
import type { WatchedOffer } from '../../types/radar';
import { STATUS_LABEL, discoveredAt, offerLanguage, offerStatus, verifiedAds } from '../../lib/mining/library';
import { fmtDate } from './OfferCard';

const ROWS: { label: string; value: (o: WatchedOffer) => string }[] = [
  { label: 'Origem dos dados', value: (o) => STATUS_LABEL[offerStatus(o)] },
  { label: 'Nicho', value: (o) => o.niche },
  { label: 'País · idioma', value: (o) => `${o.countryName || o.countryCode}${offerLanguage(o) ? ` · ${offerLanguage(o)!.toUpperCase()}` : ''}` },
  { label: 'Preço', value: (o) => (o.priceNumericEur > 0 ? o.priceDisplay : 'Não visível') },
  { label: 'Plataforma', value: (o) => o.platform ?? '—' },
  {
    label: 'Anúncios (verificados)',
    value: (o) => {
      const a = verifiedAds(o);
      return a ? `${a.activeAds} ativos · ${a.daysRunning} dias no ar` : 'Sem dados recolhidos';
    },
  },
  { label: 'Público-alvo', value: (o) => o.targetAudience || '—' },
  { label: 'Promessa', value: (o) => o.promise },
  { label: 'Mecanismo', value: (o) => o.mechanism },
  { label: 'Funil', value: (o) => o.funnelSteps.join(' → ') },
  { label: 'Fonte', value: (o) => o.source || 'Catálogo de exemplos' },
  { label: 'Descoberta', value: (o) => fmtDate(discoveredAt(o)) ?? '—' },
];

export function OfferCompareDialog({
  offers,
  onClose,
  onRemove,
  onOpen,
}: {
  offers: WatchedOffer[];
  onClose: () => void;
  onRemove: (offerId: string) => void;
  onOpen: (offer: WatchedOffer) => void;
}) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-gutter-md" role="dialog" aria-modal="true" aria-labelledby="compare-title">
      <button type="button" aria-label="Fechar comparação" onClick={onClose} className="absolute inset-0 bg-surface/80" />
      <div className="relative w-full max-w-5xl max-h-[90vh] overflow-auto bg-surface-container border border-outline-variant rounded-md shadow-2xl">
        <header className="sticky top-0 z-10 flex items-center justify-between gap-2 px-gutter-lg py-gutter-md bg-surface-container border-b border-outline-variant">
          <div>
            <h2 id="compare-title" className="font-headline text-headline-md text-on-surface">Comparar ofertas</h2>
            <p className="font-body text-body-md text-on-surface-variant">Só dados guardados de cada oferta. "Sem dados" quer dizer que não foi recolhido, não que é zero.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar" className="w-9 h-9 rounded flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high">
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </header>
        <table className="w-full min-w-[640px] border-collapse font-body text-body-md">
          <thead>
            <tr>
              <th scope="col" className="w-40" />
              {offers.map((o) => (
                <th key={o.id} scope="col" className="p-gutter-sm text-left align-top border-b border-outline-variant">
                  <button type="button" onClick={() => onOpen(o)} className="font-headline text-title-md text-on-surface hover:underline text-left">
                    {o.title}
                  </button>
                  <button type="button" onClick={() => onRemove(o.id)} className="block mt-1 font-label text-label-sm text-primary hover:underline">
                    Retirar
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.label} className="border-b border-outline-variant">
                <th scope="row" className="p-gutter-sm text-left align-top font-mono text-mono-sm text-on-surface-variant uppercase">
                  {r.label}
                </th>
                {offers.map((o) => (
                  <td key={o.id} className="p-gutter-sm align-top text-on-surface">{r.value(o)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
