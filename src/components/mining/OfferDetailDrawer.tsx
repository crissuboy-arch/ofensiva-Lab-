import React, { useEffect, useRef, useState } from 'react';
import type { MiningAnalysisEntry, WatchedOffer } from '../../types/radar';
import { IntelReportPanel } from './IntelReportPanel';
import { intelOf, offerFieldsFromIntel } from '../../lib/mining/report';
import { AdEvidencePanel } from '../views/AdEvidencePanel';
import { discoveredAt, offerLanguage, toggleCollection, updatedAt, verifiedAds, type OfferUserPatch } from '../../lib/mining/library';
import { OfferImage, StatusChip, canAnalyze, fmtDate } from './OfferCard';

const box = 'p-3 rounded bg-surface-container-low border border-outline-variant';
const label = 'font-mono text-mono-sm text-on-surface-variant uppercase';

export interface OfferDetailDrawerProps {
  offer: WatchedOffer;
  history: MiningAnalysisEntry[];
  collections: string[];
  busy: boolean;
  onClose: () => void;
  onToggleWatch: (offerId: string) => void;
  onAnalyze: (offer: WatchedOffer) => void;
  onAnalyzeLanding: (url: string) => void;
  onGenerateConception: (offer: WatchedOffer) => void;
  onCreateProduct: (offer: WatchedOffer) => void;
  onCreateProject?: (offer: WatchedOffer) => void;
  /** M8: abre o clonador de estrutura com o URL desta oferta. */
  onOpenCloner?: (offer: WatchedOffer) => void;
  onUpdateOffer: (offerId: string, patch: OfferUserPatch) => void;
}

export function OfferDetailDrawer({
  offer,
  history,
  collections,
  busy,
  onClose,
  onToggleWatch,
  onAnalyze,
  onAnalyzeLanding,
  onGenerateConception,
  onCreateProduct,
  onCreateProject,
  onOpenCloner,
  onUpdateOffer,
}: OfferDetailDrawerProps) {
  const [notes, setNotes] = useState(offer.notes ?? '');
  const [newCollection, setNewCollection] = useState('');
  const closeRef = useRef<HTMLButtonElement>(null);
  const isAi = !!offer.realAnalysis;
  const intel = intelOf(offer);
  const ads = verifiedAds(offer);
  const found = discoveredAt(offer);
  const updated = updatedAt(offer);
  const lang = offerLanguage(offer);

  // Notas: guardadas automaticamente pouco depois de parar de escrever.
  useEffect(() => setNotes(offer.notes ?? ''), [offer.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if ((offer.notes ?? '') === notes) return;
    const t = setTimeout(() => onUpdateOffer(offer.id, { notes: notes.trim() ? notes : undefined }), 600);
    return () => clearTimeout(t);
  }, [notes]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    closeRef.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [onClose]);

  const toggle = (name: string) => onUpdateOffer(offer.id, { collections: toggleCollection(offer, name).collections });

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-labelledby="offer-detail-title">
      <button type="button" aria-label="Fechar detalhes" onClick={onClose} className="absolute inset-0 bg-surface/70" />
      <aside className="relative w-full sm:max-w-xl h-full overflow-y-auto bg-surface-container border-l border-outline-variant shadow-2xl flex flex-col">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 px-gutter-lg py-gutter-sm bg-surface-container border-b border-outline-variant">
          <StatusChip offer={offer} />
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="w-9 h-9 rounded flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <OfferImage offer={offer} className="w-full aspect-[16/9]" />

        <div className="p-gutter-lg flex flex-col gap-gutter-md">
          <header className="flex flex-col gap-1">
            <span className="font-mono text-mono-sm text-primary uppercase">
              {offer.niche} · {offer.countryName || offer.countryCode}
              {lang ? ` · ${lang.toUpperCase()}` : ''}
            </span>
            <h2 id="offer-detail-title" className="font-headline text-headline-lg text-on-surface">{offer.title}</h2>
            {offer.isFictionalDemo !== false ? (
              <p className="font-mono text-mono-sm text-on-surface-variant">Exemplo fictício do catálogo: não corresponde a uma página real.</p>
            ) : (
              <a href={offer.url} target="_blank" rel="noopener noreferrer" className="font-mono text-mono-sm text-primary underline break-all">
                {offer.url}
              </a>
            )}
          </header>

          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 font-body text-body-md">
            <dt className="text-on-surface-variant">Preço</dt>
            <dd className="text-on-surface">{offer.priceNumericEur > 0 ? offer.priceDisplay : 'Não visível'}</dd>
            <dt className="text-on-surface-variant">Plataforma</dt>
            <dd className="text-on-surface">{offer.platform ?? '—'}</dd>
            <dt className="text-on-surface-variant">Anúncios</dt>
            <dd className={ads ? 'text-positive' : 'text-on-surface-variant'}>
              {ads ? `${ads.activeAds} ativos · ${ads.daysRunning} dias no ar (verificado, amostra de ${ads.sample})` : 'Sem dados recolhidos'}
            </dd>
            <dt className="text-on-surface-variant">Fonte</dt>
            <dd className="text-on-surface">{offer.source || 'Catálogo de exemplos'}</dd>
            <dt className="text-on-surface-variant">Descoberta</dt>
            <dd className="text-on-surface">{fmtDate(found) ?? '—'}</dd>
            <dt className="text-on-surface-variant">Atualizada</dt>
            <dd className="text-on-surface">{fmtDate(updated) ?? '—'}</dd>
          </dl>

          {intel && (
            <IntelReportPanel
              offer={offer}
              intel={intel}
              onChange={(next) => onUpdateOffer(offer.id, offerFieldsFromIntel(next))}
              onSendToBuilder={() => onGenerateConception(offer)}
            />
          )}
          {offer.adEvidence && <AdEvidencePanel evidence={offer.adEvidence} onAnalyzeLanding={onAnalyzeLanding} />}

          {!intel && (
          <>
          <div className={box}>
            <span className={label}>Público-alvo{isAi && ' · interpretação da IA'}</span>
            <p className="font-body text-body-md text-on-surface mt-1">{offer.targetAudience || 'Não indicado'}</p>
          </div>
          <div className={box}>
            <span className={label}>Promessa principal{isAi && ' · interpretação da IA'}</span>
            <p className="font-body text-body-md text-on-surface mt-1">{offer.promise}</p>
          </div>
          <div className={box}>
            <span className={label}>Mecanismo apresentado{isAi && ' · interpretação da IA'}</span>
            <p className="font-body text-body-md text-on-surface mt-1">{offer.mechanism}</p>
          </div>
          <div className={box}>
            <span className={label}>Estrutura aparente do funil</span>
            <ol className="mt-1.5 flex flex-col gap-1">
              {offer.funnelSteps.map((step, i) => (
                <li key={i} className="flex items-center gap-2 font-body text-body-md text-on-surface">
                  <span className="font-mono text-mono-sm text-primary tabular-nums">0{i + 1}</span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>
          {(offer.differentiationOpportunities?.length ?? 0) > 0 && (
            <div className={box}>
              <span className="font-mono text-mono-sm text-positive uppercase">Oportunidades de diferenciação</span>
              <ul className="mt-1.5 flex flex-col gap-1.5">
                {offer.differentiationOpportunities!.map((opp, i) => (
                  <li key={i} className="font-body text-body-md text-on-surface flex items-start gap-2">
                    <span className="text-positive" aria-hidden="true">•</span>
                    <span>{opp}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          </>
          )}

          {/* Coleções */}
          <div className={box}>
            <span className={label}>Coleções</span>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {collections.length === 0 && (
                <span className="font-body text-body-md text-on-surface-variant">Ainda não tem coleções. Crie a primeira abaixo.</span>
              )}
              {collections.map((c) => {
                const on = offer.collections?.includes(c);
                return (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggle(c)}
                    className={`px-2.5 py-1 rounded-full border font-label text-label-sm ${
                      on ? 'border-primary bg-primary/15 text-primary' : 'border-outline-variant text-on-surface-variant hover:border-outline'
                    }`}
                  >
                    {on ? '✓ ' : '+ '}
                    {c}
                  </button>
                );
              })}
            </div>
            <form
              className="mt-2 flex gap-gutter-sm"
              onSubmit={(e) => {
                e.preventDefault();
                if (!newCollection.trim()) return;
                if (!offer.collections?.includes(newCollection.trim())) toggle(newCollection);
                setNewCollection('');
              }}
            >
              <input
                value={newCollection}
                onChange={(e) => setNewCollection(e.target.value)}
                maxLength={40}
                placeholder="Nova coleção (ex.: Natal 2026)"
                aria-label="Nome da nova coleção"
                className="flex-1 rounded bg-surface-container border border-outline-variant px-3 py-1.5 text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:outline-none"
              />
              <button type="submit" className="px-3 py-1.5 rounded bg-surface-container-high border border-outline-variant text-on-surface font-label text-label-sm hover:border-outline">
                Criar
              </button>
            </form>
          </div>

          {/* Notas pessoais */}
          <label className={`${box} flex flex-col gap-1.5`}>
            <span className={label}>Notas pessoais · guardadas automaticamente</span>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              onBlur={() => (offer.notes ?? '') !== notes && onUpdateOffer(offer.id, { notes: notes.trim() ? notes : undefined })}
              rows={3}
              maxLength={2000}
              placeholder="O que chamou a atenção nesta oferta?"
              className="rounded bg-surface-container border border-outline-variant px-3 py-2 text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:outline-none"
            />
          </label>

          {/* Histórico */}
          <div className={box}>
            <span className={label}>Histórico de análises</span>
            {history.length ? (
              <ul className="mt-1.5 flex flex-col gap-1">
                {history.map((h) => (
                  <li key={h.id} className="font-body text-body-md text-on-surface">
                    {h.modeLabel} · {h.createdAt ? new Date(h.createdAt).toLocaleString('pt-PT') : h.timestamp}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="font-body text-body-md text-on-surface-variant mt-1">Sem análises registadas para esta oferta.</p>
            )}
          </div>

          <div className="pt-gutter-md border-t border-outline-variant flex flex-col gap-gutter-sm">
            <button
              type="button"
              onClick={() => onToggleWatch(offer.id)}
              className={`w-full py-2.5 px-4 rounded border font-label text-label-lg inline-flex items-center justify-center gap-2 transition-colors ${
                offer.isWatched
                  ? 'bg-positive-container border-positive/50 text-positive'
                  : 'bg-surface-container-low border-outline-variant hover:border-outline text-on-surface'
              }`}
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">{offer.isWatched ? 'bookmark_added' : 'bookmark_add'}</span>
              {offer.isWatched ? 'Oferta guardada (remover)' : 'Guardar oferta'}
            </button>
            <button
              type="button"
              onClick={() => onAnalyze(offer)}
              disabled={!canAnalyze(offer) || busy}
              title={canAnalyze(offer) ? undefined : 'Exemplo fictício: não tem página real para analisar'}
              className="w-full py-2.5 px-4 rounded bg-surface-container-high border border-outline-variant hover:border-outline text-on-surface font-label text-label-lg inline-flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">travel_explore</span>
              {busy ? 'A analisar…' : offer.realAnalysis ? 'Analisar de novo com IA' : 'Analisar com IA'}
            </button>
            <button
              type="button"
              onClick={() => onGenerateConception(offer)}
              className="w-full py-2.5 px-4 rounded bg-surface-container-high border border-outline-variant hover:border-outline text-on-surface font-label text-label-lg inline-flex items-center justify-center gap-2"
            >
              <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">psychology</span>
              Construir minha oferta (concepção diferenciada)
            </button>
            {onCreateProject && (
              <button
                type="button"
                onClick={() => onCreateProject(offer)}
                className="w-full py-2.5 px-4 rounded bg-surface-container-high border border-primary/60 hover:border-primary text-on-surface font-label text-label-lg inline-flex items-center justify-center gap-2"
              >
                <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">assignment</span>
                Criar projeto de oferta
              </button>
            )}
            <button
              type="button"
              onClick={() => onCreateProduct(offer)}
              className="w-full py-2.5 px-4 rounded bg-primary text-on-primary hover:opacity-90 font-label text-label-lg inline-flex items-center justify-center gap-2"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">rocket_launch</span>
              Criar produto a partir desta oportunidade
            </button>
            <button
              type="button"
              disabled={!onOpenCloner || !canAnalyze(offer)}
              onClick={() => onOpenCloner?.(offer)}
              title={canAnalyze(offer) ? 'Lê só a arquitetura da página (sem copiar textos nem imagens)' : 'Exemplo fictício: não tem página real'}
              className="w-full py-2.5 px-4 rounded bg-surface-container-high border border-outline-variant hover:border-outline text-on-surface font-label text-label-lg inline-flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">account_tree</span>
              Abrir no clonador (estrutura)
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
