import React from 'react';
import type { OfferRealAnalysis } from '../../types/radar';

const box = 'p-3 rounded bg-surface-container-low border border-outline-variant';
const label = 'font-mono text-mono-sm uppercase';

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="mt-1.5 flex flex-col gap-1">
      {items.map((item, i) => (
        <li key={i} className="font-body text-body-md text-on-surface flex items-start gap-2">
          <span className="text-on-surface-variant" aria-hidden="true">•</span>
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Leitura real de um URL, com a origem de cada dado à vista:
 * "Observado na página" (lido do HTML) e "Interpretação da IA" (inferido).
 */
export function RealAnalysisPanel({ analysis }: { analysis: OfferRealAnalysis }) {
  const { observed, inferred, aiProvider, aiError } = analysis;
  return (
    <>
      <div className={box}>
        <span className={`${label} text-on-surface-variant`}>Observado na página · dados reais</span>
        <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 font-body text-body-md">
          <dt className="text-on-surface-variant">Preços</dt>
          <dd className="text-on-surface">{observed.prices.length ? observed.prices.join(' · ') : 'Nenhum preço visível'}</dd>
          <dt className="text-on-surface-variant">Plataformas</dt>
          <dd className="text-on-surface">{observed.platforms.length ? observed.platforms.join(', ') : 'Nenhuma detetada'}</dd>
          {observed.language && (
            <>
              <dt className="text-on-surface-variant">Língua</dt>
              <dd className="text-on-surface">{observed.language}</dd>
            </>
          )}
          {observed.description && (
            <>
              <dt className="text-on-surface-variant">Descrição</dt>
              <dd className="text-on-surface">{observed.description}</dd>
            </>
          )}
        </dl>
        {observed.headings.length > 0 && <Bullets items={observed.headings.slice(0, 4)} />}
        <p className="mt-1.5 font-body text-body-md text-on-surface-variant">
          Anúncios ativos, dias no ar e vendas não fazem parte desta leitura.
        </p>
      </div>

      {inferred ? (
        <div className={box}>
          <span className={`${label} text-primary`}>Interpretação da IA{aiProvider ? ` · ${aiProvider}` : ''}</span>
          {inferred.positioning && (
            <p className="font-body text-body-md text-on-surface mt-1">
              <span className="text-on-surface-variant">Posicionamento: </span>
              {inferred.positioning}
            </p>
          )}
          {inferred.pains.length > 0 && (
            <>
              <p className="font-body text-body-md text-on-surface-variant mt-1.5">Dores abordadas</p>
              <Bullets items={inferred.pains} />
            </>
          )}
          <p className="mt-1.5 font-body text-body-md text-on-surface-variant">
            Inferências a partir do texto da página: confirme antes de decidir.
          </p>
        </div>
      ) : (
        <div role="status" className="p-3 rounded bg-error-container border border-error/50">
          <span className={`${label} text-error`}>Interpretação da IA indisponível</span>
          <p className="font-body text-body-md text-on-error-container mt-1">
            {aiError || 'A IA não foi usada.'} Os dados observados acima são reais; os campos interpretativos ficaram por preencher.
          </p>
        </div>
      )}
    </>
  );
}
