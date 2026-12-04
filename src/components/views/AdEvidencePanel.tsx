import React from 'react';
import type { OfferAdEvidence } from '../../types/radar';
import { daysSince } from '../../lib/mining/offersFromAds';

const box = 'p-3 rounded bg-surface-container-low border border-outline-variant';
const label = 'font-mono text-mono-sm uppercase';

const fmtDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('pt-PT') : 'sem data');

/**
 * Anúncios reais observados na Meta Ad Library (via Apify) que deram origem à oferta.
 * Só mostra o que veio da biblioteca: datas, estado, variações, texto e destino.
 */
export function AdEvidencePanel({
  evidence,
  onAnalyzeLanding,
}: {
  evidence: OfferAdEvidence;
  onAnalyzeLanding: (url: string) => void;
}) {
  return (
    <div className={box}>
      <span className={`${label} text-on-surface-variant`}>
        Anúncios observados na Meta Ad Library · dados reais
      </span>
      <p className="mt-1 font-body text-body-md text-on-surface-variant">
        Pesquisa "{evidence.query}" · {evidence.country === 'ALL' ? 'todos os países' : evidence.country} ·{' '}
        {new Date(evidence.searchedAt).toLocaleString('pt-PT')} · {evidence.ads.length} de {evidence.sampleSize} anúncios
        da amostra.{' '}
        <a href={evidence.libraryUrl} target="_blank" rel="noopener noreferrer" className="text-primary underline">
          Abrir pesquisa na Ad Library
        </a>
      </p>
      <ul className="mt-2 flex flex-col gap-2">
        {evidence.ads.map((ad) => (
          <li key={ad.adArchiveId} className="rounded border border-outline-variant p-2 flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-mono-sm text-on-surface-variant">
              <span className={ad.isActive ? 'text-primary' : ''}>{ad.isActive ? 'Ativo' : 'Inativo'}</span>
              <span>
                Início {fmtDate(ad.startDate)}
                {ad.startDate ? ` · ${daysSince(ad.startDate, evidence.searchedAt)} dias no ar` : ''}
              </span>
              {ad.variations > 1 && <span>{ad.variations} variações</span>}
              {ad.displayFormat && <span>{ad.displayFormat}</span>}
              {ad.platforms.length > 0 && <span>{ad.platforms.join(', ')}</span>}
            </div>
            <p className="font-body text-body-md text-on-surface">
              <strong>{ad.pageName}</strong>
              {ad.title ? ` · ${ad.title}` : ''}
            </p>
            {ad.body && (
              <p className="font-body text-body-md text-on-surface-variant line-clamp-3">{ad.body}</p>
            )}
            <div className="flex flex-wrap gap-x-3 gap-y-1 font-label text-label-lg">
              <a
                href={`https://www.facebook.com/ads/library/?id=${encodeURIComponent(ad.adArchiveId)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline"
              >
                Ver anúncio
              </a>
              {ad.linkUrl && (
                <>
                  <a href={ad.linkUrl} target="_blank" rel="noopener noreferrer" className="text-primary underline">
                    Página de destino
                  </a>
                  <button
                    type="button"
                    onClick={() => onAnalyzeLanding(ad.linkUrl!)}
                    className="text-primary underline"
                  >
                    Analisar esta página com IA
                  </button>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
