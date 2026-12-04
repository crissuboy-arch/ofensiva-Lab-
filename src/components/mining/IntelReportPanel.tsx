import React, { useMemo, useState } from 'react';
import type { OfferIntel, OfferIntelReport, OfferIntelVersion, WatchedOffer } from '../../types/radar';
import type { AiQuotedItem } from '../../lib/mining/analysisTypes';
import {
  SOURCE_LABEL,
  currentVersion,
  describeVersion,
  editHypothesis,
  exportFileName,
  exportJson,
  exportMarkdown,
  restoreVersion,
  unverifiedNote,
  type HypothesisPatch,
} from '../../lib/mining/report';

const box = 'p-3 rounded bg-surface-container-low border border-outline-variant';
const label = 'font-mono text-mono-sm uppercase';
const inputCls =
  'w-full rounded bg-surface-container border border-outline-variant px-3 py-1.5 text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:outline-none';

type H = OfferIntelReport['hypothesis'];
type TextKey = 'avatar' | 'targetAudience' | 'promise' | 'mechanism' | 'positioning' | 'adHook';
type ListKey = 'pains' | 'desires' | 'objections' | 'argumentStructure' | 'orderBumps' | 'upsells' | 'angles';

const TEXT_FIELDS: [TextKey, string][] = [
  ['avatar', 'Avatar'],
  ['targetAudience', 'Público-alvo'],
  ['promise', 'Promessa'],
  ['mechanism', 'Mecanismo'],
  ['positioning', 'Posicionamento'],
];
const LIST_FIELDS: [ListKey, string][] = [
  ['pains', 'Dores'],
  ['desires', 'Desejos'],
  ['objections', 'Objeções'],
  ['argumentStructure', 'Estrutura de argumentação'],
  ['orderBumps', 'Order bumps prováveis'],
  ['upsells', 'Upsells prováveis'],
  ['angles', 'Ângulos de diferenciação'],
];

function fmt(iso: string) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' });
}

function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Bullets({ items, empty = '—' }: { items: string[]; empty?: string }) {
  if (!items.length) return <p className="font-body text-body-md text-on-surface-variant">{empty}</p>;
  return (
    <ul className="flex flex-col gap-1">
      {items.map((item, i) => (
        <li key={i} className="font-body text-body-md text-on-surface flex items-start gap-2">
          <span className="text-on-surface-variant" aria-hidden="true">•</span>
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

function Quoted({ items, empty }: { items: AiQuotedItem[]; empty: string }) {
  if (!items.length) return <p className="font-body text-body-md text-on-surface-variant">{empty}</p>;
  return (
    <ul className="flex flex-col gap-2">
      {items.map((it, i) => (
        <li key={i} className="font-body text-body-md text-on-surface">
          {it.text}
          <blockquote className="mt-0.5 pl-2 border-l-2 border-outline-variant font-mono text-mono-sm text-on-surface-variant">“{it.quote}”</blockquote>
        </li>
      ))}
    </ul>
  );
}

function Field({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="font-body text-body-md text-on-surface-variant">{name}</span>
      {children}
    </div>
  );
}

const lines = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);

function ObservedSection({ o }: { o: OfferIntelReport['observed'] }) {
  return (
    <section className={box} aria-label="Observado na página">
      <span className={`${label} text-on-surface-variant`}>1 · Observado na página</span>
      <p className="font-body text-body-md text-on-surface-variant mt-0.5">Lido do HTML, ou citado pela IA com um excerto que foi encontrado na página.</p>
      <div className="mt-2 flex flex-col gap-2">
        <Field name="Headline">
          <p className="font-body text-body-md text-on-surface">{o.headline || '—'}</p>
        </Field>
        {o.subheadline && (
          <Field name="Subheadline">
            <p className="font-body text-body-md text-on-surface">{o.subheadline}</p>
          </Field>
        )}
        <Field name="Preço principal">
          <p className="font-body text-body-md text-on-surface">
            {o.mainPrice || 'Não visível'}
            {o.prices.length > 1 && <span className="text-on-surface-variant"> · todos: {o.prices.join(' · ')}</span>}
          </p>
        </Field>
        <Field name="CTA">
          <p className="font-body text-body-md text-on-surface">
            {o.mainCta || o.ctas[0] || '—'}
            {o.ctas.length > 1 && <span className="text-on-surface-variant"> · outros: {o.ctas.filter((c) => c !== o.mainCta).slice(0, 4).join(' · ')}</span>}
          </p>
        </Field>
        <Field name="Checkout / plataformas">
          <p className="font-body text-body-md text-on-surface">{o.checkout.join(', ') || 'Nenhum detetado'}</p>
        </Field>
        <Field name="Garantia">
          <Bullets items={o.guarantees} empty="Nenhuma frase de garantia encontrada" />
        </Field>
        {o.bonuses.length > 0 && (
          <Field name="Bónus">
            <Bullets items={o.bonuses} />
          </Field>
        )}
        <Field name="Depoimentos">
          <p className="font-body text-body-md text-on-surface">
            {o.testimonialBlocks === null ? '—' : `${o.testimonialBlocks} blocos com aspeto de depoimento (só contados)`}
          </p>
        </Field>
        <Field name="Provas (com excerto)">
          <Quoted items={o.proofs} empty="Nenhuma prova citada" />
        </Field>
        <Field name="O que inclui (com excerto)">
          <Quoted items={o.offerStack} empty="Nada citado" />
        </Field>
        {o.faq.length > 0 && (
          <details>
            <summary className="font-body text-body-md text-on-surface-variant cursor-pointer">Perguntas frequentes ({o.faq.length})</summary>
            <div className="mt-1">
              <Bullets items={o.faq} />
            </div>
          </details>
        )}
        <Field name="Funil visível">
          <Bullets items={o.funnelSteps} />
        </Field>
      </div>
    </section>
  );
}

function HypothesisView({ h }: { h: H }) {
  return (
    <div className="mt-2 flex flex-col gap-2">
      {TEXT_FIELDS.map(([k, name]) => (
        <Field key={k} name={name}>
          <p className="font-body text-body-md text-on-surface">{h[k] || '—'}</p>
        </Field>
      ))}
      {LIST_FIELDS.map(([k, name]) => (
        <Field key={k} name={name}>
          <Bullets items={h[k]} />
        </Field>
      ))}
      <Field name="Gancho de anúncio">
        <p className="font-body text-body-md text-on-surface">{h.adHook || '—'}</p>
      </Field>
      {h.unverifiedQuotes.length > 0 && (
        <p className="font-body text-body-md text-on-surface-variant">{unverifiedNote(h.unverifiedQuotes.length)}</p>
      )}
    </div>
  );
}

function HypothesisEditor({
  h,
  unavailable,
  onSave,
  onCancel,
}: {
  h: H;
  unavailable: string[];
  onSave: (patch: HypothesisPatch, unavailable: string[]) => void;
  onCancel: () => void;
}) {
  const [text, setText] = useState<Record<TextKey, string>>(() => Object.fromEntries([...TEXT_FIELDS.map(([k]) => [k, h[k]]), ['adHook', h.adHook]]) as Record<TextKey, string>);
  const [lists, setLists] = useState<Record<ListKey, string>>(() => Object.fromEntries(LIST_FIELDS.map(([k]) => [k, h[k].join('\n')])) as Record<ListKey, string>);
  const [missing, setMissing] = useState(unavailable.join('\n'));
  return (
    <form
      className="mt-2 flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const patch: HypothesisPatch = { ...text };
        for (const [k] of LIST_FIELDS) patch[k] = lines(lists[k]);
        onSave(patch, lines(missing));
      }}
    >
      {[...TEXT_FIELDS, ['adHook', 'Gancho de anúncio'] as [TextKey, string]].map(([k, name]) => (
        <label key={k} className="flex flex-col gap-0.5">
          <span className="font-body text-body-md text-on-surface-variant">{name}</span>
          <textarea aria-label={name} rows={2} maxLength={600} value={text[k]} onChange={(e) => setText({ ...text, [k]: e.target.value })} className={inputCls} />
        </label>
      ))}
      {LIST_FIELDS.map(([k, name]) => (
        <label key={k} className="flex flex-col gap-0.5">
          <span className="font-body text-body-md text-on-surface-variant">{name} · um por linha</span>
          <textarea aria-label={`${name} (um por linha)`} rows={3} maxLength={2000} value={lists[k]} onChange={(e) => setLists({ ...lists, [k]: e.target.value })} className={inputCls} />
        </label>
      ))}
      <label className="flex flex-col gap-0.5">
        <span className="font-body text-body-md text-on-surface-variant">Não disponível · um por linha</span>
        <textarea aria-label="Não disponível (um por linha)" rows={3} maxLength={1000} value={missing} onChange={(e) => setMissing(e.target.value)} className={inputCls} />
      </label>
      <p className="font-body text-body-md text-on-surface-variant">O observado não se edita: é o que a página diz. Guardar cria uma nova versão; a anterior fica no histórico.</p>
      <div className="flex gap-gutter-sm">
        <button type="submit" className="px-4 py-2 rounded bg-primary text-on-primary hover:opacity-90 font-label text-label-lg">
          Guardar nova versão
        </button>
        <button type="button" onClick={onCancel} className="px-4 py-2 rounded border border-outline-variant text-on-surface font-label text-label-lg hover:border-outline">
          Cancelar
        </button>
      </div>
    </form>
  );
}

/**
 * Relatório de inteligência (M6): observado, hipótese da IA e não disponível,
 * com edição, versões, exportação e envio para o construtor.
 */
export function IntelReportPanel({
  offer,
  intel,
  onChange,
  onSendToBuilder,
}: {
  offer: WatchedOffer;
  intel: OfferIntel;
  onChange: (intel: OfferIntel) => void;
  onSendToBuilder: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [showVersions, setShowVersions] = useState(false);
  const current = currentVersion(intel);
  const shown: OfferIntelVersion = useMemo(
    () => (viewingId ? intel.versions.find((v) => v.id === viewingId) ?? current : current),
    [viewingId, intel, current]
  );
  const isCurrent = shown.id === current.id;
  const hasAi = Boolean(shown.model);
  const now = () => new Date().toISOString();

  return (
    <div className="flex flex-col gap-gutter-sm" aria-label="Relatório de inteligência">
      <div className={box}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className={`${label} text-primary`}>Relatório de inteligência</span>
          <span className="font-mono text-mono-sm text-on-surface-variant">
            {intel.versions.length} {intel.versions.length === 1 ? 'versão' : 'versões'}
          </span>
        </div>
        <p className="font-body text-body-md text-on-surface mt-1">
          {isCurrent ? 'Versão atual' : 'A ver versão antiga'} · {fmt(shown.createdAt)} · {describeVersion(shown)}
        </p>
        {shown.note && <p className="font-body text-body-md text-on-surface-variant mt-0.5">{shown.note}</p>}
        <div className="mt-2 flex flex-wrap gap-1.5">
          {isCurrent && !editing && (
            <button type="button" onClick={() => setEditing(true)} className="px-3 py-1.5 rounded border border-outline-variant hover:border-outline text-on-surface font-label text-label-sm inline-flex items-center gap-1">
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">edit</span>Editar hipótese
            </button>
          )}
          {!isCurrent && (
            <>
              <button
                type="button"
                onClick={() => {
                  const next = restoreVersion(intel, shown.id, now());
                  if (next) onChange(next);
                  setViewingId(null);
                }}
                className="px-3 py-1.5 rounded bg-primary text-on-primary hover:opacity-90 font-label text-label-sm"
              >
                Repor esta versão
              </button>
              <button type="button" onClick={() => setViewingId(null)} className="px-3 py-1.5 rounded border border-outline-variant hover:border-outline text-on-surface font-label text-label-sm">
                Voltar à atual
              </button>
            </>
          )}
          <button type="button" onClick={() => setShowVersions((s) => !s)} aria-expanded={showVersions} className="px-3 py-1.5 rounded border border-outline-variant hover:border-outline text-on-surface font-label text-label-sm inline-flex items-center gap-1">
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">history</span>Versões
          </button>
          <button type="button" onClick={() => download(exportFileName(offer, 'md'), exportMarkdown(offer, { ...intel, currentId: shown.id }), 'text/markdown;charset=utf-8')} className="px-3 py-1.5 rounded border border-outline-variant hover:border-outline text-on-surface font-label text-label-sm inline-flex items-center gap-1">
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">download</span>Markdown
          </button>
          <button type="button" onClick={() => download(exportFileName(offer, 'json'), exportJson(offer, { ...intel, currentId: shown.id }), 'application/json')} className="px-3 py-1.5 rounded border border-outline-variant hover:border-outline text-on-surface font-label text-label-sm inline-flex items-center gap-1">
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">download</span>JSON
          </button>
          <button type="button" onClick={onSendToBuilder} className="px-3 py-1.5 rounded border border-primary/60 text-primary hover:bg-primary/10 font-label text-label-sm inline-flex items-center gap-1">
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">send</span>Enviar para o construtor
          </button>
        </div>
        {showVersions && (
          <ol className="mt-2 flex flex-col gap-1 max-h-56 overflow-y-auto" aria-label="Versões do relatório">
            {[...intel.versions].reverse().map((v) => (
              <li key={v.id} className="flex flex-wrap items-center justify-between gap-2 font-body text-body-md">
                <span className="text-on-surface">
                  {fmt(v.createdAt)} · <span className="text-on-surface-variant">{describeVersion(v)}</span>
                  {v.id === current.id && <span className="ml-1 font-mono text-mono-sm text-positive">ATUAL</span>}
                </span>
                {v.id !== shown.id && (
                  <button type="button" onClick={() => { setViewingId(v.id === current.id ? null : v.id); setEditing(false); }} className="font-label text-label-sm text-primary hover:underline">
                    Ver
                  </button>
                )}
              </li>
            ))}
          </ol>
        )}
      </div>

      <ObservedSection o={shown.report.observed} />

      <section className={box} aria-label="Hipótese da IA">
        <span className={`${label} text-primary`}>
          2 · Hipótese da IA{shown.source === 'user' ? ' · editada por si' : ''}
        </span>
        <p className="font-body text-body-md text-on-surface-variant mt-0.5">Interpretação a partir do texto da página: confirme antes de decidir.</p>
        {editing && isCurrent ? (
          <HypothesisEditor
            h={shown.report.hypothesis}
            unavailable={shown.report.unavailable}
            onCancel={() => setEditing(false)}
            onSave={(patch, unavailable) => {
              const next = editHypothesis(intel, patch, now(), unavailable);
              if (next) onChange(next);
              setEditing(false);
            }}
          />
        ) : hasAi || shown.source === 'user' ? (
          <HypothesisView h={shown.report.hypothesis} />
        ) : (
          <p role="status" className="mt-1.5 font-body text-body-md text-on-surface-variant">
            Sem interpretação nesta versão (a IA não foi usada ou falhou). Pode analisar de novo ou escrever a sua hipótese em "Editar hipótese".
          </p>
        )}
      </section>

      <section className={box} aria-label="Não disponível">
        <span className={`${label} text-on-surface-variant`}>3 · Não disponível</span>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {shown.report.unavailable.map((u) => (
            <span key={u} className="px-2 py-0.5 rounded-full border border-outline-variant font-label text-label-sm text-on-surface-variant">
              {u}
            </span>
          ))}
        </div>
      </section>
      <p className="font-mono text-mono-sm text-on-surface-variant">
        Origem: {SOURCE_LABEL[shown.source]}
        {shown.promptVersion ? ` · prompt ${shown.promptVersion}` : ''}
      </p>
    </div>
  );
}
