import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { SalesPageRecord, SalesPageSectionId } from '../../types/radar';
import type { OfferWorkspace } from '../../lib/offers/workspace';
import { parsePageStructure, type PageStructureMap } from '../../lib/pages/structure';
import { readStructureFromUrl } from '../../lib/pages/structureClient';
import { CLONER_BLOCKS, blueprintFromMap, buildPageFromBlueprint, describeSource, type BlueprintItem, type BuildFromBlueprintInput } from '../../lib/pages/blueprint';

const box = 'p-gutter-md rounded-md bg-surface-container border border-outline-variant';
const label = 'font-mono text-mono-sm uppercase text-on-surface-variant';
const inputCls =
  'w-full rounded bg-surface-container-low border border-outline-variant px-3 py-1.5 text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:outline-none';
const btn =
  'px-3 py-1.5 rounded bg-surface-container-low border border-outline-variant hover:border-outline text-on-surface font-label text-label-sm inline-flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed';
const btnPrimary = 'px-3.5 py-1.5 rounded bg-primary text-on-primary hover:opacity-90 font-label text-label-sm inline-flex items-center gap-1.5 disabled:opacity-50';

const MAX_HTML = 3 * 1024 * 1024;

export interface ClonerProject {
  id: string;
  name: string;
  workspace: OfferWorkspace;
}

export interface PageClonerPanelProps {
  projects: ClonerProject[];
  initialUrl?: string;
  initialProjectId?: string;
  onCreate: (page: SalesPageRecord) => void;
  onClose: () => void;
}

/** Reduz o screenshot para guardar só uma referência leve (JPEG até 900 px de largura). */
function downscale(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('read'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('img'));
      img.onload = () => {
        const scale = Math.min(1, 900 / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(Math.min(img.height * scale, 2400));
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('canvas'));
        ctx.drawImage(img, 0, 0, img.width * scale, img.height * scale);
        resolve(canvas.toDataURL('image/jpeg', 0.7));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const PageClonerPanel: React.FC<PageClonerPanelProps> = ({ projects, initialUrl, initialProjectId, onCreate, onClose }) => {
  const [mode, setMode] = useState<'url' | 'html'>('url');
  const [url, setUrl] = useState(initialUrl ?? '');
  const [html, setHtml] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [map, setMap] = useState<PageStructureMap | null>(null);
  const [items, setItems] = useState<BlueprintItem[]>([]);
  const [screenshot, setScreenshot] = useState<string | undefined>();
  const [projectId, setProjectId] = useState(initialProjectId ?? '');
  const [title, setTitle] = useState('');
  const [styleChoice, setStyleChoice] = useState<BuildFromBlueprintInput['styleChoice']>('template-01-visual');
  const [addTarget, setAddTarget] = useState<SalesPageSectionId>('custom-block');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const project = projects.find((p) => p.id === projectId) ?? null;
  useEffect(() => {
    if (!title && project) setTitle(project.name);
  }, [project, title]);

  const applyMap = (m: PageStructureMap) => {
    setMap(m);
    setItems(blueprintFromMap(m));
    setError(null);
  };

  const read = async () => {
    setError(null);
    if (mode === 'html') {
      if (!html.trim()) return setError('Cole o HTML da página (Ver código-fonte → copiar tudo).');
      if (html.length > MAX_HTML) return setError('HTML demasiado grande (máximo 3 MB).');
      applyMap(parsePageStructure(html, null));
      return;
    }
    if (!/^https?:\/\//i.test(url.trim())) return setError('Indique um URL completo, a começar por https://');
    setBusy(true);
    const r = await readStructureFromUrl(url.trim());
    setBusy(false);
    if (r.ok) applyMap(r.map);
    else {
      setError(r.reason);
      if (r.needsSession) setMode('html');
    }
  };

  const move = (i: number, d: -1 | 1) =>
    setItems((xs) => {
      const j = i + d;
      if (j < 0 || j >= xs.length) return xs;
      const c = [...xs];
      [c[i], c[j]] = [c[j], c[i]];
      return c;
    });
  const patchItem = (id: string, p: Partial<BlueprintItem>) => setItems((xs) => xs.map((x) => (x.id === id ? { ...x, ...p } : x)));

  const included = items.filter((i) => i.include).length;
  const create = () => {
    if (!map) return;
    const page = buildPageFromBlueprint({
      title: title.trim() || 'Nova página',
      items,
      map,
      workspace: project?.workspace ?? null,
      linkedOfferId: project?.id,
      styleChoice,
      screenshotDataUrl: screenshot,
      nowIso: new Date().toISOString(),
    });
    onCreate(page);
  };

  const summary = useMemo(() => {
    if (!map) return [];
    return [
      ['Secções', String(map.sections.length)],
      ['Títulos', `${map.totals.h1} H1 · ${map.totals.h2} H2 · ${map.totals.h3} H3`],
      ['Botões / CTAs', String(map.totals.ctas)],
      ['Imagens · vídeos', `${map.totals.images} · ${map.totals.videos}`],
      ['Versão mobile', map.mobile.viewportMeta ? `sim${map.mobile.mediaQueries ? ` · ${map.mobile.mediaQueries} regras responsivas` : ''}` : 'sem meta viewport'],
      ['Fontes', map.fonts.join(', ') || '—'],
      ['Confiança', [map.trust.guarantee && 'garantia', map.trust.testimonials && 'depoimentos', map.trust.faq && 'FAQ', map.trust.securePayment && 'pagamento seguro'].filter(Boolean).join(', ') || '—'],
    ];
  }, [map]);

  return (
    <section className={`${box} flex flex-col gap-gutter-md`} aria-labelledby="cloner-title">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
        <div>
          <h2 id="cloner-title" className="font-headline text-title-md text-on-surface">Clonador de estrutura</h2>
          <p className="font-body text-body-md text-on-surface-variant">
            Lê só a arquitetura de uma página (ordem das secções, títulos, botões, cores). A página criada é sua: nenhum texto, imagem ou código da origem é copiado.
          </p>
        </div>
        <button type="button" className={btn} onClick={onClose}>Fechar</button>
      </div>

      {/* 1. Origem */}
      <div className="flex flex-col gap-2">
        <div className="inline-flex self-start bg-surface-container-low border border-outline-variant rounded p-0.5" role="tablist" aria-label="Origem da estrutura">
          {(['url', 'html'] as const).map((m) => (
            <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => setMode(m)} className={`px-3 py-1.5 rounded-sm font-label text-label-sm ${mode === m ? 'bg-surface-container-high text-on-surface' : 'text-on-surface-variant'}`}>
              {m === 'url' ? 'URL' : 'Colar HTML'}
            </button>
          ))}
        </div>
        {mode === 'url' ? (
          <div className="flex flex-col sm:flex-row gap-2">
            <input aria-label="URL da página" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://exemplo.com/pagina-de-vendas" className={inputCls} />
            <button type="button" className={btnPrimary} disabled={busy} onClick={read}>{busy ? 'A ler…' : 'Ler estrutura'}</button>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <textarea aria-label="HTML da página" rows={4} value={html} onChange={(e) => setHtml(e.target.value)} placeholder="Cole aqui o código-fonte da página (Ctrl+U no browser → selecionar tudo → copiar)." className={`${inputCls} font-mono text-mono-sm`} />
            <button type="button" className={`${btnPrimary} self-start`} onClick={read}>Ler estrutura</button>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            aria-label="Screenshot de referência"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              try {
                setScreenshot(await downscale(f));
              } catch {
                setError('Não foi possível ler a imagem.');
              }
              e.target.value = '';
            }}
          />
          <button type="button" className={btn} onClick={() => fileRef.current?.click()}>
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">image</span>
            {screenshot ? 'Trocar screenshot' : 'Juntar screenshot (referência)'}
          </button>
          <span className="font-body text-body-md text-on-surface-variant">O screenshot fica só como referência visual; não é lido por IA nesta fase.</span>
        </div>
        {error && <p role="alert" className="font-body text-body-md text-error">{error}</p>}
      </div>

      {map && (
        <>
          {/* 2. Mapa */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-md">
            <div className="lg:col-span-1 flex flex-col gap-2">
              <h3 className={label}>Leitura {map.sourceHost ? `· ${map.sourceHost}` : '· HTML colado'}</h3>
              <dl className="flex flex-col gap-1">
                {summary.map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-2 border-b border-outline-variant py-1">
                    <dt className="font-label text-label-sm text-on-surface-variant">{k}</dt>
                    <dd className="font-body text-body-md text-on-surface text-right break-words min-w-0">{v}</dd>
                  </div>
                ))}
              </dl>
              {map.palette.length > 0 && (
                <div className="flex items-center gap-1" aria-label={`Cores lidas: ${map.palette.join(', ')}`}>
                  {map.palette.map((c) => (
                    <span key={c} title={c} className="w-6 h-6 rounded border border-outline-variant" style={{ backgroundColor: c }} />
                  ))}
                </div>
              )}
              {map.warnings.length > 0 && (
                <ul className="flex flex-col gap-1">
                  {map.warnings.map((w) => (
                    <li key={w} className="font-body text-body-md text-on-surface p-2 rounded border border-primary/50 bg-primary-container/20">{w}</li>
                  ))}
                </ul>
              )}
              {screenshot && <img src={screenshot} alt="Screenshot de referência da página lida" className="rounded border border-outline-variant max-h-80 object-cover object-top" />}
            </div>

            <div className="lg:col-span-2 flex flex-col gap-2">
              <h3 className={label}>Mapa de blocos ({included} incluídos)</h3>
              <ol className="flex flex-col gap-1">
                {items.map((it, i) => (
                  <li key={it.id} className={`grid grid-cols-[auto_1fr_auto] sm:grid-cols-[auto_8rem_1fr_auto] items-center gap-2 p-2 rounded border ${it.include ? 'border-outline-variant' : 'border-dashed border-outline-variant opacity-60'}`}>
                    <input type="checkbox" checked={it.include} aria-label={`Incluir bloco ${i + 1}`} onChange={(e) => patchItem(it.id, { include: e.target.checked })} />
                    <span className="hidden sm:block font-mono text-mono-sm text-on-surface-variant truncate">{i + 1}. {describeSource(it.sourceKind)}</span>
                    <select aria-label={`Tipo do bloco ${i + 1}`} value={it.target} onChange={(e) => patchItem(it.id, { target: e.target.value as SalesPageSectionId })} className={inputCls}>
                      {CLONER_BLOCKS.map((b) => (
                        <option key={b.id} value={b.id}>{b.label}</option>
                      ))}
                    </select>
                    <span className="flex gap-1">
                      <button type="button" className={btn} aria-label={`Subir bloco ${i + 1}`} disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
                      <button type="button" className={btn} aria-label={`Descer bloco ${i + 1}`} disabled={i === items.length - 1} onClick={() => move(i, 1)}>↓</button>
                    </span>
                  </li>
                ))}
              </ol>
              <div className="flex gap-2">
                <select aria-label="Bloco a acrescentar" value={addTarget} onChange={(e) => setAddTarget(e.target.value as SalesPageSectionId)} className={`${inputCls} sm:max-w-xs`}>
                  {CLONER_BLOCKS.map((b) => (
                    <option key={b.id} value={b.id}>{b.label}</option>
                  ))}
                </select>
                <button type="button" className={btn} onClick={() => setItems((xs) => [...xs, { id: `bp-new-${Date.now()}`, sourceKind: null, target: addTarget, include: true }])}>+ Acrescentar</button>
              </div>
            </div>
          </div>

          {/* 3. Página própria */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-sm items-end border-t border-outline-variant pt-gutter-md">
            <label className="flex flex-col gap-1">
              <span className={label}>Projeto de oferta (texto)</span>
              <select value={projectId} onChange={(e) => setProjectId(e.target.value)} className={inputCls}>
                <option value="">Nenhum: blocos por escrever</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className={label}>Título da página</span>
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Nova página" className={inputCls} />
            </label>
            <label className="flex flex-col gap-1">
              <span className={label}>Estilo</span>
              <select value={styleChoice} onChange={(e) => setStyleChoice(e.target.value as BuildFromBlueprintInput['styleChoice'])} className={inputCls}>
                <option value="template-01-visual">Modelo Visual (RADAR)</option>
                <option value="template-02-premium">Modelo Premium (RADAR)</option>
                {map.palette.length > 0 && <option value="source">Só as cores lidas</option>}
              </select>
            </label>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <p className="font-body text-body-md text-on-surface-variant">
              {project ? 'O texto vem do briefing do projeto; o que faltar fica marcado "Por escrever".' : 'Sem projeto, todos os blocos ficam "Por escrever".'} Depoimentos ficam escondidos até registar depoimentos reais.
            </p>
            <button type="button" className={btnPrimary} disabled={!included} onClick={create}>Criar página própria</button>
          </div>
        </>
      )}
    </section>
  );
};
