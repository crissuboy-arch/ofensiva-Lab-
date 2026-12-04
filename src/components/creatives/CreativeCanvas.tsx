import React, { useEffect, useRef, useState } from 'react';
import { FORMAT_SIZE, type CreativeComposition, type CreativeLibraryItem } from '../../lib/creatives/factory';
import { drawCreative } from '../../lib/creatives/render';

export const box = 'p-gutter-md rounded-md bg-surface-container border border-outline-variant';
export const label = 'font-mono text-mono-sm uppercase text-on-surface-variant';
export const inputCls =
  'w-full rounded bg-surface-container-low border border-outline-variant px-3 py-1.5 text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:outline-none';
export const btn =
  'px-3 py-1.5 rounded bg-surface-container-low border border-outline-variant hover:border-outline text-on-surface font-label text-label-sm inline-flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed';
export const btnPrimary =
  'px-3.5 py-1.5 rounded bg-primary text-on-primary hover:opacity-90 font-label text-label-sm inline-flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed';

/**
 * Pré-visualização de um criativo: o mesmo desenho do PNG, à escala do ecrã.
 * A largura acompanha o contentor (até maxWidth).
 */
export const CreativeCanvas: React.FC<{
  composition: CreativeComposition;
  library: CreativeLibraryItem[];
  slide?: number;
  maxWidth?: number;
  title: string;
  onOverflow?: (overflow: boolean) => void;
}> = ({ composition, library, slide = 0, maxWidth = 360, title, onOverflow }) => {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [width, setWidth] = useState(0);
  const { w, h } = FORMAT_SIZE[composition.format];

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const update = () => setWidth(Math.min(maxWidth, el.clientWidth));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [maxWidth]);

  const key = JSON.stringify(composition) + library.map((x) => x.id).join(',') + slide;
  const overflowRef = useRef(onOverflow);
  overflowRef.current = onOverflow;
  useEffect(() => {
    const c = canvas.current;
    if (!c || width <= 0) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(width * dpr);
    c.height = Math.round((width * h * dpr) / w);
    let alive = true;
    drawCreative(c, composition, library, slide).then((r) => {
      if (alive) overflowRef.current?.(r.overflow);
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, width]);

  return (
    <div ref={wrap} className="w-full">
      <canvas
        ref={canvas}
        role="img"
        aria-label={title}
        style={{ width: width || '100%', height: width ? (width * h) / w : undefined }}
        className="block rounded border border-outline-variant bg-white mx-auto"
      />
    </div>
  );
};
