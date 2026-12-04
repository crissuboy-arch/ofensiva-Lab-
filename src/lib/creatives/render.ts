/**
 * M9.1 — Desenho em canvas (só no browser). A pré-visualização e o PNG usam a mesma
 * lista de operações de layout.ts; a pré-visualização só muda a escala.
 */
import type { CreativeAsset } from '../../types/radar';
import { FORMAT_SIZE, slugify, type CreativeComposition, type CreativeLibraryItem } from './factory';
import { layoutCreative, slideCount, type DrawOp, type Font, type Measure } from './layout';
import { buildZip, type ZipEntry } from './zip';

export const FONT_FAMILY: Record<Font['family'], string> = {
  serif: '"Fraunces", Georgia, "Times New Roman", serif',
  sans: '"Plus Jakarta Sans", "Segoe UI", Arial, sans-serif',
};

const fontCss = (f: Font) => `${f.weight} ${Math.round(f.size)}px ${FONT_FAMILY[f.family]}`;

let measureCtx: CanvasRenderingContext2D | null = null;
export const canvasMeasure: Measure = (text, font) => {
  if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d');
  if (!measureCtx) return text.length * font.size * 0.55;
  measureCtx.font = fontCss(font);
  return measureCtx.measureText(text).width;
};

let fontsReady: Promise<void> | null = null;
/** Garante que as fontes da composição estão carregadas antes de desenhar. */
export function ensureFonts(): Promise<void> {
  if (!fontsReady) {
    fontsReady = (async () => {
      if (!('fonts' in document)) return;
      await Promise.all(
        ['400', '500', '600', '700'].flatMap((w) => [document.fonts.load(`${w} 32px "Plus Jakarta Sans"`), document.fonts.load(`${w === '400' || w === '500' ? '600' : w} 32px "Fraunces"`)])
      ).catch(() => undefined);
    })();
  }
  return fontsReady;
}

// ---------------------------------------------------------------------------
// Imagens
// ---------------------------------------------------------------------------

const imageCache = new Map<string, Promise<HTMLImageElement | null>>();

export function loadImage(url: string | undefined): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null);
  const cached = imageCache.get(url);
  if (cached) return cached;
  const p = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    if (/^https?:/i.test(url)) img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
  imageCache.set(url, p);
  return p;
}

export interface CreativeImages {
  image: HTMLImageElement | null;
  logo: HTMLImageElement | null;
}

export async function imagesFor(c: CreativeComposition, lib: CreativeLibraryItem[]): Promise<CreativeImages> {
  const url = (id?: string) => {
    const u = lib.find((x) => x.id === id)?.url;
    return u && !u.startsWith('storage://') ? u : undefined;
  };
  const [image, logo] = await Promise.all([loadImage(url(c.imageId)), loadImage(url(c.logoId))]);
  return { image, logo };
}

// ---------------------------------------------------------------------------
// Desenho
// ---------------------------------------------------------------------------

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r = 0) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function drawImage(ctx: CanvasRenderingContext2D, op: Extract<DrawOp, { kind: 'image' }>, img: HTMLImageElement | null) {
  ctx.save();
  roundRect(ctx, op.x, op.y, op.w, op.h, op.radius ?? 0);
  ctx.clip();
  if (!img) {
    if (op.placeholder) {
      const ph = op.placeholder;
      ctx.fillStyle = ph.fill;
      ctx.fillRect(op.x, op.y, op.w, op.h);
      const size = Math.max(14, Math.min(op.w, op.h) * 0.11);
      ctx.fillStyle = ph.color;
      ctx.font = fontCss({ size, weight: 700, family: ph.family });
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const words = ph.text.split(/\s+/);
      const lines: string[] = [];
      let line = '';
      for (const w of words) {
        const next = line ? `${line} ${w}` : w;
        if (ctx.measureText(next).width > op.w * 0.8 && line) {
          lines.push(line);
          line = w;
        } else line = next;
      }
      if (line) lines.push(line);
      const lh = size * 1.15;
      lines.slice(0, 5).forEach((l, i) => ctx.fillText(l, op.x + op.w / 2, op.y + op.h / 2 + (i - (Math.min(lines.length, 5) - 1) / 2) * lh));
    }
    ctx.restore();
    return;
  }
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  const zoom = op.crop?.zoom ?? 1;
  const scale = (op.fit === 'cover' ? Math.max(op.w / iw, op.h / ih) : Math.min(op.w / iw, op.h / ih)) * (op.fit === 'cover' ? zoom : 1);
  const dw = iw * scale;
  const dh = ih * scale;
  const cx = op.crop?.x ?? 0;
  const cy = op.crop?.y ?? 0;
  const dx = op.x + (op.w - dw) / 2 - (op.fit === 'cover' ? (cx * (dw - op.w)) / 2 : 0);
  const dy = op.y + (op.h - dh) / 2 - (op.fit === 'cover' ? (cy * (dh - op.h)) / 2 : 0);
  ctx.drawImage(img, dx, dy, dw, dh);
  ctx.restore();
}

export function paintOps(ctx: CanvasRenderingContext2D, ops: DrawOp[], images: CreativeImages) {
  for (const op of ops) {
    ctx.save();
    switch (op.kind) {
      case 'rect':
        ctx.globalAlpha = op.opacity ?? 1;
        roundRect(ctx, op.x, op.y, op.w, op.h, op.radius ?? 0);
        if (op.fill) {
          ctx.fillStyle = op.fill;
          ctx.fill();
        }
        if (op.stroke) {
          ctx.strokeStyle = op.stroke;
          ctx.lineWidth = op.lineWidth ?? 1;
          if (op.dash) ctx.setLineDash([op.dash, op.dash * 0.6]);
          ctx.stroke();
        }
        break;
      case 'circle':
        ctx.beginPath();
        ctx.arc(op.cx, op.cy, op.r, 0, Math.PI * 2);
        if (op.fill) {
          ctx.fillStyle = op.fill;
          ctx.fill();
        }
        if (op.stroke) {
          ctx.strokeStyle = op.stroke;
          ctx.lineWidth = op.lineWidth ?? 1;
          ctx.stroke();
        }
        break;
      case 'line':
        ctx.strokeStyle = op.color;
        ctx.lineWidth = op.width;
        ctx.beginPath();
        ctx.moveTo(op.x1, op.y1);
        ctx.lineTo(op.x2, op.y2);
        ctx.stroke();
        break;
      case 'diamond':
        ctx.fillStyle = op.fill;
        ctx.beginPath();
        ctx.moveTo(op.cx, op.cy - op.r);
        ctx.lineTo(op.cx + op.r, op.cy);
        ctx.lineTo(op.cx, op.cy + op.r);
        ctx.lineTo(op.cx - op.r, op.cy);
        ctx.closePath();
        ctx.fill();
        break;
      case 'check':
        ctx.strokeStyle = op.color;
        ctx.lineWidth = op.width;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(op.x, op.y);
        ctx.lineTo(op.x + op.s * 0.35, op.y + op.s * 0.32);
        ctx.lineTo(op.x + op.s, op.y - op.s * 0.38);
        ctx.stroke();
        break;
      case 'text':
        ctx.fillStyle = op.color;
        ctx.font = fontCss(op.font);
        ctx.textAlign = op.align;
        ctx.textBaseline = 'top';
        op.lines.forEach((l, i) => ctx.fillText(l, op.x, op.y + i * op.font.size * op.lineHeight));
        break;
      case 'image':
        drawImage(ctx, op, op.ref === 'logo' ? images.logo : images.image);
        break;
    }
    ctx.restore();
  }
}

/** Desenha num canvas existente, à escala do seu tamanho em píxeis. */
export async function drawCreative(canvas: HTMLCanvasElement, c: CreativeComposition, lib: CreativeLibraryItem[], slide = 0): Promise<{ overflow: boolean }> {
  await ensureFonts();
  const images = await imagesFor(c, lib);
  const layout = layoutCreative(c, canvasMeasure, slide);
  const ctx = canvas.getContext('2d');
  if (!ctx) return { overflow: layout.overflow };
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.scale(canvas.width / layout.width, canvas.height / layout.height);
  paintOps(ctx, layout.ops, images);
  return { overflow: layout.overflow };
}

// ---------------------------------------------------------------------------
// Exportação
// ---------------------------------------------------------------------------

export type ExportOutcome = { ok: true; files: number } | { ok: false; reason: string };

async function renderPng(c: CreativeComposition, lib: CreativeLibraryItem[], slide: number): Promise<Blob> {
  const { w, h } = FORMAT_SIZE[c.format];
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  await drawCreative(canvas, c, lib, slide);
  return new Promise<Blob>((resolve, reject) => {
    try {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('vazio'))), 'image/png');
    } catch (e) {
      reject(e);
    }
  });
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function fileBase(asset: CreativeAsset): string {
  const c = asset.composition!;
  return `${slugify(c.productName)}-${c.template}-${c.format.replace(':', 'x')}-${asset.id.slice(-4)}`;
}

/** Ficheiros PNG de um criativo (um por cartão, no carrossel). */
export async function creativePngs(asset: CreativeAsset, lib: CreativeLibraryItem[]): Promise<ZipEntry[]> {
  const c = asset.composition;
  if (!c) return [];
  const n = slideCount(c);
  const out: ZipEntry[] = [];
  for (let s = 0; s < n; s++) {
    const blob = await renderPng(c, lib, s);
    out.push({ name: `${fileBase(asset)}${n > 1 ? `-cartao-${s + 1}` : ''}.png`, data: new Uint8Array(await blob.arrayBuffer()) });
  }
  return out;
}

const taintMessage = 'O browser bloqueou a exportação porque uma imagem vem de outro site. Envie a imagem para a biblioteca do projeto e tente de novo.';

/** Um criativo: PNG direto (ou ZIP com os cartões do carrossel). */
export async function exportCreative(asset: CreativeAsset, lib: CreativeLibraryItem[]): Promise<ExportOutcome> {
  try {
    const files = await creativePngs(asset, lib);
    if (files.length === 0) return { ok: false, reason: 'Este criativo não tem composição para exportar.' };
    if (files.length === 1) download(new Blob([files[0].data as BlobPart], { type: 'image/png' }), files[0].name);
    else download(new Blob([buildZip(files) as BlobPart], { type: 'application/zip' }), `${fileBase(asset)}.zip`);
    return { ok: true, files: files.length };
  } catch (e) {
    return { ok: false, reason: e instanceof DOMException && e.name === 'SecurityError' ? taintMessage : 'Não foi possível gerar o PNG.' };
  }
}

/** Vários criativos num ZIP. */
export async function exportCreativesZip(assets: CreativeAsset[], lib: CreativeLibraryItem[], zipName: string): Promise<ExportOutcome> {
  try {
    const files: ZipEntry[] = [];
    for (const a of assets) files.push(...(await creativePngs(a, lib)));
    if (files.length === 0) return { ok: false, reason: 'Não há criativos com composição para exportar.' };
    download(new Blob([buildZip(files) as BlobPart], { type: 'application/zip' }), zipName);
    return { ok: true, files: files.length };
  } catch (e) {
    return { ok: false, reason: e instanceof DOMException && e.name === 'SecurityError' ? taintMessage : 'Não foi possível gerar os PNG.' };
  }
}

// ---------------------------------------------------------------------------
// Envio de imagens para a biblioteca (reduzidas antes de guardar)
// ---------------------------------------------------------------------------

export async function fileToLibraryDataUrl(file: File, kind: 'image' | 'logo'): Promise<string> {
  const max = kind === 'logo' ? 600 : 1600;
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('imagem inválida'));
      i.src = url;
    });
    const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * s);
    canvas.height = Math.round(img.naturalHeight * s);
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
    // Logótipos mantêm transparência (PNG); fotografias em JPEG.
    return kind === 'logo' ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}
