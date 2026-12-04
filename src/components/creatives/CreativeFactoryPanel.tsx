import React, { useEffect, useMemo, useState } from 'react';
import type { CreativeAsset, CreativeFormat, OfferRecord } from '../../types/radar';
import type { OfferWorkspace } from '../../lib/offers/workspace';
import {
  FORMAT_LABEL,
  FORMATS,
  MAX_BATCH,
  OBJECTIVE_LABEL,
  TEMPLATES,
  addLibraryItem,
  anglesFromBrief,
  briefFromOffer,
  buildVariants,
  libraryBytes,
  regenerateCreative,
  type AdAngle,
  type CreativeLibraryItem,
  type CreativeObjective,
  type CreativeTemplateId,
} from '../../lib/creatives/factory';
import { fileToLibraryDataUrl } from '../../lib/creatives/render';
import { estimateAiAngles, generateAiAngles } from '../../lib/creatives/anglesClient';
import { CreativeCanvas, box, btn, btnPrimary, inputCls, label } from './CreativeCanvas';

export type FactoryOffer = OfferRecord & { workspace: OfferWorkspace };

const LIBRARY_WARN_BYTES = 2_500_000;

export const CreativeFactoryPanel: React.FC<{
  offers: FactoryOffer[];
  initialOfferId?: string;
  accentFor: (offerId: string) => string | undefined;
  onSave: (assets: CreativeAsset[]) => void;
  onUpdateLibrary: (offerId: string, lib: CreativeLibraryItem[]) => void;
  onClose: () => void;
  onOpenOffers: () => void;
}> = ({ offers, initialOfferId, accentFor, onSave, onUpdateLibrary, onClose, onOpenOffers }) => {
  const [offerId, setOfferId] = useState(initialOfferId && offers.some((o) => o.id === initialOfferId) ? initialOfferId : offers[0]?.id ?? '');
  const offer = offers.find((o) => o.id === offerId) ?? null;
  const lib = offer?.creativeLibrary ?? [];
  const [objective, setObjective] = useState<CreativeObjective>('conversao');
  const [accent, setAccent] = useState('#FF5A4E');
  const [imageId, setImageId] = useState<string | undefined>();
  const [logoId, setLogoId] = useState<string | undefined>();
  const [aiAngles, setAiAngles] = useState<AdAngle[]>([]);
  const [excluded, setExcluded] = useState<Set<string>>(new Set());
  const [templates, setTemplates] = useState<Set<CreativeTemplateId>>(new Set(['ebook-mockup', 'infographic', 'typographic']));
  const [formats, setFormats] = useState<Set<CreativeFormat>>(new Set(['1:1', '4:5', '9:16']));
  const [perTemplate, setPerTemplate] = useState(2);
  const [batch, setBatch] = useState<CreativeAsset[] | null>(null);
  const [keep, setKeep] = useState<Set<string>>(new Set());
  const [notice, setNotice] = useState<string | null>(null);
  const [aiState, setAiState] = useState<{ phase: 'idle' | 'estimating' | 'confirm' | 'running'; estimate?: string }>({ phase: 'idle' });

  useEffect(() => {
    if (initialOfferId && offers.some((o) => o.id === initialOfferId)) setOfferId(initialOfferId);
  }, [initialOfferId, offers]);

  useEffect(() => {
    setAccent(accentFor(offerId) ?? '#FF5A4E');
    setAiAngles([]);
    setExcluded(new Set());
    setBatch(null);
    setNotice(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offerId]);

  useEffect(() => {
    setImageId((cur) => (cur && lib.some((x) => x.id === cur) ? cur : lib.find((x) => x.kind === 'image')?.id));
    setLogoId((cur) => (cur && lib.some((x) => x.id === cur) ? cur : lib.find((x) => x.kind === 'logo')?.id));
  }, [lib]);

  const brief = useMemo(() => {
    if (!offer) return null;
    return { ...briefFromOffer(offer, objective, accent), productImageId: imageId, logoId };
  }, [offer, objective, accent, imageId, logoId]);

  const ruleAngles = useMemo(() => (brief ? anglesFromBrief(brief) : []), [brief]);
  const allAngles = [...aiAngles, ...ruleAngles];
  const angles = allAngles.filter((a) => !excluded.has(a.label));

  const planned = useMemo(() => {
    let n = 0;
    for (const t of TEMPLATES) {
      if (!templates.has(t.id)) continue;
      const f = t.formats.filter((x) => formats.has(x)).length || 1;
      n += f * perTemplate;
    }
    return Math.min(n, MAX_BATCH);
  }, [templates, formats, perTemplate]);

  if (offers.length === 0) {
    return (
      <section className={`${box} flex flex-col gap-2`} aria-labelledby="fabrica-title">
        <div className="flex items-center justify-between gap-2">
          <h2 id="fabrica-title" className="font-headline text-title-md text-on-surface">Fábrica de criativos</h2>
          <button type="button" className={btn} onClick={onClose}>Fechar</button>
        </div>
        <p className="font-body text-body-md text-on-surface-variant">
          A fábrica usa o briefing de um projeto de oferta. Crie ou abra um projeto em Ofertas e volte aqui.
        </p>
        <button type="button" className={`${btnPrimary} self-start`} onClick={onOpenOffers}>Ir para Ofertas</button>
      </section>
    );
  }

  const upload = async (e: React.ChangeEvent<HTMLInputElement>, kind: 'image' | 'logo') => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !offer) return;
    if (!/^image\/(png|jpeg|webp|gif|avif)$/.test(file.type)) {
      setNotice('Use uma imagem PNG, JPEG, WebP, GIF ou AVIF (SVG não é aceite).');
      return;
    }
    try {
      const url = await fileToLibraryDataUrl(file, kind);
      const next = addLibraryItem(lib, { kind, label: file.name.slice(0, 60), url }, new Date().toISOString());
      onUpdateLibrary(offer.id, next);
      if (kind === 'image') setImageId(next[0].id);
      else setLogoId(next[0].id);
      setNotice(null);
    } catch {
      setNotice('Não foi possível ler a imagem.');
    }
  };

  const askAi = async () => {
    if (!brief) return;
    setAiState({ phase: 'estimating' });
    const r = await estimateAiAngles(brief);
    if (!r.ok) {
      setAiState({ phase: 'idle' });
      setNotice(r.reason);
      return;
    }
    const est = r.estimateUsd === null ? 'custo não estimado para este modelo' : `cerca de ${r.estimateUsd < 0.01 ? (r.estimateUsd * 100).toFixed(2) + ' cêntimos de USD' : r.estimateUsd.toFixed(3) + ' USD'}`;
    setAiState({ phase: 'confirm', estimate: `${est} (${r.model})` });
  };

  const runAi = async () => {
    if (!brief) return;
    setAiState({ phase: 'running' });
    const r = await generateAiAngles(brief, 4);
    setAiState({ phase: 'idle' });
    if (!r.ok) {
      setNotice(r.reason);
      return;
    }
    setAiAngles(r.angles);
    setNotice(`${r.angles.length} ângulos da IA acrescentados${r.discarded ? ` (${r.discarded} descartados por não respeitarem as regras)` : ''}. Reveja antes de usar.`);
  };

  const generate = () => {
    if (!brief) return;
    if (templates.size === 0) {
      setNotice('Escolha pelo menos um modelo.');
      return;
    }
    if (angles.length === 0) {
      setNotice('Inclua pelo menos um ângulo.');
      return;
    }
    const list = buildVariants({ brief, angles, templates: TEMPLATES.filter((t) => templates.has(t.id)).map((t) => t.id), formats: FORMATS.filter((f) => formats.has(f)), perTemplate, nowIso: new Date().toISOString() });
    setBatch(list);
    setKeep(new Set(list.map((a) => a.id)));
    setNotice(null);
  };

  const regenOne = (id: string) => {
    if (!brief || !batch) return;
    setBatch(batch.map((a) => (a.id === id ? regenerateCreative(a, brief, angles, new Date().toISOString()) : a)));
  };

  const save = () => {
    if (!batch) return;
    const chosen = batch.filter((a) => keep.has(a.id));
    if (chosen.length === 0) return;
    onSave(chosen);
    setBatch(null);
    setNotice(`${chosen.length} criativos guardados na biblioteca.`);
  };

  const toggle = <T,>(set: Set<T>, v: T, fn: (s: Set<T>) => void) => {
    const n = new Set(set);
    if (n.has(v)) n.delete(v);
    else n.add(v);
    fn(n);
  };

  const bytes = libraryBytes(lib);

  return (
    <section className={`${box} flex flex-col gap-gutter-md`} aria-labelledby="fabrica-title">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="fabrica-title" className="font-headline text-title-md text-on-surface">Fábrica de criativos</h2>
          <p className="font-body text-body-md text-on-surface-variant max-w-2xl">
            Os textos vêm do briefing do projeto. Nada de testemunhos, resultados, números, selos ou contagens que não estejam no briefing. O que falta fica "Por escrever".
          </p>
        </div>
        <button type="button" className={btn} onClick={onClose}>Fechar</button>
      </div>

      {notice && <p role="status" className="p-2 rounded border border-outline-variant bg-surface-container-low font-body text-body-md text-on-surface">{notice}</p>}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-sm">
        <label className="flex flex-col gap-1">
          <span className={label}>Projeto de oferta</span>
          <select className={inputCls} value={offerId} onChange={(e) => setOfferId(e.target.value)}>
            {offers.map((o) => (
              <option key={o.id} value={o.id}>{o.workspace.name || o.name}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className={label}>Objetivo da campanha</span>
          <select className={inputCls} value={objective} onChange={(e) => setObjective(e.target.value as CreativeObjective)}>
            {(Object.keys(OBJECTIVE_LABEL) as CreativeObjective[]).map((k) => (
              <option key={k} value={k}>{OBJECTIVE_LABEL[k]}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className={label}>Cor da marca</span>
          <span className="flex items-center gap-2">
            <input type="color" aria-label="Cor da marca" value={accent} onChange={(e) => setAccent(e.target.value)} className="h-9 w-12 rounded border border-outline-variant bg-transparent" />
            <span className="font-mono text-mono-sm text-on-surface-variant">{accent}</span>
          </span>
        </label>
      </div>

      {/* Biblioteca do projeto */}
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className={label}>Biblioteca do projeto ({lib.length})</span>
          <div className="flex flex-wrap gap-2">
            <label className={`${btn} cursor-pointer`}>
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">add_photo_alternate</span>Enviar imagem do produto
              <input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" className="sr-only" onChange={(e) => upload(e, 'image')} />
            </label>
            <label className={`${btn} cursor-pointer`}>
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">badge</span>Enviar logótipo
              <input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" className="sr-only" onChange={(e) => upload(e, 'logo')} />
            </label>
          </div>
        </div>
        {lib.length === 0 ? (
          <p className="font-body text-body-md text-on-surface-variant">Sem imagens: os mockups mostram um marcador com o nome do produto.</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {lib.map((item) => {
              const selected = item.kind === 'image' ? imageId === item.id : logoId === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    aria-pressed={selected}
                    title={item.label}
                    onClick={() => (item.kind === 'image' ? setImageId(selected ? undefined : item.id) : setLogoId(selected ? undefined : item.id))}
                    className={`relative w-16 h-16 rounded border-2 overflow-hidden bg-white ${selected ? 'border-primary' : 'border-outline-variant'}`}
                  >
                    <img src={item.url} alt={item.label} className={`w-full h-full ${item.kind === 'logo' ? 'object-contain p-1' : 'object-cover'}`} />
                    <span className="absolute bottom-0 inset-x-0 bg-black/60 text-white text-[10px] leading-tight">{item.kind === 'logo' ? 'logótipo' : 'imagem'}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {bytes > LIBRARY_WARN_BYTES && (
          <p className="font-body text-body-md text-error">A biblioteca ocupa {(bytes / 1_000_000).toFixed(1)} MB neste browser. Com sessão iniciada, as imagens vão para o Storage da conta; sem sessão, o espaço do browser (≈5 MB) pode esgotar.</p>
        )}
      </div>

      {/* Ângulos */}
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className={label}>Ângulos ({angles.length} de {allAngles.length})</span>
          {aiState.phase === 'confirm' ? (
            <span className="flex flex-wrap items-center gap-2">
              <span className="font-body text-body-md text-on-surface">Custo estimado: {aiState.estimate}.</span>
              <button type="button" className={btnPrimary} onClick={runAi}>Confirmar e gerar</button>
              <button type="button" className={btn} onClick={() => setAiState({ phase: 'idle' })}>Cancelar</button>
            </span>
          ) : (
            <button type="button" className={btn} onClick={askAi} disabled={aiState.phase !== 'idle'}>
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">auto_awesome</span>
              {aiState.phase === 'estimating' ? 'A estimar…' : aiState.phase === 'running' ? 'A gerar…' : 'Gerar ângulos com IA (opcional)'}
            </button>
          )}
        </div>
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {allAngles.map((a) => (
            <li key={a.label} className="p-2 rounded border border-outline-variant bg-surface-container-low">
              <label className="flex items-start gap-2">
                <input type="checkbox" className="mt-1" checked={!excluded.has(a.label)} onChange={() => toggle(excluded, a.label, setExcluded)} aria-label={`Incluir ângulo ${a.label}`} />
                <span className="flex flex-col">
                  <span className="font-mono text-mono-sm text-primary uppercase">
                    {a.label}
                    {a.source === 'ai' ? ' · hipótese da IA' : ' · do briefing'}
                  </span>
                  <span className="font-body text-body-md text-on-surface">{a.hook}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </div>

      {/* Modelos e formatos */}
      <fieldset className="flex flex-col gap-2">
        <legend className={label}>Modelos</legend>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {TEMPLATES.map((t) => (
            <label key={t.id} className={`p-2 rounded border flex items-start gap-2 ${templates.has(t.id) ? 'border-primary' : 'border-outline-variant'}`}>
              <input type="checkbox" className="mt-1" checked={templates.has(t.id)} onChange={() => toggle(templates, t.id, setTemplates)} />
              <span className="flex flex-col">
                <span className="font-label text-label-lg text-on-surface">{t.label}</span>
                <span className="font-body text-body-md text-on-surface-variant">{t.text}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex flex-wrap items-end gap-gutter-md">
        <fieldset className="flex flex-col gap-1">
          <legend className={label}>Formatos</legend>
          <div className="flex flex-wrap gap-2">
            {FORMATS.map((f) => (
              <label key={f} className={`px-2.5 py-1.5 rounded border flex items-center gap-1.5 ${formats.has(f) ? 'border-primary' : 'border-outline-variant'}`}>
                <input type="checkbox" checked={formats.has(f)} onChange={() => toggle(formats, f, setFormats)} />
                <span className="font-label text-label-sm text-on-surface">{FORMAT_LABEL[f]}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className="flex flex-col gap-1">
          <span className={label}>Variantes por modelo</span>
          <select className={inputCls} value={perTemplate} onChange={(e) => setPerTemplate(Number(e.target.value))}>
            {[1, 2, 3, 4].map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </label>
        <button type="button" className={btnPrimary} onClick={generate}>
          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">dashboard_customize</span>Gerar {planned} variantes
        </button>
      </div>
      <p className="font-body text-body-md text-on-surface-variant">Os stories são só 9:16 e o carrossel só 1:1 e 4:5. Máximo {MAX_BATCH} por lote. Sem custo: as imagens são desenhadas no browser.</p>

      {batch && (
        <div className="flex flex-col gap-gutter-sm border-t border-outline-variant pt-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className={label}>Lote gerado · {keep.size} de {batch.length} escolhidos</span>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={btn} onClick={() => setKeep(keep.size === batch.length ? new Set() : new Set(batch.map((a) => a.id)))}>
                {keep.size === batch.length ? 'Desmarcar todos' : 'Marcar todos'}
              </button>
              <button type="button" className={btn} onClick={() => setBatch(null)}>Descartar lote</button>
              <button type="button" className={btnPrimary} onClick={save} disabled={keep.size === 0}>Guardar {keep.size} na biblioteca</button>
            </div>
          </div>
          <ul className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-gutter-sm">
            {batch.map((a) => (
              <li key={a.id} className={`p-2 rounded border flex flex-col gap-1.5 ${keep.has(a.id) ? 'border-primary' : 'border-outline-variant opacity-70'}`}>
                <CreativeCanvas composition={a.composition!} library={lib} maxWidth={240} title={a.title} />
                <label className="flex items-start gap-1.5">
                  <input type="checkbox" className="mt-0.5" checked={keep.has(a.id)} onChange={() => toggle(keep, a.id, setKeep)} aria-label={`Guardar ${a.title}`} />
                  <span className="font-body text-body-md text-on-surface leading-snug">{a.title}</span>
                </label>
                <button type="button" className={btn} onClick={() => regenOne(a.id)}>
                  <span className="material-symbols-outlined text-[15px]" aria-hidden="true">refresh</span>Regenerar só esta
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};
