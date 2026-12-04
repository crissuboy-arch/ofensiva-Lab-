/**
 * M9.1 — Layout dos criativos: transforma uma composição numa lista de operações de desenho
 * (retângulos, texto já partido em linhas, imagens). É puro e testável; o desenho em canvas
 * (pré-visualização e PNG) está em render.ts e usa SEMPRE esta mesma lista.
 */
import { FORMAT_SIZE, mix, POR_ESCREVER, type CreativeComposition } from './factory';

export interface Font {
  size: number;
  weight: number;
  family: 'serif' | 'sans';
}

export type Measure = (text: string, font: Font) => number;

export type DrawOp =
  | { kind: 'rect'; x: number; y: number; w: number; h: number; fill?: string; opacity?: number; stroke?: string; lineWidth?: number; radius?: number; dash?: number; shadow?: boolean }
  | { kind: 'circle'; cx: number; cy: number; r: number; fill?: string; stroke?: string; lineWidth?: number }
  | { kind: 'line'; x1: number; y1: number; x2: number; y2: number; color: string; width: number }
  | { kind: 'diamond'; cx: number; cy: number; r: number; fill: string }
  | { kind: 'check'; x: number; y: number; s: number; color: string; width: number }
  | { kind: 'text'; x: number; y: number; lines: string[]; font: Font; color: string; align: 'left' | 'center' | 'right'; lineHeight: number }
  | {
      kind: 'image';
      ref: 'image' | 'logo';
      x: number;
      y: number;
      w: number;
      h: number;
      fit: 'cover' | 'contain';
      radius?: number;
      crop?: { zoom: number; x: number; y: number };
      placeholder?: { fill: string; text: string; color: string; family: 'serif' | 'sans' } | null;
    };

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface LayoutResult {
  width: number;
  height: number;
  ops: DrawOp[];
  /** Texto que não coube mesmo no tamanho mínimo (aviso no editor). */
  overflow: boolean;
}

// ---------------------------------------------------------------------------
// Texto
// ---------------------------------------------------------------------------

export function wrapText(text: string, maxWidth: number, font: Font, measure: Measure): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    const words = para.split(/\s+/).filter(Boolean);
    let line = '';
    for (const w of words) {
      const next = line ? `${line} ${w}` : w;
      if (measure(next, font) <= maxWidth || !line) line = next;
      else {
        out.push(line);
        line = w;
      }
    }
    if (line) out.push(line);
  }
  return out.length ? out : [''];
}

/** Maior tamanho (de max até min) em que o texto cabe na caixa. */
export function fitText(
  text: string,
  box: { w: number; h: number },
  opts: { max: number; min: number; weight: number; family: 'serif' | 'sans'; lineHeight: number; maxLines?: number },
  measure: Measure
): { lines: string[]; font: Font; height: number; overflow: boolean } {
  let size = opts.max;
  for (;;) {
    const font = { size, weight: opts.weight, family: opts.family };
    const lines = wrapText(text, box.w, font, measure);
    const height = lines.length * size * opts.lineHeight;
    const wide = lines.some((l) => measure(l, font) > box.w + 1);
    const tooMany = opts.maxLines !== undefined && lines.length > opts.maxLines;
    if ((height <= box.h && !wide && !tooMany) || size <= opts.min) {
      return { lines, font, height, overflow: height > box.h + 1 || wide || tooMany };
    }
    size = Math.max(opts.min, Math.floor(size * 0.92));
  }
}

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------

interface Ctx {
  c: CreativeComposition;
  W: number;
  H: number;
  m: number;
  pad: number;
  ops: DrawOp[];
  measure: Measure;
  overflow: boolean;
}

function pill(ctx: Ctx, text: string, x: number, y: number, size: number, fill: string, color: string, align: 'left' | 'center' = 'left'): Box {
  const font: Font = { size, weight: 700, family: 'sans' };
  const tw = ctx.measure(text, font);
  const h = size * 2;
  const w = tw + size * 1.8;
  const bx = align === 'center' ? x - w / 2 : x;
  ctx.ops.push({ kind: 'rect', x: bx, y, w, h, fill, radius: h / 2 });
  ctx.ops.push({ kind: 'text', x: bx + w / 2, y: y + size * 0.5, lines: [text], font, color, align: 'center', lineHeight: 1 });
  return { x: bx, y, w, h };
}

function button(ctx: Ctx, text: string, x: number, y: number, size: number, align: 'left' | 'center', maxW: number): Box {
  const font: Font = { size, weight: 700, family: 'sans' };
  const tw = Math.min(ctx.measure(text, font), maxW - size * 2.4);
  const h = Math.round(size * 2.4);
  const w = Math.min(maxW, tw + size * 2.4);
  const bx = align === 'center' ? x - w / 2 : x;
  ctx.ops.push({ kind: 'rect', x: bx, y, w, h, fill: ctx.c.palette.accent, radius: h * 0.22 });
  ctx.ops.push({ kind: 'text', x: bx + w / 2, y: y + (h - size) / 2, lines: [text], font, color: ctx.c.palette.ctaText, align: 'center', lineHeight: 1 });
  return { x: bx, y, w, h };
}

/** Bloco de texto padrão: etiqueta, título, subtítulo, lista e botão, alinhado na caixa. */
function textStack(ctx: Ctx, box: Box, align: 'left' | 'center', opts: { bullets?: boolean; headlineMax?: number; accentBar?: boolean } = {}) {
  const { c, measure } = ctx;
  const family = c.font;
  const ax = align === 'center' ? box.x + box.w / 2 : box.x;
  const parts: { h: number; draw: (y: number) => void }[] = [];
  const base = ctx.m;
  const hMax = opts.headlineMax ?? Math.round(base * 0.085);

  if (c.badge.trim()) {
    const size = Math.round(base * 0.026);
    parts.push({ h: size * 2 + base * 0.02, draw: (y) => pill(ctx, c.badge, ax, y, size, c.palette.detail, readable(c.palette.detail), align) });
  }
  if (opts.accentBar) {
    const bw = base * 0.09;
    parts.push({ h: base * 0.035, draw: (y) => ctx.ops.push({ kind: 'rect', x: align === 'center' ? ax - bw / 2 : ax, y, w: bw, h: base * 0.012, fill: c.palette.accent, radius: base * 0.006 }) });
  }
  const headH = box.h * (opts.bullets && c.bullets.length ? 0.42 : 0.55);
  const head = fitText(c.headline || POR_ESCREVER, { w: box.w, h: headH }, { max: hMax, min: Math.round(base * 0.038), weight: 700, family, lineHeight: 1.12 }, measure);
  ctx.overflow ||= head.overflow;
  parts.push({ h: head.height + base * 0.025, draw: (y) => ctx.ops.push({ kind: 'text', x: ax, y, lines: head.lines, font: head.font, color: c.palette.text, align, lineHeight: 1.12 }) });

  const subSize = Math.max(Math.round(base * 0.028), Math.min(Math.round(head.font.size * 0.42), Math.round(base * 0.038)));
  if (c.subheadline.trim()) {
    const sub = fitText(c.subheadline, { w: box.w, h: box.h * 0.18 }, { max: subSize, min: Math.round(base * 0.022), weight: 500, family: 'sans', lineHeight: 1.3 }, measure);
    ctx.overflow ||= sub.overflow;
    parts.push({ h: sub.height + base * 0.025, draw: (y) => ctx.ops.push({ kind: 'text', x: ax, y, lines: sub.lines, font: sub.font, color: mix(c.palette.text, c.palette.background, 0.18), align, lineHeight: 1.3 }) });
  }
  if (opts.bullets && c.bullets.length) {
    const size = Math.round(base * 0.028);
    for (const b of c.bullets.slice(0, 4)) {
      const font: Font = { size, weight: 500, family: 'sans' };
      const lines = wrapText(b, box.w - size * 1.6, font, measure).slice(0, 2);
      const h = lines.length * size * 1.3 + size * 0.5;
      parts.push({
        h,
        draw: (y) => {
          const lx = align === 'center' ? ax - Math.min(box.w, Math.max(...lines.map((l) => measure(l, font)))) / 2 - size * 0.8 : ax;
          ctx.ops.push({ kind: 'diamond', cx: lx + size * 0.35, cy: y + size * 0.62, r: size * 0.32, fill: c.palette.detail });
          ctx.ops.push({ kind: 'text', x: lx + size * 1.1, y, lines, font, color: c.palette.text, align: 'left', lineHeight: 1.3 });
        },
      });
    }
  }
  if (c.cta.trim()) {
    const size = Math.round(base * 0.032);
    parts.push({ h: size * 2.4 + base * 0.01, draw: (y) => button(ctx, c.cta, ax, y + base * 0.01, size, align, box.w) });
  }
  const total = parts.reduce((n, p) => n + p.h, 0);
  let y = c.positions.text === 'center' ? box.y + (box.h - total) / 2 : c.positions.text === 'bottom' ? box.y + box.h - total : box.y;
  y = Math.max(box.y, y);
  if (total > box.h + 2) ctx.overflow = true;
  for (const p of parts) {
    p.draw(y);
    y += p.h;
  }
}

function readable(bg: string) {
  // evita importar readableOn em ciclo: decide pelo brilho
  const h = bg.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((x) => x + x).join('') : h, 16);
  const l = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return l > 0.6 ? '#15171C' : '#FFFFFF';
}

function placeholder(ctx: Ctx) {
  return { fill: ctx.c.palette.accent, text: ctx.c.productName || POR_ESCREVER, color: ctx.c.palette.ctaText, family: ctx.c.font };
}

/** Caixa de conteúdo, reservando o espaço do logótipo; e a caixa do logótipo. */
function frame(ctx: Ctx, hasLogo: boolean): { content: Box; logo: Box | null } {
  const { W, H, pad, c } = ctx;
  const lh = Math.round(ctx.m * 0.075);
  const lw = lh * 2.6;
  const pos = hasLogo ? c.positions.logo : 'hidden';
  let top = pad;
  let bottom = H - pad;
  let logo: Box | null = null;
  if (pos !== 'hidden') {
    const left = pos.endsWith('left');
    const isTop = pos.startsWith('top');
    logo = { x: left ? pad : W - pad - lw, y: isTop ? pad : H - pad - lh, w: lw, h: lh };
    if (isTop) top += lh + pad * 0.4;
    else bottom -= lh + pad * 0.4;
  }
  return { content: { x: pad, y: top, w: W - pad * 2, h: bottom - top }, logo };
}

function split(box: Box, pos: CreativeComposition['positions']['image'], gap: number, share = 0.46): { image: Box | null; text: Box } {
  switch (pos) {
    case 'left':
    case 'right': {
      const iw = Math.round(box.w * share);
      const image = { x: pos === 'left' ? box.x : box.x + box.w - iw, y: box.y, w: iw, h: box.h };
      return { image, text: { x: pos === 'left' ? box.x + iw + gap : box.x, y: box.y, w: box.w - iw - gap, h: box.h } };
    }
    case 'top':
    case 'bottom': {
      const ih = Math.round(box.h * share);
      const image = { x: box.x, y: pos === 'top' ? box.y : box.y + box.h - ih, w: box.w, h: ih };
      return { image, text: { x: box.x, y: pos === 'top' ? box.y + ih + gap : box.y, w: box.w, h: box.h - ih - gap } };
    }
    default:
      return { image: null, text: box };
  }
}

function fitAspect(box: Box, aspect: number, scale = 0.9): Box {
  let w = box.w * scale;
  let h = w / aspect;
  if (h > box.h * scale) {
    h = box.h * scale;
    w = h * aspect;
  }
  return { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w, h };
}

function book(ctx: Ctx, area: Box) {
  const b = fitAspect(area, 0.7, 0.86);
  const spine = b.w * 0.07;
  ctx.ops.push({ kind: 'rect', x: b.x + b.w * 0.04, y: b.y + b.h * 0.03, w: b.w, h: b.h, fill: '#000000', opacity: 0.22, radius: b.w * 0.02 });
  ctx.ops.push({ kind: 'rect', x: b.x + b.w - b.w * 0.02, y: b.y + b.h * 0.012, w: b.w * 0.035, h: b.h * 0.976, fill: '#F1EEE6', radius: b.w * 0.01 });
  ctx.ops.push({ kind: 'image', ref: 'image', x: b.x, y: b.y, w: b.w, h: b.h, fit: 'cover', radius: b.w * 0.015, crop: ctx.c.crop, placeholder: placeholder(ctx) });
  ctx.ops.push({ kind: 'rect', x: b.x, y: b.y, w: spine, h: b.h, fill: '#000000', opacity: 0.25 });
  ctx.ops.push({ kind: 'line', x1: b.x + spine, y1: b.y, x2: b.x + spine, y2: b.y + b.h, color: '#FFFFFF', width: Math.max(1, b.w * 0.006) });
}

function device(ctx: Ctx, area: Box) {
  const phone = area.h >= area.w * 1.05;
  const aspect = phone ? 0.5 : area.w > area.h * 1.2 ? 1.4 : 0.76;
  const d = fitAspect(area, aspect, 0.9);
  const bezel = Math.min(d.w, d.h) * (phone ? 0.05 : 0.04);
  const r = Math.min(d.w, d.h) * (phone ? 0.14 : 0.06);
  ctx.ops.push({ kind: 'rect', x: d.x + d.w * 0.03, y: d.y + d.h * 0.03, w: d.w, h: d.h, fill: '#000000', opacity: 0.2, radius: r });
  ctx.ops.push({ kind: 'rect', x: d.x, y: d.y, w: d.w, h: d.h, fill: '#111317', radius: r });
  ctx.ops.push({ kind: 'image', ref: 'image', x: d.x + bezel, y: d.y + bezel, w: d.w - bezel * 2, h: d.h - bezel * 2, fit: 'cover', radius: r * 0.7, crop: ctx.c.crop, placeholder: placeholder(ctx) });
  if (phone) ctx.ops.push({ kind: 'rect', x: d.x + d.w * 0.36, y: d.y + bezel * 1.3, w: d.w * 0.28, h: bezel * 0.9, fill: '#111317', radius: bezel * 0.45 });
}

function background(ctx: Ctx) {
  const { c, W, H } = ctx;
  ctx.ops.push({ kind: 'rect', x: 0, y: 0, w: W, h: H, fill: c.palette.background });
  if (c.positions.image === 'background' && c.imageId) {
    ctx.ops.push({ kind: 'image', ref: 'image', x: 0, y: 0, w: W, h: H, fit: 'cover', crop: c.crop, placeholder: null });
    ctx.ops.push({ kind: 'rect', x: 0, y: 0, w: W, h: H, fill: c.palette.background, opacity: 0.74 });
  }
}

function logoOp(ctx: Ctx, box: Box | null) {
  if (box) ctx.ops.push({ kind: 'image', ref: 'logo', x: box.x, y: box.y, w: box.w, h: box.h, fit: 'contain', placeholder: null });
}

function editorialRule(ctx: Ctx, y: number, x1: number, x2: number) {
  ctx.ops.push({ kind: 'line', x1, y1: y, x2, y2: y, color: ctx.c.palette.detail, width: Math.max(1.5, ctx.m * 0.002) });
  ctx.ops.push({ kind: 'diamond', cx: (x1 + x2) / 2, cy: y, r: ctx.m * 0.011, fill: ctx.c.palette.detail });
}

// ---------------------------------------------------------------------------
// Modelos
// ---------------------------------------------------------------------------

function layoutSplit(ctx: Ctx, kind: 'book' | 'device' | 'none', accentBar = false) {
  const { content, logo } = frame(ctx, !!ctx.c.logoId);
  const pos = kind === 'none' && ctx.c.positions.image !== 'background' ? 'none' : ctx.c.positions.image === 'background' ? 'none' : ctx.c.positions.image;
  const vertical = pos === 'top' || pos === 'bottom';
  const { image, text } = split(content, kind === 'none' ? 'none' : pos, ctx.pad * 0.6, vertical ? 0.56 : 0.46);
  if (image) (kind === 'book' ? book : device)(ctx, image);
  const align = image && (pos === 'left' || pos === 'right') ? 'left' : 'center';
  textStack(ctx, text, align, { bullets: !image || pos === 'left' || pos === 'right', accentBar, headlineMax: Math.round(ctx.m * (image ? 0.08 : 0.125)) });
  logoOp(ctx, logo);
}

function layoutInfographic(ctx: Ctx) {
  const { c, W, H, pad, m, measure } = ctx;
  const { content, logo } = frame(ctx, !!c.logoId);
  const serif = c.font;
  // Cabeçalho: nome do produto e filete dourado com losango
  const hs = Math.round(m * 0.022);
  ctx.ops.push({ kind: 'text', x: content.x, y: content.y, lines: [c.productName], font: { size: hs, weight: 600, family: 'sans' }, color: c.palette.text, align: 'left', lineHeight: 1 });
  let y = content.y + hs * 1.9;
  editorialRule(ctx, y, content.x, content.x + content.w);
  y += m * 0.04;
  const wide = W > H * 1.2;
  const colW = wide ? content.w * 0.56 : content.w;
  const bottomReserve = m * 0.12;
  const title = fitText(c.headline || POR_ESCREVER, { w: colW, h: (H - y - bottomReserve) * 0.34 }, { max: Math.round(m * 0.08), min: Math.round(m * 0.04), weight: 700, family: serif, lineHeight: 1.08 }, measure);
  ctx.overflow ||= title.overflow;
  ctx.ops.push({ kind: 'text', x: content.x, y, lines: title.lines, font: title.font, color: c.palette.text, align: 'left', lineHeight: 1.08 });
  y += title.height + m * 0.03;

  let sideX = content.x;
  let sideY = y;
  const sideW = wide ? content.w - colW - pad * 0.6 : content.w;
  if (wide) {
    sideX = content.x + colW + pad * 0.6;
    sideY = content.y + hs * 1.9 + m * 0.04;
  }
  // Caixa de objetivo (subtítulo)
  if (c.subheadline.trim()) {
    const box = { x: sideX, y: sideY, w: sideW };
    const icon = m * 0.032;
    const tf = fitText(c.subheadline, { w: box.w - icon * 2 - m * 0.06, h: m * 0.16 }, { max: Math.round(m * 0.03), min: Math.round(m * 0.022), weight: 700, family: 'sans', lineHeight: 1.3 }, measure);
    const bh = Math.max(tf.height, icon * 2) + m * 0.05;
    ctx.ops.push({ kind: 'rect', x: box.x, y: box.y, w: box.w, h: bh, fill: c.palette.surface, stroke: c.palette.detail, lineWidth: Math.max(2, m * 0.003), radius: m * 0.02 });
    const cx = box.x + m * 0.025 + icon;
    const cy = box.y + bh / 2;
    ctx.ops.push({ kind: 'circle', cx, cy, r: icon, fill: c.palette.accent });
    ctx.ops.push({ kind: 'circle', cx, cy, r: icon * 0.62, stroke: c.palette.detail, lineWidth: Math.max(2, m * 0.004) });
    ctx.ops.push({ kind: 'circle', cx, cy, r: icon * 0.25, fill: c.palette.detail });
    ctx.ops.push({ kind: 'text', x: cx + icon + m * 0.025, y: box.y + (bh - tf.height) / 2, lines: tf.lines, font: tf.font, color: c.palette.text, align: 'left', lineHeight: 1.3 });
    if (wide) sideY += bh + m * 0.03;
    else y += bh + m * 0.035;
  }
  // Passos numerados: em bloco, centrados no espaço que sobra (sem buracos entre passos)
  const steps = (c.bullets.length ? c.bullets : [POR_ESCREVER]).slice(0, 4);
  const stepX = content.x;
  const tall = H > W * 1.3;
  const r = m * (tall ? 0.032 : 0.028);
  const avail = H - pad - bottomReserve - y;
  const gapY = m * (tall ? 0.05 : 0.035);
  const textW = colW - r * 2 - m * 0.03;
  const perMax = Math.max(r * 2, avail / steps.length - gapY);
  const fitted = steps.map((s) =>
    fitText(s, { w: textW, h: Math.min(perMax, m * 0.16) }, { max: Math.round(m * (tall ? 0.046 : 0.038)), min: Math.round(m * 0.02), weight: 500, family: 'sans', lineHeight: 1.28 }, measure)
  );
  const heights = fitted.map((tf) => Math.max(r * 2, tf.height));
  const total = heights.reduce((n, h) => n + h, 0) + gapY * (steps.length - 1);
  let sy = y + Math.max(0, (avail - total) / 2.2);
  fitted.forEach((tf, i) => {
    ctx.overflow ||= tf.overflow;
    const rowH = heights[i];
    const cy = sy + rowH / 2;
    ctx.ops.push({ kind: 'circle', cx: stepX + r, cy, r, fill: c.palette.accent, stroke: c.palette.detail, lineWidth: Math.max(1.5, m * 0.002) });
    const ns = Math.round(r * 1.15);
    ctx.ops.push({ kind: 'text', x: stepX + r, y: cy - ns * 0.55, lines: [String(i + 1)], font: { size: ns, weight: 700, family: serif }, color: c.palette.ctaText, align: 'center', lineHeight: 1 });
    ctx.ops.push({ kind: 'text', x: stepX + r * 2 + m * 0.03, y: cy - tf.height / 2, lines: tf.lines, font: tf.font, color: c.palette.text, align: 'left', lineHeight: 1.28 });
    sy += rowH + gapY;
    if (i < steps.length - 1) ctx.ops.push({ kind: 'line', x1: stepX + r * 2 + m * 0.03, y1: sy - gapY / 2, x2: stepX + colW, y2: sy - gapY / 2, color: mix(c.palette.detail, c.palette.background, 0.5), width: 1.5 });
  });
  // Rodapé: filete e etiquetas (CTA e etiqueta)
  const fy = H - pad - bottomReserve * 0.7;
  editorialRule(ctx, fy, content.x, content.x + content.w);
  const chipSize = Math.round(m * 0.024);
  let cx2 = content.x + content.w / 2;
  const chips = [c.cta, c.badge].filter((x) => x.trim());
  if (chips.length === 2) {
    const w0 = measure(chips[0], { size: chipSize, weight: 700, family: 'sans' }) + chipSize * 1.8;
    const w1 = measure(chips[1], { size: chipSize, weight: 700, family: 'sans' }) + chipSize * 1.8;
    cx2 = content.x + (content.w - w0 - w1 - m * 0.03) / 2;
    const a = pill(ctx, chips[0], cx2, fy + m * 0.03, chipSize, c.palette.accent, c.palette.ctaText);
    pill(ctx, chips[1], a.x + a.w + m * 0.03, fy + m * 0.03, chipSize, c.palette.detail, readable(c.palette.detail));
  } else if (chips.length === 1) {
    pill(ctx, chips[0], cx2, fy + m * 0.03, chipSize, c.palette.accent, c.palette.ctaText, 'center');
  }
  logoOp(ctx, logo);
}

function layoutComparison(ctx: Ctx) {
  const { c, W, H, m, pad, measure } = ctx;
  const { content, logo } = frame(ctx, !!c.logoId);
  const title = fitText(c.headline || POR_ESCREVER, { w: content.w, h: content.h * 0.22 }, { max: Math.round(m * 0.07), min: Math.round(m * 0.036), weight: 700, family: c.font, lineHeight: 1.1 }, measure);
  ctx.overflow ||= title.overflow;
  ctx.ops.push({ kind: 'text', x: W / 2, y: content.y, lines: title.lines, font: title.font, color: c.palette.text, align: 'center', lineHeight: 1.1 });
  const top = content.y + title.height + m * 0.04;
  const ctaH = c.cta.trim() ? m * 0.1 : 0;
  const area: Box = { x: content.x, y: top, w: content.w, h: content.y + content.h - top - ctaH };
  const side = W >= H * 0.9;
  const gap = m * 0.06;
  const p1: Box = side ? { x: area.x, y: area.y, w: (area.w - gap) / 2, h: area.h } : { x: area.x, y: area.y, w: area.w, h: (area.h - gap) / 2 };
  const p2: Box = side ? { x: area.x + p1.w + gap, y: area.y, w: p1.w, h: area.h } : { x: area.x, y: area.y + p1.h + gap, w: area.w, h: p1.h };
  const panel = (b: Box, label: string, text: string, strong: boolean) => {
    ctx.ops.push({ kind: 'rect', x: b.x, y: b.y, w: b.w, h: b.h, fill: strong ? c.palette.surface : mix(c.palette.background, '#808080', 0.12), stroke: strong ? c.palette.accent : mix(c.palette.text, c.palette.background, 0.7), lineWidth: Math.max(2, m * (strong ? 0.005 : 0.002)), radius: m * 0.025 });
    const ls = Math.round(m * 0.026);
    pill(ctx, label, b.x + b.w / 2, b.y + m * 0.03, ls, strong ? c.palette.accent : mix(c.palette.text, c.palette.background, 0.45), strong ? c.palette.ctaText : c.palette.background, 'center');
    const inner = { w: b.w - m * 0.06, h: b.h - ls * 2 - m * 0.09 };
    const tf = fitText(text || POR_ESCREVER, inner, { max: Math.round(m * 0.042), min: Math.round(m * 0.022), weight: strong ? 700 : 500, family: strong ? c.font : 'sans', lineHeight: 1.25 }, measure);
    ctx.overflow ||= tf.overflow;
    ctx.ops.push({ kind: 'text', x: b.x + b.w / 2, y: b.y + ls * 2 + m * 0.06 + (inner.h - tf.height) / 2, lines: tf.lines, font: tf.font, color: c.palette.text, align: 'center', lineHeight: 1.25 });
  };
  panel(p1, 'Antes', c.before ?? '', false);
  panel(p2, 'Depois', c.after ?? '', true);
  const vr = m * 0.045;
  const vx = side ? p1.x + p1.w + gap / 2 : W / 2;
  const vy = side ? area.y + area.h / 2 : p1.y + p1.h + gap / 2;
  ctx.ops.push({ kind: 'circle', cx: vx, cy: vy, r: vr, fill: c.palette.accent, stroke: c.palette.detail, lineWidth: Math.max(2, m * 0.003) });
  ctx.ops.push({ kind: 'text', x: vx, y: vy - m * 0.018, lines: ['VS'], font: { size: Math.round(m * 0.034), weight: 700, family: c.font }, color: c.palette.ctaText, align: 'center', lineHeight: 1 });
  if (ctaH) button(ctx, c.cta, W / 2, content.y + content.h - ctaH + m * 0.025, Math.round(m * 0.03), 'center', content.w);
  void pad;
  logoOp(ctx, logo);
}

function layoutCarousel(ctx: Ctx, slide: number) {
  const { c, W, m, measure } = ctx;
  const slides = c.slides?.length ? c.slides : [{ headline: c.headline, body: c.subheadline }];
  const i = Math.max(0, Math.min(slides.length - 1, slide));
  const s = slides[i];
  const { content, logo } = frame(ctx, !!c.logoId);
  const counter = `${i + 1}/${slides.length}`;
  ctx.ops.push({ kind: 'text', x: content.x + content.w, y: ctx.pad * 0.6, lines: [counter], font: { size: Math.round(m * 0.024), weight: 600, family: 'sans' }, color: mix(c.palette.text, c.palette.background, 0.3), align: 'right', lineHeight: 1 });
  const last = i === slides.length - 1 && slides.length > 1;
  const first = i === 0;
  if (last) {
    const t = fitText(s.body || c.productName, { w: content.w, h: content.h * 0.35 }, { max: Math.round(m * 0.07), min: Math.round(m * 0.035), weight: 700, family: c.font, lineHeight: 1.12 }, measure);
    const y = content.y + content.h * 0.3;
    ctx.ops.push({ kind: 'text', x: W / 2, y, lines: t.lines, font: t.font, color: c.palette.text, align: 'center', lineHeight: 1.12 });
    button(ctx, s.headline || c.cta, W / 2, y + t.height + m * 0.06, Math.round(m * 0.036), 'center', content.w);
  } else {
    const big = first ? 0.09 : 0.12;
    const head = fitText(s.headline || POR_ESCREVER, { w: content.w, h: content.h * (first ? 0.5 : 0.25) }, { max: Math.round(m * big), min: Math.round(m * 0.04), weight: 700, family: c.font, lineHeight: 1.1 }, measure);
    const body = fitText(s.body || '', { w: content.w, h: content.h * 0.35 }, { max: Math.round(m * (first ? 0.036 : 0.05)), min: Math.round(m * 0.024), weight: first ? 500 : 600, family: first ? 'sans' : c.font, lineHeight: 1.25 }, measure);
    ctx.overflow ||= head.overflow || body.overflow;
    const total = head.height + m * 0.04 + body.height;
    let y = content.y + (content.h - total) / 2;
    ctx.ops.push({ kind: 'text', x: content.x, y, lines: head.lines, font: head.font, color: first ? c.palette.text : c.palette.accent === c.palette.background ? c.palette.text : c.palette.accent, align: 'left', lineHeight: 1.1 });
    y += head.height + m * 0.04;
    ctx.ops.push({ kind: 'rect', x: content.x, y: y - m * 0.022, w: m * 0.08, h: m * 0.008, fill: c.palette.detail });
    if (s.body) ctx.ops.push({ kind: 'text', x: content.x, y, lines: body.lines, font: body.font, color: c.palette.text, align: 'left', lineHeight: 1.25 });
    if (first) ctx.ops.push({ kind: 'text', x: content.x + content.w, y: content.y + content.h - m * 0.03, lines: ['Deslize →'], font: { size: Math.round(m * 0.026), weight: 600, family: 'sans' }, color: mix(c.palette.text, c.palette.background, 0.3), align: 'right', lineHeight: 1 });
  }
  logoOp(ctx, logo);
}

function layoutStory(ctx: Ctx) {
  const { c, W, H, m, pad } = ctx;
  // Zonas seguras do Instagram/Facebook: ~14% em cima e ~20% em baixo sem texto.
  const safeTop = Math.round(H * 0.14);
  const safeBottom = Math.round(H * 0.2);
  const area: Box = { x: pad, y: safeTop, w: W - pad * 2, h: H - safeTop - safeBottom };
  if (c.logoId && c.positions.logo !== 'hidden') {
    const lh = m * 0.07;
    logoOp(ctx, { x: c.positions.logo.endsWith('left') ? pad : W - pad - lh * 2.6, y: safeTop - lh - m * 0.02, w: lh * 2.6, h: lh });
  }
  const imgPos = c.positions.image === 'none' || c.positions.image === 'background' ? 'none' : c.positions.image === 'bottom' ? 'bottom' : 'top';
  const { image, text } = split(area, imgPos, m * 0.04, 0.48);
  if (image) {
    ctx.ops.push({ kind: 'image', ref: 'image', x: image.x, y: image.y, w: image.w, h: image.h, fit: 'cover', radius: m * 0.03, crop: c.crop, placeholder: placeholder(ctx) });
  }
  textStack(ctx, text, 'center', { bullets: !image, headlineMax: Math.round(m * 0.095) });
}

function layoutOrderBump(ctx: Ctx) {
  const { c, W, m, measure } = ctx;
  const { content, logo } = frame(ctx, !!c.logoId);
  const card = fitAspect(content, W > ctx.H * 1.2 ? 2.2 : 1.15, 0.98);
  ctx.ops.push({ kind: 'rect', x: card.x, y: card.y, w: card.w, h: card.h, fill: c.palette.surface, stroke: c.palette.accent, lineWidth: Math.max(3, m * 0.005), dash: m * 0.02, radius: m * 0.03 });
  const inner: Box = { x: card.x + m * 0.05, y: card.y + m * 0.05, w: card.w - m * 0.1, h: card.h - m * 0.1 };
  // Linha "adicionar ao pedido": caixa de seleção e CTA
  const cb = m * 0.05;
  ctx.ops.push({ kind: 'rect', x: inner.x, y: inner.y, w: cb, h: cb, fill: c.palette.accent, radius: cb * 0.18 });
  ctx.ops.push({ kind: 'check', x: inner.x + cb * 0.2, y: inner.y + cb * 0.5, s: cb * 0.6, color: c.palette.ctaText, width: Math.max(3, cb * 0.12) });
  const lf: Font = { size: Math.round(m * 0.034), weight: 700, family: 'sans' };
  ctx.ops.push({ kind: 'text', x: inner.x + cb + m * 0.025, y: inner.y + (cb - lf.size) / 2, lines: [c.cta || 'Adicionar ao pedido'], font: lf, color: c.palette.accent === c.palette.surface ? c.palette.text : c.palette.accent, align: 'left', lineHeight: 1 });
  const body: Box = { x: inner.x, y: inner.y + cb + m * 0.04, w: inner.w, h: inner.h - cb - m * 0.04 };
  const hasImg = !!c.imageId && c.positions.image !== 'none';
  const { image, text } = split(body, hasImg ? (c.positions.image === 'right' ? 'right' : 'left') : 'none', m * 0.04, 0.38);
  if (image) ctx.ops.push({ kind: 'image', ref: 'image', ...fitAspect(image, 1, 1), fit: 'cover', radius: m * 0.02, crop: c.crop, placeholder: placeholder(ctx) });
  const head = fitText(c.headline || POR_ESCREVER, { w: text.w, h: text.h * 0.5 }, { max: Math.round(m * 0.06), min: Math.round(m * 0.03), weight: 700, family: c.font, lineHeight: 1.12 }, measure);
  ctx.overflow ||= head.overflow;
  let y = text.y;
  ctx.ops.push({ kind: 'text', x: text.x, y, lines: head.lines, font: head.font, color: c.palette.text, align: 'left', lineHeight: 1.12 });
  y += head.height + m * 0.02;
  if (c.subheadline.trim()) {
    const sub = fitText(c.subheadline, { w: text.w, h: text.h * 0.3 }, { max: Math.round(m * 0.03), min: Math.round(m * 0.02), weight: 500, family: 'sans', lineHeight: 1.3 }, measure);
    ctx.ops.push({ kind: 'text', x: text.x, y, lines: sub.lines, font: sub.font, color: mix(c.palette.text, c.palette.surface, 0.2), align: 'left', lineHeight: 1.3 });
    y += sub.height + m * 0.03;
  }
  if (c.badge.trim()) pill(ctx, c.badge, text.x, Math.min(y, text.y + text.h - m * 0.06), Math.round(m * 0.03), c.palette.detail, readable(c.palette.detail));
  logoOp(ctx, logo);
}

/** Desenho de uma composição (no carrossel, de um cartão). */
export function layoutCreative(c: CreativeComposition, measure: Measure, slide = 0): LayoutResult {
  const { w: W, h: H } = FORMAT_SIZE[c.format];
  // Nos formatos verticais (9:16) tudo fica ~20% maior: a altura extra é para usar.
  const m = Math.round(Math.min(W, H) * (H > W * 1.5 ? 1.2 : 1));
  const ctx: Ctx = { c, W, H, m, pad: Math.round(Math.min(W, H) * 0.07), ops: [], measure, overflow: false };
  background(ctx);
  switch (c.template) {
    case 'ebook-mockup':
      layoutSplit(ctx, 'book');
      break;
    case 'device-mockup':
      layoutSplit(ctx, 'device');
      break;
    case 'typographic':
      layoutSplit(ctx, 'none', true);
      break;
    case 'infographic':
      layoutInfographic(ctx);
      break;
    case 'comparison':
      layoutComparison(ctx);
      break;
    case 'carousel':
      layoutCarousel(ctx, slide);
      break;
    case 'story':
      layoutStory(ctx);
      break;
    case 'order-bump':
      layoutOrderBump(ctx);
      break;
  }
  return { width: W, height: H, ops: ctx.ops, overflow: ctx.overflow };
}

export const slideCount = (c: CreativeComposition) => (c.template === 'carousel' ? Math.max(1, c.slides?.length ?? 1) : 1);

/** Medida aproximada (testes e servidor): largura média por carácter. */
export const approxMeasure: Measure = (text, font) => text.length * font.size * (font.family === 'serif' ? 0.52 : 0.55) * (font.weight >= 700 ? 1.05 : 1);

