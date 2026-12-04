import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { NavSectionId, OfferRecord, WatchedOffer } from '../../types/radar';
import { INTEL_COMPARE_ROWS } from '../../lib/mining/report';
import {
  BRIEFING_FIELDS,
  BRIEFING_GROUPS,
  LIST_FIELDS,
  MAX_WORKSPACE_VERSIONS,
  ORIGIN_LABEL,
  WORKSPACE_DRAFT_KEY,
  WORKSPACE_STEPS,
  briefingProgress,
  createManualVersion,
  maybeAutoVersion,
  parsePrice,
  pendingDraft,
  restoreWorkspaceVersion,
  setBriefingField,
  simulateFunnel,
  updateWorkspace,
  type BriefingFieldDef,
  type BriefingFieldId,
  type FunnelItem,
  type OfferWorkspace,
  type WorkspaceDraft,
  type WorkspaceStepId,
} from '../../lib/offers/workspace';

const box = 'p-gutter-md rounded-md bg-surface-container border border-outline-variant';
const label = 'font-mono text-mono-sm uppercase text-on-surface-variant';
const inputCls =
  'w-full rounded bg-surface-container-low border border-outline-variant px-3 py-1.5 text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:outline-none';
const btn =
  'px-3 py-1.5 rounded bg-surface-container-low border border-outline-variant hover:border-outline text-on-surface font-label text-label-sm transition-colors inline-flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed';
const btnPrimary = 'px-3.5 py-1.5 rounded bg-primary text-on-primary hover:opacity-90 font-label text-label-sm inline-flex items-center gap-1.5';

const SAVE_DEBOUNCE_MS = 800;
const nowIso = () => new Date().toISOString();
const fmtDate = (iso: string) =>
  new Date(iso).toLocaleString('pt-PT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

function readDraft(): WorkspaceDraft | null {
  try {
    const raw = localStorage.getItem(WORKSPACE_DRAFT_KEY);
    return raw ? (JSON.parse(raw) as WorkspaceDraft) : null;
  } catch {
    return null;
  }
}
function writeDraft(d: WorkspaceDraft | null) {
  try {
    if (d) localStorage.setItem(WORKSPACE_DRAFT_KEY, JSON.stringify(d));
    else localStorage.removeItem(WORKSPACE_DRAFT_KEY);
  } catch {
    // armazenamento cheio ou bloqueado: a gravação normal continua
  }
}

const FIELD_BY_ID = new Map(BRIEFING_FIELDS.map((f) => [f.id, f]));

const SOURCE_LABEL: Record<OfferWorkspace['versions'][number]['source'], string> = {
  created: 'Criação',
  auto: 'Automática',
  manual: 'Guardada por si',
  restore: 'Reposição',
};

export interface OfferWorkspaceViewProps {
  offer: OfferRecord & { workspace: OfferWorkspace };
  minedOffers: WatchedOffer[];
  onSave: (offerId: string, ws: OfferWorkspace) => void;
  onBack: () => void;
  onDuplicate: (offerId: string, ws: OfferWorkspace) => void;
  onNavigate: (section: NavSectionId) => void;
  /** M8: páginas de vendas ligadas a este projeto e criação pelo clonador. */
  linkedPages?: { id: string; title: string; status: string }[];
  onOpenSalesPage?: (pageId: string) => void;
  onCreateSalesPage?: () => void;
  /** M9.1: criativos ligados e abertura da fábrica com este projeto. */
  linkedCreativesCount?: number;
  onOpenCreatives?: () => void;
}

export const OfferWorkspaceView: React.FC<OfferWorkspaceViewProps> = ({ offer, minedOffers, onSave, onBack, onDuplicate, onNavigate, linkedPages = [], onOpenSalesPage, onCreateSalesPage, linkedCreativesCount = 0, onOpenCreatives }) => {
  const [ws, setWs] = useState<OfferWorkspace>(offer.workspace);
  const [status, setStatus] = useState<'saved' | 'dirty' | 'saving'>('saved');
  const [savedAt, setSavedAt] = useState<string>(offer.workspace.updatedAt);
  const [recovery, setRecovery] = useState<WorkspaceDraft | null>(() => pendingDraft(readDraft(), offer.id, offer.workspace));
  const [showVersions, setShowVersions] = useState(false);
  const [viewVersionId, setViewVersionId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const latest = useRef(ws);
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveRef = useRef(onSave);
  saveRef.current = onSave;

  // Rascunho antigo já gravado: limpa.
  useEffect(() => {
    if (!recovery) {
      const d = readDraft();
      if (d?.offerId === offer.id) writeDraft(null);
    }
    // só na abertura
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const flush = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    if (!dirty.current) return;
    dirty.current = false;
    const stamp = nowIso();
    const withAuto = maybeAutoVersion(latest.current, stamp);
    if (withAuto !== latest.current) {
      latest.current = withAuto;
      setWs(withAuto);
    }
    saveRef.current(offer.id, latest.current);
    writeDraft({ offerId: offer.id, savedAt: stamp, workspace: latest.current });
    setStatus('saved');
    setSavedAt(stamp);
  }, [offer.id]);

  const change = useCallback(
    (next: OfferWorkspace, immediate = false) => {
      if (next === latest.current) return;
      latest.current = next;
      dirty.current = true;
      setWs(next);
      setStatus('dirty');
      // Cópia local imediata: se a janela fechar antes da gravação, recupera-se daqui.
      writeDraft({ offerId: offer.id, savedAt: nowIso(), workspace: next });
      if (timer.current) clearTimeout(timer.current);
      if (immediate) flush();
      else
        timer.current = setTimeout(() => {
          setStatus('saving');
          flush();
        }, SAVE_DEBOUNCE_MS);
    },
    [flush, offer.id]
  );

  // Fechar, recarregar, mudar de separador ou sair do ecrã: grava já.
  useEffect(() => {
    const onHide = () => flush();
    const onVis = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('pagehide', onHide);
    window.addEventListener('beforeunload', onHide);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('pagehide', onHide);
      window.removeEventListener('beforeunload', onHide);
      document.removeEventListener('visibilitychange', onVis);
      flush();
    };
  }, [flush]);

  const setField = (id: BriefingFieldId, v: string | string[]) => change(setBriefingField(latest.current, id, v, nowIso()));
  const patch = (p: Parameters<typeof updateWorkspace>[1]) => change(updateWorkspace(latest.current, p, nowIso()));
  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice((m) => (m === msg ? null : m)), 3200);
  };

  const progress = useMemo(() => briefingProgress(ws.briefing), [ws.briefing]);
  const linkedMined = useMemo(() => ws.sourceOfferIds.map((id) => minedOffers.find((o) => o.id === id)).filter(Boolean) as WatchedOffer[], [ws.sourceOfferIds, minedOffers]);

  const [naming, setNaming] = useState<string | null>(null);
  const handleNewVersion = (name: string) => {
    setNaming(null);
    const next = createManualVersion(latest.current, name, nowIso());
    if (!next) return flash('Sem alterações desde a última versão guardada.');
    change(next, true);
    flash('Nova versão guardada.');
  };
  const handleRestore = (versionId: string) => {
    const next = restoreWorkspaceVersion(latest.current, versionId, nowIso());
    if (!next) return;
    change(next, true);
    setViewVersionId(null);
    flash('Versão reposta. O estado anterior ficou guardado no histórico.');
  };
  const handleDuplicate = () => {
    flush();
    onDuplicate(offer.id, latest.current);
  };

  const statusText =
    status === 'saved' ? `Guardado · ${fmtDate(savedAt)}` : status === 'saving' ? 'A guardar…' : 'Alterações por guardar…';

  return (
    <div className="flex flex-col gap-gutter-lg min-w-0">
      {/* Cabeçalho */}
      <section className="flex flex-col gap-gutter-sm">
        <button type="button" onClick={onBack} className="self-start text-on-surface-variant hover:text-on-surface font-label text-label-sm inline-flex items-center gap-1">
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">arrow_back</span>Ofertas
        </button>
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-gutter-md">
          <div className="flex flex-col gap-1 min-w-0 flex-1">
            <span className={label}>Projeto de oferta · {offer.origin?.label ?? 'Manual'}</span>
            <input
              aria-label="Nome do projeto"
              value={ws.name}
              onChange={(e) => patch({ name: e.target.value })}
              className="w-full bg-transparent font-headline text-headline-md text-on-surface border-b border-transparent hover:border-outline-variant focus:border-primary focus:outline-none"
            />
            <span role="status" aria-live="polite" className={`font-mono text-mono-sm ${status === 'saved' ? 'text-positive' : 'text-on-surface-variant'}`}>
              {statusText}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btn} onClick={handleDuplicate}>
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">content_copy</span>Duplicar
            </button>
            <button type="button" className={btn} aria-expanded={naming !== null} onClick={() => setNaming((n) => (n === null ? '' : null))}>
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">bookmark_add</span>Criar nova versão
            </button>
            <button type="button" className={btn} aria-expanded={showVersions} onClick={() => setShowVersions((v) => !v)}>
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">history</span>Versões ({ws.versions.length})
            </button>
          </div>
        </div>
        {naming !== null && (
          <form
            className="flex flex-col sm:flex-row gap-2 sm:items-center"
            onSubmit={(e) => {
              e.preventDefault();
              handleNewVersion(naming);
            }}
          >
            <input autoFocus aria-label="Nome da nova versão (opcional)" placeholder="Nome da versão (opcional)" value={naming} onChange={(e) => setNaming(e.target.value)} className={`${inputCls} sm:max-w-sm`} />
            <div className="flex gap-2">
              <button type="submit" className={btnPrimary}>Guardar versão</button>
              <button type="button" className={btn} onClick={() => setNaming(null)}>Cancelar</button>
            </div>
          </form>
        )}
        {ws.ideaNote && (
          <p className="font-body text-body-md text-on-surface-variant break-words">
            <span className="font-label text-label-sm text-on-surface">A sua ideia: </span>
            {ws.ideaNote}
          </p>
        )}
        {notice && <p className="font-body text-body-md text-primary" role="status">{notice}</p>}
      </section>

      {recovery && (
        <section className="p-gutter-md rounded-md border border-primary/60 bg-primary-container/30 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
          <p className="font-body text-body-md text-on-surface">
            Há alterações de {fmtDate(recovery.savedAt)} que não chegaram a ser guardadas (a janela fechou antes). Quer recuperá-las?
          </p>
          <div className="flex gap-2 shrink-0">
            <button
              type="button"
              className={btnPrimary}
              onClick={() => {
                change({ ...recovery.workspace, updatedAt: nowIso() }, true);
                setRecovery(null);
                flash('Alterações recuperadas.');
              }}
            >
              Recuperar
            </button>
            <button
              type="button"
              className={btn}
              onClick={() => {
                writeDraft(null);
                setRecovery(null);
              }}
            >
              Descartar
            </button>
          </div>
        </section>
      )}

      {showVersions && (
        <VersionsPanel ws={ws} viewId={viewVersionId} onView={setViewVersionId} onRestore={handleRestore} />
      )}

      {/* Etapas */}
      <nav aria-label="Etapas do projeto" className="overflow-x-auto -mx-1 px-1">
        <ol className="flex gap-1 min-w-max">
          {WORKSPACE_STEPS.map((s, i) => {
            const active = ws.activeStep === s.id;
            return (
              <li key={s.id} className="flex items-center gap-1">
                {i > 0 && <span className="text-outline" aria-hidden="true">›</span>}
                <button
                  type="button"
                  aria-current={active ? 'step' : undefined}
                  onClick={() => patch({ activeStep: s.id })}
                  className={`px-3 py-1.5 rounded font-label text-label-sm whitespace-nowrap border ${
                    active ? 'bg-primary text-on-primary border-primary' : 'bg-surface-container-low text-on-surface border-outline-variant hover:border-outline'
                  }`}
                >
                  {s.label}
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {ws.activeStep === 'overview' && (
        <>
          <BriefingWizard ws={ws} progress={progress} onField={setField} />
          <OverviewCards ws={ws} onField={setField} />
          <FunnelCalculator ws={ws} onCalc={(calc) => patch({ calc })} />
        </>
      )}
      {ws.activeStep === 'copy' && <CopyStep ws={ws} onCopy={(copy) => patch({ copy })} />}
      {ws.activeStep === 'competition' && (
        <CompetitionStep
          linked={linkedMined}
          missingIds={ws.sourceOfferIds.filter((id) => !minedOffers.some((o) => o.id === id))}
          minedOffers={minedOffers}
          onLink={(ids) => patch({ sourceOfferIds: ids })}
          currentIds={ws.sourceOfferIds}
        />
      )}
      {ws.activeStep === 'sales-page' && onCreateSalesPage && onOpenSalesPage && (
        <SalesPageStep
          pages={linkedPages}
          onOpen={(id) => { flush(); onOpenSalesPage(id); }}
          onCreate={() => { flush(); onCreateSalesPage(); }}
          onAll={() => { flush(); onNavigate('sales-pages'); }}
        />
      )}
      {ws.activeStep === 'creatives' && onOpenCreatives && (
        <CreativesStep count={linkedCreativesCount} onOpen={() => { flush(); onOpenCreatives(); }} onAll={() => { flush(); onNavigate('creatives'); }} />
      )}
      {(ws.activeStep === 'creatives' && !onOpenCreatives) || ws.activeStep === 'deliverables' || (ws.activeStep === 'sales-page' && !onCreateSalesPage) ? (
        <ModuleStep step={ws.activeStep} onOpen={(s) => { flush(); onNavigate(s); }} />
      ) : null}
      {(ws.activeStep === 'checkout' || ws.activeStep === 'metrics') && <ComingSoon step={ws.activeStep} />}
    </div>
  );
};

// ---------------------------------------------------------------------------

function OriginBadge({ ws, id }: { ws: OfferWorkspace; id: BriefingFieldId }) {
  const o = ws.origins[id];
  const filled = Array.isArray(ws.briefing[id]) ? (ws.briefing[id] as string[]).some((s) => s.trim()) : Boolean((ws.briefing[id] as string).trim());
  if (!o || !filled) return null;
  const cls = o === 'user' ? 'text-positive border-positive/40' : o === 'page' ? 'text-primary border-primary/40' : 'text-on-surface-variant border-outline-variant';
  return <span className={`font-mono text-[11px] px-1.5 py-0.5 rounded border ${cls}`}>{ORIGIN_LABEL[o]}</span>;
}

function FieldInput({ ws, def, onField, rows = 2 }: { ws: OfferWorkspace; def: BriefingFieldDef; onField: (id: BriefingFieldId, v: string | string[]) => void; rows?: number }) {
  const value = ws.briefing[def.id];
  const isList = LIST_FIELDS.has(def.id);
  const id = `bf-${def.id}`;
  return (
    <div className="flex flex-col gap-1 min-w-0">
      <div className="flex items-center gap-2 flex-wrap">
        <label htmlFor={id} className="font-label text-label-lg text-on-surface">
          {def.label}
          {!def.required && <span className="text-on-surface-variant"> (opcional)</span>}
        </label>
        <OriginBadge ws={ws} id={def.id} />
      </div>
      <textarea
        id={id}
        rows={isList ? Math.max(rows, 3) : rows}
        value={isList ? (value as string[]).join('\n') : (value as string)}
        placeholder={def.hint}
        onChange={(e) => onField(def.id, e.target.value)}
        className={`${inputCls} resize-y`}
      />
    </div>
  );
}

function BriefingWizard({ ws, progress, onField }: { ws: OfferWorkspace; progress: ReturnType<typeof briefingProgress>; onField: (id: BriefingFieldId, v: string | string[]) => void }) {
  const [open, setOpen] = useState(progress.pct < 100);
  const [groupIdx, setGroupIdx] = useState(() => {
    const i = BRIEFING_GROUPS.findIndex((g) => g.fields.some((f) => progress.missing.some((m) => m.id === f.id)));
    return i < 0 ? 0 : i;
  });
  const group = BRIEFING_GROUPS[groupIdx];
  return (
    <section className={box} aria-labelledby="briefing-title">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h2 id="briefing-title" className="font-headline text-title-md text-on-surface">Assistente de briefing</h2>
          <span className="font-body text-body-md text-on-surface-variant">
            {progress.filled} de {progress.total} campos essenciais preenchidos
          </span>
        </div>
        <button type="button" className={btn} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          {open ? 'Fechar assistente' : 'Abrir assistente'}
        </button>
      </div>
      <div className="mt-2 h-2 rounded bg-surface-container-high overflow-hidden" role="progressbar" aria-label="Progresso do briefing" aria-valuenow={progress.pct} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full bg-primary transition-all" style={{ width: `${progress.pct}%` }} />
      </div>
      {open && (
        <div className="mt-gutter-md flex flex-col gap-gutter-md">
          <ol className="flex flex-wrap gap-1" aria-label="Passos do briefing">
            {BRIEFING_GROUPS.map((g, i) => {
              const done = g.fields.filter((f) => f.required).every((f) => !progress.missing.some((m) => m.id === f.id));
              return (
                <li key={g.id}>
                  <button
                    type="button"
                    aria-current={i === groupIdx ? 'step' : undefined}
                    onClick={() => setGroupIdx(i)}
                    className={`px-2.5 py-1 rounded font-label text-label-sm border ${i === groupIdx ? 'border-primary text-primary' : 'border-outline-variant text-on-surface-variant'}`}
                  >
                    {done ? '✓ ' : `${i + 1}. `}
                    {g.title}
                  </button>
                </li>
              );
            })}
          </ol>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
            {group.fields.map((f) => (
              <FieldInput key={f.id} ws={ws} def={f} onField={onField} />
            ))}
          </div>
          <div className="flex justify-between gap-2">
            <button type="button" className={btn} disabled={groupIdx === 0} onClick={() => setGroupIdx((i) => i - 1)}>
              Anterior
            </button>
            <button type="button" className={btnPrimary} onClick={() => (groupIdx < BRIEFING_GROUPS.length - 1 ? setGroupIdx((i) => i + 1) : setOpen(false))}>
              {groupIdx < BRIEFING_GROUPS.length - 1 ? 'Seguinte' : 'Concluir'}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

const CARDS: { title: string; icon: string; fields: BriefingFieldId[] }[] = [
  { title: 'Avatar', icon: 'person', fields: ['avatar'] },
  { title: 'Mercado', icon: 'public', fields: ['niche', 'market'] },
  { title: 'Mecanismo', icon: 'settings_suggest', fields: ['mechanism', 'positioning'] },
  { title: 'Ângulo', icon: 'campaign', fields: ['angle'] },
  { title: 'Crença', icon: 'lightbulb', fields: ['belief'] },
  { title: 'Prova', icon: 'verified', fields: ['proof'] },
  { title: 'Dores', icon: 'healing', fields: ['problem', 'pains'] },
  { title: 'Composição do kit', icon: 'inventory_2', fields: ['mainProduct', 'deliverables', 'bonuses'] },
  { title: 'Funil', icon: 'filter_alt', fields: ['price', 'guarantee', 'orderBumps', 'upsells', 'downsells'] },
];

function OverviewCards({ ws, onField }: { ws: OfferWorkspace; onField: (id: BriefingFieldId, v: string | string[]) => void }) {
  return (
    <section aria-label="Visão geral" className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-gutter-md">
      {CARDS.map((c) => (
        <article key={c.title} className={`${box} flex flex-col gap-gutter-sm min-w-0`}>
          <h3 className="font-headline text-title-md text-on-surface inline-flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">{c.icon}</span>
            {c.title}
          </h3>
          {c.fields.map((id) => (
            <FieldInput key={id} ws={ws} def={{ ...FIELD_BY_ID.get(id)!, required: true }} onField={onField} rows={2} />
          ))}
        </article>
      ))}
    </section>
  );
}

// ---------------------------------------------------------------------------

function FunnelCalculator({ ws, onCalc }: { ws: OfferWorkspace; onCalc: (c: OfferWorkspace['calc']) => void }) {
  const c = ws.calc;
  const r = useMemo(() => simulateFunnel(c), [c]);
  const cur = ws.briefing.currency.trim().toUpperCase() || 'EUR';
  const money = (v: number) => {
    try {
      return v.toLocaleString('pt-PT', { style: 'currency', currency: cur });
    } catch {
      return `${v.toLocaleString('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${cur}`;
    }
  };
  const num = (v: string) => (v.trim() === '' ? 0 : Number(v.replace(',', '.')));
  const briefPrice = parsePrice(ws.briefing.price);
  const setItem = (id: string, p: Partial<FunnelItem>) => onCalc({ ...c, items: c.items.map((i) => (i.id === id ? { ...i, ...p } : i)) });
  const addItem = (kind: FunnelItem['kind']) =>
    onCalc({ ...c, items: [...c.items, { id: `fi-${Date.now().toString(36)}-${c.items.length}`, kind, name: '', price: 0, takeRatePct: kind === 'bump' ? 20 : 10 }] });
  const fromBriefing = () => {
    const items: FunnelItem[] = [
      ...ws.briefing.orderBumps.filter((s) => s.trim()).map((name, i) => ({ id: `fi-b${i}-${Date.now().toString(36)}`, kind: 'bump' as const, name, price: 0, takeRatePct: 20 })),
      ...ws.briefing.upsells.filter((s) => s.trim()).map((name, i) => ({ id: `fi-u${i}-${Date.now().toString(36)}`, kind: 'upsell' as const, name, price: 0, takeRatePct: 10 })),
      ...ws.briefing.downsells.filter((s) => s.trim()).map((name, i) => ({ id: `fi-d${i}-${Date.now().toString(36)}`, kind: 'downsell' as const, name, price: 0, takeRatePct: 10 })),
    ];
    onCalc({ ...c, mainPrice: briefPrice || c.mainPrice, items: items.length ? items : c.items });
  };
  const KIND: Record<FunnelItem['kind'], string> = { bump: 'Order bump', upsell: 'Upsell', downsell: 'Downsell' };
  const numInput = (aria: string, value: number, on: (v: number) => void, step = '0.01') => (
    <input aria-label={aria} type="number" inputMode="decimal" min={0} step={step} value={Number.isFinite(value) ? value : 0} onChange={(e) => on(num(e.target.value))} className={inputCls} />
  );

  return (
    <section className={box} aria-labelledby="calc-title">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
        <div>
          <h2 id="calc-title" className="font-headline text-title-md text-on-surface">Calculadora de ticket médio</h2>
          <p className="mt-1 inline-flex items-center gap-1.5 px-2 py-1 rounded border border-primary/50 bg-primary-container/30 font-label text-label-sm text-on-surface">
            <span className="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">science</span>
            Simulação — não são resultados reais
          </p>
        </div>
        <button type="button" className={btn} onClick={fromBriefing} title="Usa o preço e os bumps, upsells e downsells escritos no briefing">
          Preencher a partir do briefing
        </button>
      </div>

      <div className="mt-gutter-md grid grid-cols-2 lg:grid-cols-4 gap-gutter-sm">
        <label className="flex flex-col gap-1"><span className={label}>Preço principal</span>{numInput('Preço principal', c.mainPrice, (v) => onCalc({ ...c, mainPrice: v }))}</label>
        <label className="flex flex-col gap-1"><span className={label}>Compradores (simulados)</span>{numInput('Compradores simulados', c.buyers, (v) => onCalc({ ...c, buyers: v }), '1')}</label>
        <label className="flex flex-col gap-1"><span className={label}>Taxa da plataforma %</span>{numInput('Taxa da plataforma em percentagem', c.feePct, (v) => onCalc({ ...c, feePct: v }))}</label>
        <label className="flex flex-col gap-1"><span className={label}>Taxa fixa / transação</span>{numInput('Taxa fixa por transação', c.feeFixed, (v) => onCalc({ ...c, feeFixed: v }))}</label>
      </div>

      <div className="mt-gutter-md flex flex-col gap-2">
        {c.items.length === 0 && <p className="font-body text-body-md text-on-surface-variant">Sem bumps, upsells nem downsells. Adicione abaixo ou preencha a partir do briefing.</p>}
        {c.items.map((it) => (
          <div key={it.id} className="grid grid-cols-2 sm:grid-cols-[7rem_1fr_7rem_7rem_auto] gap-2 items-end">
            <span className="font-label text-label-sm text-on-surface-variant self-center">{KIND[it.kind]}</span>
            <input aria-label={`Nome do ${KIND[it.kind]}`} value={it.name} placeholder="Nome" onChange={(e) => setItem(it.id, { name: e.target.value })} className={`${inputCls} col-span-1`} />
            <label className="flex flex-col gap-0.5"><span className={label}>Preço</span>{numInput(`Preço do ${KIND[it.kind]} ${it.name}`, it.price, (v) => setItem(it.id, { price: v }))}</label>
            <label className="flex flex-col gap-0.5"><span className={label}>Adesão %</span>{numInput(`Taxa de adesão do ${KIND[it.kind]} ${it.name}`, it.takeRatePct, (v) => setItem(it.id, { takeRatePct: v }), '1')}</label>
            <button type="button" className={btn} aria-label={`Remover ${KIND[it.kind]} ${it.name}`} onClick={() => onCalc({ ...c, items: c.items.filter((i) => i.id !== it.id) })}>
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">delete</span>
            </button>
          </div>
        ))}
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btn} onClick={() => addItem('bump')}>+ Order bump</button>
          <button type="button" className={btn} onClick={() => addItem('upsell')}>+ Upsell</button>
          <button type="button" className={btn} onClick={() => addItem('downsell')}>+ Downsell</button>
        </div>
      </div>

      <dl className="mt-gutter-md grid grid-cols-2 lg:grid-cols-4 gap-gutter-sm">
        {[
          ['Ticket médio bruto', money(r.aovGross), true],
          ['Ticket médio líquido', money(r.aovNet), true],
          ['Receita bruta simulada', money(r.gross), false],
          ['Taxas simuladas', money(r.fees), false],
          ['Oferta principal', money(r.grossMain), false],
          ['Order bumps', money(r.grossBumps), false],
          ['Upsells', money(r.grossUpsells), false],
          ['Downsells', money(r.grossDownsells), false],
        ].map(([k, v, strong]) => (
          <div key={k as string} className="p-2 rounded bg-surface-container-low border border-outline-variant min-w-0">
            <dt className={label}>{k}</dt>
            <dd className={`font-headline ${strong ? 'text-title-md text-primary' : 'text-title-md text-on-surface'} break-words`}>{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 font-body text-body-md text-on-surface-variant">
        Downsells calculados sobre quem recusou os upsells. Os valores dependem apenas das taxas que escreveu: não são previsões nem dados de vendas.
      </p>
    </section>
  );
}

// ---------------------------------------------------------------------------

function CopyStep({ ws, onCopy }: { ws: OfferWorkspace; onCopy: (c: OfferWorkspace['copy']) => void }) {
  const b = ws.briefing;
  const ref: [string, string][] = [
    ['Transformação', b.transformation],
    ['Mecanismo', b.mechanism],
    ['Ângulo', b.angle],
    ['Crença', b.belief],
    ['Prova disponível', b.proof],
  ];
  return (
    <section className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-md">
      <div className={`${box} lg:col-span-2 flex flex-col gap-gutter-sm`}>
        <h2 className="font-headline text-title-md text-on-surface">Copy</h2>
        <label className="flex flex-col gap-1">
          <span className="font-label text-label-lg text-on-surface">Headline</span>
          <textarea rows={2} value={ws.copy.headline} onChange={(e) => onCopy({ ...ws.copy, headline: e.target.value })} className={inputCls} placeholder="A promessa principal, com o seu mecanismo." />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-label text-label-lg text-on-surface">Subheadline</span>
          <textarea rows={2} value={ws.copy.subheadline} onChange={(e) => onCopy({ ...ws.copy, subheadline: e.target.value })} className={inputCls} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-label text-label-lg text-on-surface">Ganchos (um por linha)</span>
          <textarea rows={4} value={ws.copy.hooks.join('\n')} onChange={(e) => onCopy({ ...ws.copy, hooks: e.target.value.split('\n') })} className={inputCls} />
        </label>
        <p className="font-body text-body-md text-on-surface-variant">Escreva com as suas palavras. Não use provas, números ou depoimentos que não tenha.</p>
      </div>
      <aside className={`${box} flex flex-col gap-2`} aria-label="Referência do briefing">
        <h3 className={label}>Do seu briefing</h3>
        {ref.map(([k, v]) => (
          <div key={k}>
            <div className="font-label text-label-sm text-on-surface-variant">{k}</div>
            <div className="font-body text-body-md text-on-surface break-words">{v.trim() || '—'}</div>
          </div>
        ))}
      </aside>
    </section>
  );
}

function CompetitionStep({
  linked,
  missingIds,
  minedOffers,
  currentIds,
  onLink,
}: {
  linked: WatchedOffer[];
  missingIds: string[];
  minedOffers: WatchedOffer[];
  currentIds: string[];
  onLink: (ids: string[]) => void;
}) {
  const [pick, setPick] = useState('');
  const available = minedOffers.filter((o) => !currentIds.includes(o.id));
  return (
    <section className={`${box} flex flex-col gap-gutter-md`}>
      <div>
        <h2 className="font-headline text-title-md text-on-surface">Concorrência</h2>
        <p className="font-body text-body-md text-on-surface-variant">
          Ofertas mineradas usadas como referência. Servem para se diferenciar: não copie marca, textos, mecanismo nem provas.
        </p>
      </div>
      <div className="flex flex-col sm:flex-row gap-2">
        <select aria-label="Escolher oferta minerada" value={pick} onChange={(e) => setPick(e.target.value)} className={inputCls}>
          <option value="">Ligar uma oferta minerada…</option>
          {available.map((o) => (
            <option key={o.id} value={o.id}>
              {o.title}
              {o.isFictionalDemo ? ' (exemplo fictício)' : ''}
            </option>
          ))}
        </select>
        <button type="button" className={btnPrimary} disabled={!pick} onClick={() => { onLink([...currentIds, pick]); setPick(''); }}>
          Ligar
        </button>
      </div>
      {missingIds.length > 0 && (
        <p className="font-body text-body-md text-on-surface-variant">{missingIds.length} oferta(s) ligada(s) já não estão na Mineração.</p>
      )}
      {linked.length === 0 ? (
        <p className="font-body text-body-md text-on-surface-variant">Nenhuma oferta ligada.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[32rem] text-left border-collapse">
            <thead>
              <tr>
                <th className={`${label} p-2 border-b border-outline-variant`}>Campo</th>
                {linked.map((o) => (
                  <th key={o.id} className="p-2 border-b border-outline-variant font-label text-label-lg text-on-surface align-top">
                    <div className="flex items-start justify-between gap-2">
                      <span className="break-words">{o.title}{o.isFictionalDemo ? ' · exemplo fictício' : ''}</span>
                      <button type="button" className="text-on-surface-variant hover:text-on-surface" aria-label={`Desligar ${o.title}`} onClick={() => onLink(currentIds.filter((id) => id !== o.id))}>
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">link_off</span>
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {INTEL_COMPARE_ROWS.map((row) => (
                <tr key={row.label}>
                  <th scope="row" className="p-2 border-b border-outline-variant font-label text-label-sm text-on-surface-variant align-top">{row.label}</th>
                  {linked.map((o) => (
                    <td key={o.id} className="p-2 border-b border-outline-variant font-body text-body-md text-on-surface align-top break-words">{row.value(o) || '—'}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

const MODULES: Record<'sales-page' | 'creatives' | 'deliverables', { section: NavSectionId; title: string; text: string; icon: string }> = {
  'sales-page': { section: 'sales-pages', title: 'Página de vendas', text: 'Crie ou edite a página no módulo Páginas de vendas.', icon: 'web' },
  creatives: { section: 'creatives', title: 'Criativos', text: 'Abra o Estúdio de criativos para criar os anúncios desta oferta.', icon: 'palette' },
  deliverables: { section: 'deliverables', title: 'Entregáveis', text: 'Abra o módulo Entregáveis para produzir o kit descrito no briefing.', icon: 'inventory_2' },
};

function CreativesStep({ count, onOpen, onAll }: { count: number; onOpen: () => void; onAll: () => void }) {
  return (
    <section className={`${box} flex flex-col gap-gutter-md`}>
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
        <div>
          <h2 className="font-headline text-title-md text-on-surface">Criativos</h2>
          <p className="font-body text-body-md text-on-surface-variant">
            A fábrica usa este briefing: ângulos, textos, mockups, infográficos, carrosséis e stories, em 1:1, 4:5, 9:16 e 16:9. O que faltar fica "Por escrever".
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button type="button" className={btnPrimary} onClick={onOpen}>
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">auto_awesome_mosaic</span>Abrir a fábrica de criativos
          </button>
          <button type="button" className={btn} onClick={onAll}>Todos os criativos</button>
        </div>
      </div>
      <p className="font-body text-body-md text-on-surface-variant">
        {count === 0 ? 'Ainda não há criativos deste projeto.' : `${count} criativo${count === 1 ? '' : 's'} deste projeto na biblioteca.`}
      </p>
    </section>
  );
}

function SalesPageStep({ pages, onOpen, onCreate, onAll }: { pages: { id: string; title: string; status: string }[]; onOpen: (id: string) => void; onCreate: () => void; onAll: () => void }) {
  return (
    <section className={`${box} flex flex-col gap-gutter-md`}>
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
        <div>
          <h2 className="font-headline text-title-md text-on-surface">Página de vendas</h2>
          <p className="font-body text-body-md text-on-surface-variant">
            Crie a página com o clonador: escolha a arquitetura de uma página de referência e o texto vem deste briefing. O que faltar fica "Por escrever".
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button type="button" className={btnPrimary} onClick={onCreate}>
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">add</span>Criar com o clonador
          </button>
          <button type="button" className={btn} onClick={onAll}>Todas as páginas</button>
        </div>
      </div>
      {pages.length === 0 ? (
        <p className="font-body text-body-md text-on-surface-variant">Ainda não há páginas ligadas a este projeto.</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {pages.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 p-2 rounded border border-outline-variant">
              <span className="font-body text-body-md text-on-surface">{p.title} <span className="text-on-surface-variant">· {p.status}</span></span>
              <button type="button" className={btn} onClick={() => onOpen(p.id)}>Abrir no editor</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ModuleStep({ step, onOpen }: { step: WorkspaceStepId; onOpen: (s: NavSectionId) => void }) {
  const m = MODULES[step as keyof typeof MODULES];
  return (
    <section className={`${box} flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md`}>
      <div className="flex items-start gap-3">
        <span className="material-symbols-outlined text-[24px] text-primary" aria-hidden="true">{m.icon}</span>
        <div>
          <h2 className="font-headline text-title-md text-on-surface">{m.title}</h2>
          <p className="font-body text-body-md text-on-surface-variant">{m.text}</p>
        </div>
      </div>
      <button type="button" className={btnPrimary} onClick={() => onOpen(m.section)}>
        Abrir {m.title}
        <span className="material-symbols-outlined text-[15px]" aria-hidden="true">arrow_forward</span>
      </button>
    </section>
  );
}

function ComingSoon({ step }: { step: WorkspaceStepId }) {
  const isCheckout = step === 'checkout';
  return (
    <section className={`${box} border-dashed`}>
      <h2 className="font-headline text-title-md text-on-surface">{isCheckout ? 'Checkout' : 'Métricas'} · em breve ({isCheckout ? 'M11' : 'M12'})</h2>
      <p className="font-body text-body-md text-on-surface-variant">
        {isCheckout
          ? 'A ligação ao checkout chega numa fase seguinte. Até lá, use a calculadora da Visão geral para simular o funil.'
          : 'As métricas só aparecem quando houver dados reais de vendas e anúncios ligados. Não são mostrados números inventados.'}
      </p>
    </section>
  );
}

function VersionsPanel({ ws, viewId, onView, onRestore }: { ws: OfferWorkspace; viewId: string | null; onView: (id: string | null) => void; onRestore: (id: string) => void }) {
  const viewing = ws.versions.find((v) => v.id === viewId) ?? null;
  const list = [...ws.versions].reverse();
  return (
    <section className={`${box} flex flex-col gap-gutter-sm`} aria-labelledby="versions-title">
      <h2 id="versions-title" className="font-headline text-title-md text-on-surface">Histórico de versões</h2>
      <p className="font-body text-body-md text-on-surface-variant">
        Até {MAX_WORKSPACE_VERSIONS} versões. Há uma automática no máximo a cada 10 minutos de edição. Voltar a uma versão guarda primeiro o estado atual.
      </p>
      <ul className="flex flex-col gap-1 max-h-72 overflow-y-auto">
        {list.map((v, i) => (
          <li key={v.id} className={`flex flex-wrap items-center justify-between gap-2 p-2 rounded border ${v.id === viewId ? 'border-primary' : 'border-outline-variant'}`}>
            <span className="font-body text-body-md text-on-surface">
              {fmtDate(v.createdAt)} · {SOURCE_LABEL[v.source]}
              {v.label ? ` · ${v.label}` : ''}
              {i === 0 ? ' · mais recente' : ''}
            </span>
            <span className="flex gap-2">
              <button type="button" className={btn} onClick={() => onView(v.id === viewId ? null : v.id)}>{v.id === viewId ? 'Fechar' : 'Ver'}</button>
              <button type="button" className={btn} onClick={() => onRestore(v.id)}>Voltar a esta versão</button>
            </span>
          </li>
        ))}
      </ul>
      {viewing && (
        <div className="p-2 rounded bg-surface-container-low border border-outline-variant">
          <div className={label}>{viewing.snapshot.name}</div>
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 mt-1">
            {BRIEFING_FIELDS.filter((f) => {
              const v = viewing.snapshot.briefing[f.id];
              return Array.isArray(v) ? v.some((s) => s.trim()) : Boolean(v?.trim());
            }).map((f) => {
              const v = viewing.snapshot.briefing[f.id];
              return (
                <div key={f.id} className="min-w-0">
                  <dt className="font-label text-label-sm text-on-surface-variant">{f.label}</dt>
                  <dd className="font-body text-body-md text-on-surface break-words">{Array.isArray(v) ? v.filter((s) => s.trim()).join(' · ') : v}</dd>
                </div>
              );
            })}
          </dl>
        </div>
      )}
    </section>
  );
}
