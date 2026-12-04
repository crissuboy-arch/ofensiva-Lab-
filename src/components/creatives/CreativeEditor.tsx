import React, { useState } from 'react';
import type { CreativeAsset, CreativeFormat } from '../../types/radar';
import {
  FORMAT_LABEL,
  PALETTE_LABEL,
  TEMPLATES,
  TEMPLATE_LABEL,
  changeFormat,
  checkCreative,
  paletteFor,
  restoreCreativeVersion,
  saveCreativeVersion,
  updateComposition,
  type CarouselSlide,
  type CreativeComposition,
  type CreativeLibraryItem,
  type CreativePalette,
  type ImagePosition,
  type LogoPosition,
  type PaletteId,
  type TextPosition,
} from '../../lib/creatives/factory';
import { slideCount } from '../../lib/creatives/layout';
import { CreativeCanvas, box, btn, btnPrimary, inputCls, label } from './CreativeCanvas';

const COLOR_FIELDS: { key: keyof CreativePalette; label: string }[] = [
  { key: 'background', label: 'Fundo' },
  { key: 'text', label: 'Texto' },
  { key: 'accent', label: 'Botão / destaque' },
  { key: 'ctaText', label: 'Texto do botão' },
  { key: 'detail', label: 'Detalhes' },
];

export const CreativeEditor: React.FC<{
  asset: CreativeAsset;
  library: CreativeLibraryItem[];
  canRegenerate: boolean;
  onChange: (asset: CreativeAsset) => void;
  onRegenerate: () => void;
  onDuplicate: () => void;
  onExport: (force?: boolean) => Promise<string | null>;
  onClose: () => void;
}> = ({ asset, library, canRegenerate, onChange, onRegenerate, onDuplicate, onExport, onClose }) => {
  const c = asset.composition!;
  const [slide, setSlide] = useState(0);
  const [overflow, setOverflow] = useState(false);
  const [versionName, setVersionName] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const now = () => new Date().toISOString();
  const set = (patch: Partial<CreativeComposition>) => onChange(updateComposition(asset, patch, now()));
  const issues = checkCreative(asset, library);
  const nSlides = slideCount(c);
  const formats = TEMPLATES.find((t) => t.id === c.template)?.formats ?? [c.format];
  const images = library.filter((x) => x.kind === 'image');
  const logos = library.filter((x) => x.kind === 'logo');

  const exportNow = async (force = false) => {
    setBusy(true);
    const err = await onExport(force);
    setBusy(false);
    setBlocked(!!err && err.startsWith('Corrija'));
    setMsg(err ?? 'PNG gerado.');
  };

  const slides = c.slides ?? [];
  const setSlides = (next: CarouselSlide[]) => set({ slides: next });

  return (
    <section className={`${box} flex flex-col gap-gutter-md`} aria-labelledby="editor-title">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <span className={label}>{TEMPLATE_LABEL[c.template]} · {asset.angle}</span>
          <h2 id="editor-title" className="font-headline text-title-md text-on-surface">Editar criativo</h2>
          <p className="font-body text-body-md text-on-surface-variant">
            Texto: {asset.copySource === 'ai' ? 'hipótese da IA (reveja)' : asset.copySource === 'user' ? 'escrito por si' : 'do briefing'} · as alterações ficam guardadas automaticamente.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btn} onClick={onRegenerate} disabled={!canRegenerate} title={canRegenerate ? undefined : 'O projeto de oferta deste criativo já não existe.'}>
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">refresh</span>Regenerar este
          </button>
          <button type="button" className={btn} onClick={onDuplicate}>Duplicar</button>
          <button type="button" className={btnPrimary} onClick={() => exportNow()} disabled={busy}>
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">download</span>
            {busy ? 'A gerar…' : nSlides > 1 ? `Exportar ${nSlides} PNG (ZIP)` : 'Exportar PNG'}
          </button>
          <button type="button" className={btn} onClick={onClose}>Fechar editor</button>
        </div>
      </div>
      {msg && (
        <p role="status" className="font-body text-body-md text-on-surface flex flex-wrap items-center gap-2">
          {msg}
          {blocked && (
            <button type="button" className={btn} onClick={() => exportNow(true)}>Exportar mesmo assim</button>
          )}
        </p>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] gap-gutter-md items-start">
        <div className="flex flex-col gap-2 lg:sticky lg:top-4">
          <CreativeCanvas composition={c} library={library} slide={slide} maxWidth={520} title={`Pré-visualização: ${asset.title}`} onOverflow={setOverflow} />
          {nSlides > 1 && (
            <div className="flex items-center justify-center gap-2">
              <button type="button" className={btn} onClick={() => setSlide(Math.max(0, slide - 1))} disabled={slide === 0} aria-label="Cartão anterior">‹</button>
              <span className="font-mono text-mono-sm text-on-surface-variant">Cartão {slide + 1} de {nSlides}</span>
              <button type="button" className={btn} onClick={() => setSlide(Math.min(nSlides - 1, slide + 1))} disabled={slide >= nSlides - 1} aria-label="Cartão seguinte">›</button>
            </div>
          )}
          {overflow && <p className="font-body text-body-md text-error">Algum texto não cabe neste formato: encurte-o.</p>}
          {issues.length > 0 && (
            <ul className="flex flex-col gap-1" aria-label="Verificação">
              {issues.map((i) => (
                <li key={i.text} className={`font-body text-body-md ${i.level === 'error' ? 'text-error' : 'text-on-surface-variant'}`}>
                  {i.level === 'error' ? 'Erro: ' : 'Aviso: '}
                  {i.text}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex flex-col gap-gutter-sm">
          <label className="flex flex-col gap-1">
            <span className={label}>Formato</span>
            <select className={inputCls} value={c.format} onChange={(e) => onChange(changeFormat(asset, e.target.value as CreativeFormat, now()))}>
              {formats.map((f) => (
                <option key={f} value={f}>{FORMAT_LABEL[f]}</option>
              ))}
            </select>
          </label>

          {c.template !== 'carousel' && (
            <>
              <label className="flex flex-col gap-1">
                <span className={label}>Título</span>
                <textarea className={inputCls} rows={2} value={c.headline} onChange={(e) => set({ headline: e.target.value })} />
              </label>
              <label className="flex flex-col gap-1">
                <span className={label}>{c.template === 'infographic' ? 'Objetivo (caixa)' : 'Subtítulo'}</span>
                <textarea className={inputCls} rows={2} value={c.subheadline} onChange={(e) => set({ subheadline: e.target.value })} />
              </label>
            </>
          )}
          {c.template === 'comparison' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <label className="flex flex-col gap-1">
                <span className={label}>Antes</span>
                <textarea className={inputCls} rows={3} value={c.before ?? ''} onChange={(e) => set({ before: e.target.value })} />
              </label>
              <label className="flex flex-col gap-1">
                <span className={label}>Depois</span>
                <textarea className={inputCls} rows={3} value={c.after ?? ''} onChange={(e) => set({ after: e.target.value })} />
              </label>
            </div>
          )}
          {c.template === 'carousel' ? (
            <div className="flex flex-col gap-2">
              <span className={label}>Cartões</span>
              {slides.map((s, i) => (
                <div key={i} className="p-2 rounded border border-outline-variant flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-mono-sm text-on-surface-variant">Cartão {i + 1}</span>
                    <button type="button" className={btn} disabled={slides.length <= 2} onClick={() => { setSlides(slides.filter((_, j) => j !== i)); setSlide(0); }} aria-label={`Remover cartão ${i + 1}`}>Remover</button>
                  </div>
                  <input className={inputCls} aria-label={`Título do cartão ${i + 1}`} value={s.headline} onChange={(e) => setSlides(slides.map((x, j) => (j === i ? { ...x, headline: e.target.value } : x)))} />
                  <textarea className={inputCls} rows={2} aria-label={`Texto do cartão ${i + 1}`} value={s.body} onChange={(e) => setSlides(slides.map((x, j) => (j === i ? { ...x, body: e.target.value } : x)))} />
                </div>
              ))}
              <button type="button" className={`${btn} self-start`} disabled={slides.length >= 10} onClick={() => setSlides([...slides.slice(0, -1), { headline: `${slides.length}.`, body: '' }, ...slides.slice(-1)])}>
                Acrescentar cartão
              </button>
            </div>
          ) : (
            ['typographic', 'infographic', 'ebook-mockup', 'device-mockup', 'story'].includes(c.template) && (
              <label className="flex flex-col gap-1">
                <span className={label}>{c.template === 'infographic' ? 'Passos (um por linha, até 4)' : 'Pontos (um por linha, até 4)'}</span>
                <textarea className={inputCls} rows={3} value={c.bullets.join('\n')} onChange={(e) => set({ bullets: e.target.value.split('\n').slice(0, 4) })} />
              </label>
            )
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <label className="flex flex-col gap-1">
              <span className={label}>Botão (CTA)</span>
              <input className={inputCls} value={c.cta} onChange={(e) => set({ cta: e.target.value })} />
            </label>
            <label className="flex flex-col gap-1">
              <span className={label}>Etiqueta (preço, nome do método…)</span>
              <input className={inputCls} value={c.badge} onChange={(e) => set({ badge: e.target.value })} placeholder="Sem selos inventados" />
            </label>
          </div>
          <label className="flex flex-col gap-1">
            <span className={label}>Texto do anúncio (fora da imagem)</span>
            <textarea className={inputCls} rows={3} value={asset.primaryText} onChange={(e) => onChange(updateComposition(asset, {}, now(), { primaryText: e.target.value }))} />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <label className="flex flex-col gap-1">
              <span className={label}>Paleta</span>
              <select className={inputCls} value={c.paletteId} onChange={(e) => { const id = e.target.value as PaletteId; set({ paletteId: id, palette: paletteFor(id, c.brandAccent ?? c.palette.accent) }); }}>
                {(Object.keys(PALETTE_LABEL) as PaletteId[]).map((k) => (
                  <option key={k} value={k}>{PALETTE_LABEL[k]}</option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className={label}>Letra dos títulos</span>
              <select className={inputCls} value={c.font} onChange={(e) => set({ font: e.target.value as 'serif' | 'sans' })}>
                <option value="serif">Serifada (Fraunces)</option>
                <option value="sans">Sem serifa (Plus Jakarta Sans)</option>
              </select>
            </label>
          </div>
          <div className="flex flex-wrap gap-3">
            {COLOR_FIELDS.map((f) => (
              <label key={f.key} className="flex items-center gap-1.5">
                <input type="color" value={c.palette[f.key]} onChange={(e) => set({ palette: { ...c.palette, [f.key]: e.target.value } })} className="h-8 w-10 rounded border border-outline-variant bg-transparent" aria-label={`Cor: ${f.label}`} />
                <span className="font-label text-label-sm text-on-surface-variant">{f.label}</span>
              </label>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <label className="flex flex-col gap-1">
              <span className={label}>Posição do texto</span>
              <select className={inputCls} value={c.positions.text} onChange={(e) => set({ positions: { ...c.positions, text: e.target.value as TextPosition } })}>
                <option value="top">Em cima</option>
                <option value="center">Ao centro</option>
                <option value="bottom">Em baixo</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className={label}>Posição da imagem</span>
              <select className={inputCls} value={c.positions.image} onChange={(e) => set({ positions: { ...c.positions, image: e.target.value as ImagePosition } })}>
                <option value="none">Sem imagem</option>
                <option value="left">À esquerda</option>
                <option value="right">À direita</option>
                <option value="top">Em cima</option>
                <option value="bottom">Em baixo</option>
                <option value="background">Fundo</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className={label}>Logótipo</span>
              <select className={inputCls} value={c.positions.logo} onChange={(e) => set({ positions: { ...c.positions, logo: e.target.value as LogoPosition } })}>
                <option value="top-left">Em cima, à esquerda</option>
                <option value="top-right">Em cima, à direita</option>
                <option value="bottom-left">Em baixo, à esquerda</option>
                <option value="bottom-right">Em baixo, à direita</option>
                <option value="hidden">Esconder</option>
              </select>
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <label className="flex flex-col gap-1">
              <span className={label}>Imagem</span>
              <select className={inputCls} value={c.imageId ?? ''} onChange={(e) => set({ imageId: e.target.value || undefined })}>
                <option value="">Nenhuma (marcador)</option>
                {images.map((x) => (
                  <option key={x.id} value={x.id}>{x.label}</option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className={label}>Ficheiro do logótipo</span>
              <select className={inputCls} value={c.logoId ?? ''} onChange={(e) => set({ logoId: e.target.value || undefined })}>
                <option value="">Nenhum</option>
                {logos.map((x) => (
                  <option key={x.id} value={x.id}>{x.label}</option>
                ))}
              </select>
            </label>
          </div>
          <fieldset className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <legend className={label}>Recorte da imagem</legend>
            {(
              [
                ['zoom', 'Zoom', 1, 3, 0.05],
                ['x', 'Horizontal', -1, 1, 0.05],
                ['y', 'Vertical', -1, 1, 0.05],
              ] as const
            ).map(([k, l, min, max, step]) => (
              <label key={k} className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-on-surface-variant">{l}</span>
                <input type="range" min={min} max={max} step={step} value={c.crop[k]} onChange={(e) => set({ crop: { ...c.crop, [k]: Number(e.target.value) } })} />
              </label>
            ))}
          </fieldset>

          <div className="flex flex-col gap-2 border-t border-outline-variant pt-gutter-sm">
            <span className={label}>Histórico ({asset.versions?.length ?? 0})</span>
            <form
              className="flex flex-wrap gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                onChange(saveCreativeVersion(asset, versionName, now()));
                setVersionName('');
                setMsg('Versão guardada.');
              }}
            >
              <input className={`${inputCls} max-w-xs`} placeholder="Nome da versão (opcional)" value={versionName} onChange={(e) => setVersionName(e.target.value)} aria-label="Nome da versão" />
              <button type="submit" className={btn}>Guardar versão</button>
            </form>
            <ul className="flex flex-col gap-1">
              {[...(asset.versions ?? [])].reverse().map((v) => (
                <li key={v.id} className="flex flex-wrap items-center justify-between gap-2 p-1.5 rounded border border-outline-variant">
                  <span className="font-body text-body-md text-on-surface">
                    {v.label} <span className="text-on-surface-variant">· {new Date(v.createdAt).toLocaleString('pt-PT', { dateStyle: 'short', timeStyle: 'short' })}</span>
                  </span>
                  <button
                    type="button"
                    className={btn}
                    onClick={() => {
                      const r = restoreCreativeVersion(asset, v.id, now());
                      if (r) {
                        onChange(r);
                        setMsg(`Reposta a versão "${v.label}". O estado anterior ficou no histórico.`);
                      }
                    }}
                  >
                    Repor
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
};
