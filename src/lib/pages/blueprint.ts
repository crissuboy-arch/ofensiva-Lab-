/**
 * M8 — Do mapa de estrutura a uma página PRÓPRIA.
 *
 * - A arquitetura (ordem e tipo de blocos) vem do mapa; o texto vem do briefing do projeto (M7)
 *   ou fica "por escrever". Nunca há textos, imagens ou código da página de origem.
 * - Depoimentos só com depoimentos reais e autorizados; sem contagens regressivas, selos ou escassez.
 * - Verificação de SEO/acessibilidade antes de exportar e exportação HTML pela ordem dos blocos.
 */
import type { ProductVisualIdentity, SalesPageBlock, SalesPageRecord, SalesPageSectionId } from '../../types/radar';
import { buildBlankSalesPage, formatProductPrice, slugifyTitle, TEMPLATE_LIBRARY } from '../../utils/salesPageEngine';
import { parsePrice, type OfferWorkspace } from '../offers/workspace';
import { SECTION_KIND_LABEL, type PageStructureMap, type SectionKind } from './structure';

export const KIND_TO_BLOCK: Record<SectionKind, SalesPageSectionId> = {
  hero: 'hero',
  problem: 'problem-block',
  benefits: 'benefit-cards',
  mechanism: 'mechanism',
  'how-it-works': 'how-it-works',
  demo: 'product-demo',
  kit: 'what-you-get',
  bonuses: 'bonuses',
  testimonials: 'testimonials',
  offer: 'offer-price',
  guarantee: 'guarantee',
  faq: 'faq',
  about: 'custom-block',
  cta: 'final-cta',
  content: 'custom-block',
};

/** Blocos que o clonador sabe criar (os 13 do pedido + bloco livre). */
export const CLONER_BLOCKS: { id: SalesPageSectionId; label: string }[] = [
  { id: 'hero', label: 'Hero' },
  { id: 'benefit-cards', label: 'Benefícios' },
  { id: 'problem-block', label: 'Problema' },
  { id: 'mechanism', label: 'Mecanismo' },
  { id: 'how-it-works', label: 'Como funciona' },
  { id: 'product-demo', label: 'Demonstração' },
  { id: 'what-you-get', label: 'Conteúdo do kit' },
  { id: 'bonuses', label: 'Bónus' },
  { id: 'testimonials', label: 'Prova legítima' },
  { id: 'offer-price', label: 'Oferta' },
  { id: 'guarantee', label: 'Garantia' },
  { id: 'faq', label: 'FAQ' },
  { id: 'final-cta', label: 'CTA' },
  { id: 'custom-block', label: 'Bloco livre' },
];
const BLOCK_LABEL = new Map(CLONER_BLOCKS.map((b) => [b.id, b.label]));

export interface BlueprintItem {
  id: string;
  /** Tipo lido na origem (null = acrescentado por si). */
  sourceKind: SectionKind | null;
  target: SalesPageSectionId;
  include: boolean;
}

/** Mapa → lista editável de blocos. Garante hero, oferta e CTA final. */
export function blueprintFromMap(map: PageStructureMap): BlueprintItem[] {
  const items: BlueprintItem[] = map.sections.map((s, i) => ({ id: `bp-${i}`, sourceKind: s.kind, target: KIND_TO_BLOCK[s.kind], include: true }));
  if (!items.some((i) => i.target === 'hero')) items.unshift({ id: 'bp-add-hero', sourceKind: null, target: 'hero', include: true });
  if (!items.some((i) => i.target === 'offer-price')) {
    const at = items.findIndex((i) => i.target === 'guarantee' || i.target === 'faq' || i.target === 'final-cta');
    items.splice(at < 0 ? items.length : at, 0, { id: 'bp-add-offer', sourceKind: null, target: 'offer-price', include: true });
  }
  if (items[items.length - 1]?.target !== 'final-cta') items.push({ id: 'bp-add-cta', sourceKind: null, target: 'final-cta', include: true });
  return items;
}

export const describeSource = (k: SectionKind | null) => (k ? SECTION_KIND_LABEL[k] : 'Acrescentado');

// ---------------------------------------------------------------------------

const TODO = 'Por escrever';
const has = (s?: string) => Boolean(s && s.trim());
const listOf = (xs?: string[]) => (xs ?? []).map((x) => x.trim()).filter(Boolean);

function fillBlock(target: SalesPageSectionId, ws: OfferWorkspace | null, title: string): Omit<SalesPageBlock, 'id' | 'label' | 'visible'> {
  const b = ws?.briefing;
  const t = (v: string | undefined, fallback: string) => (has(v) ? v!.trim() : fallback);
  const needs = (...vals: (string | string[] | undefined)[]) => !vals.some((v) => (Array.isArray(v) ? listOf(v).length : has(v)));
  switch (target) {
    case 'hero':
      return {
        type: target,
        eyebrow: t(b?.niche, ''),
        heading: t(b?.transformation, title),
        subheading: t(b?.mechanism ? `Com ${b.mechanism.trim()}` : b?.desire, `${TODO}: a promessa principal, em uma frase verdadeira.`),
        ctaLabel: 'Quero começar',
        needsWriting: needs(b?.transformation),
      };
    case 'problem-block':
      return {
        type: target,
        eyebrow: 'O problema',
        heading: t(b?.problem, `${TODO}: o problema principal do comprador`),
        body: listOf(b?.pains).join(' · ') || `${TODO}: descreva a dor com as palavras do seu cliente.`,
        needsWriting: needs(b?.problem),
      };
    case 'benefit-cards': {
      const items = listOf([b?.desire ?? '', b?.transformation ?? '', b?.positioning ?? '']);
      return { type: target, heading: 'O que muda para si', items: items.length ? items : [`${TODO}: benefício 1`, `${TODO}: benefício 2`, `${TODO}: benefício 3`], needsWriting: !items.length };
    }
    case 'mechanism':
      return {
        type: target,
        eyebrow: 'O método',
        heading: t(b?.mechanism, `${TODO}: o nome do seu método`),
        body: t(b?.positioning, `${TODO}: porque é diferente do que já tentaram.`),
        needsWriting: needs(b?.mechanism),
      };
    case 'how-it-works':
      return { type: target, heading: 'Como funciona', items: [`${TODO}: passo 1`, `${TODO}: passo 2`, `${TODO}: passo 3`], needsWriting: true };
    case 'product-demo':
      return { type: target, heading: 'Veja por dentro', body: `${TODO}: mostre o produto real (imagem ou vídeo seus).`, imageUrl: '', needsWriting: true };
    case 'what-you-get': {
      const items = listOf(b?.deliverables);
      return { type: target, heading: t(b?.mainProduct, 'O que vai receber'), items: items.length ? items : [`${TODO}: entregável 1`], needsWriting: !items.length };
    }
    case 'bonuses': {
      const items = listOf(b?.bonuses);
      return { type: target, heading: 'Bónus', items: items.length ? items : [`${TODO}: bónus real (ou esconda este bloco)`], needsWriting: !items.length };
    }
    case 'testimonials':
      return {
        type: target,
        heading: 'O que dizem os clientes',
        customNote: 'Só aparecem depoimentos reais e autorizados registados no produto. Nunca invente depoimentos.',
        needsWriting: true,
      };
    case 'offer-price':
      return { type: target, heading: title, subheading: t(b?.price, `${TODO}: preço e condições`), ctaLabel: 'Quero o meu acesso', needsWriting: needs(b?.price) };
    case 'guarantee':
      return { type: target, heading: t(b?.guarantee, `${TODO}: a garantia real (prazo e condições)`), body: has(b?.guarantee) ? '' : 'Só garantias que vai cumprir.', needsWriting: needs(b?.guarantee) };
    case 'faq':
      return { type: target, heading: 'Perguntas frequentes', items: [], customNote: `${TODO}: acrescente perguntas e respostas no painel FAQ.`, needsWriting: true };
    case 'final-cta':
      return { type: target, heading: `Comece hoje: ${title}`, subheading: '', ctaLabel: 'Quero começar', needsWriting: false };
    default:
      return { type: target, heading: `${TODO}`, body: `${TODO}: conteúdo deste bloco.`, needsWriting: true };
  }
}

export interface BuildFromBlueprintInput {
  title: string;
  items: BlueprintItem[];
  map: PageStructureMap;
  workspace: OfferWorkspace | null;
  linkedOfferId?: string;
  /** 'template' = estilo do modelo RADAR; 'source' = cores lidas na origem (só as cores). */
  styleChoice: 'template-01-visual' | 'template-02-premium' | 'source';
  screenshotDataUrl?: string;
  nowIso: string;
}

export function styleFor(choice: BuildFromBlueprintInput['styleChoice'], map: PageStructureMap): ProductVisualIdentity {
  if (choice !== 'source') return { ...(TEMPLATE_LIBRARY.find((t) => t.id === choice) ?? TEMPLATE_LIBRARY[0]).defaultStyle, spacing: 'normal' };
  const base = TEMPLATE_LIBRARY[0].defaultStyle;
  const [accent, ...rest] = map.palette;
  const light = rest.find((c) => luminance(c) > 0.8);
  const dark = rest.find((c) => luminance(c) < 0.08);
  return { ...base, primaryAccent: accent ?? base.primaryAccent, highlightSurface: light ?? base.highlightSurface, textColor: dark ?? base.textColor, spacing: 'normal' };
}

export function buildPageFromBlueprint(input: BuildFromBlueprintInput): SalesPageRecord {
  const base = buildBlankSalesPage({ title: input.title, templateId: 'template-blank' });
  const stamp = Date.parse(input.nowIso).toString(36);
  const blocks: SalesPageBlock[] = input.items
    .filter((i) => i.include)
    .map((item, n) => ({
      id: `blk-${stamp}-${n}`,
      label: `${n + 1}. ${BLOCK_LABEL.get(item.target) ?? item.target}`,
      visible: item.target !== 'testimonials', // fica escondido até haver depoimentos reais
      ...fillBlock(item.target, input.workspace, input.title),
    }));
  const b = input.workspace?.briefing;
  const price = b ? parsePrice(b.price) : 0;
  const currency = (b?.currency.trim().toUpperCase() || 'EUR').slice(0, 3);
  const style = styleFor(input.styleChoice, input.map);
  const commercialConfig = {
    ...base.commercialConfig,
    promoPrice: price || null,
    currencyCode: currency,
    currencySymbol: currency === 'BRL' ? 'R$' : currency === 'USD' ? '$' : currency === 'EUR' ? '€' : currency,
    guaranteeTitle: b?.guarantee.trim() ?? '',
    primaryCtaText: 'Quero começar',
  };
  const slug = slugifyTitle(input.title);
  return {
    ...base,
    id: `page-${stamp}-${Math.random().toString(36).slice(2, 6)}`,
    slug,
    sourceMode: 'from-structure',
    status: 'Rascunho',
    blocks,
    style,
    commercialConfig,
    structure: { map: input.map, screenshotDataUrl: input.screenshotDataUrl },
    linkedOfferId: input.linkedOfferId,
    seoTitle: input.title.slice(0, 60),
    seoDescription: (b?.transformation.trim() || '').slice(0, 160),
    versions: [
      {
        id: `ver-${stamp}`,
        label: 'Criada pelo clonador',
        savedAt: input.nowIso,
        blocks: JSON.parse(JSON.stringify(blocks)),
        style: { ...style },
        commercialConfig: { ...commercialConfig },
      },
    ],
    createdAt: input.nowIso,
    updatedAt: input.nowIso,
    publicUrlPreview: `https://preview-local.radar/${slug}`,
  };
}

/** Duplicar página: cópia em rascunho com histórico novo. */
export function duplicatePage(page: SalesPageRecord, nowIso: string): SalesPageRecord {
  const stamp = Date.parse(nowIso).toString(36);
  const copy: SalesPageRecord = JSON.parse(JSON.stringify(page));
  const title = `${page.pageTitle} (Cópia)`;
  return {
    ...copy,
    id: `page-${stamp}-${Math.random().toString(36).slice(2, 6)}`,
    pageTitle: title,
    slug: slugifyTitle(title),
    status: 'Rascunho',
    versions: [{ id: `ver-${stamp}`, label: `Cópia de "${page.pageTitle}"`, savedAt: nowIso, blocks: copy.blocks, style: copy.style, commercialConfig: copy.commercialConfig }],
    publicUrlPreview: `https://preview-local.radar/${slugifyTitle(title)}`,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

// ---------------------------------------------------------------------------
// Verificação antes de exportar
// ---------------------------------------------------------------------------

function luminance(hex: string): number {
  const m = hex.trim().match(/^#?([0-9a-f]{6}|[0-9a-f]{3})$/i);
  if (!m) return 0.5;
  const h = m[1].length === 3 ? m[1].split('').map((c) => c + c).join('') : m[1];
  const [r, g, bl] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
}

export function contrastRatio(a: string, b: string): number {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return Math.round(((l1 + 0.05) / (l2 + 0.05)) * 100) / 100;
}

export interface PageIssue {
  level: 'error' | 'warn';
  text: string;
  blockId?: string;
}

const CTA_BLOCKS: SalesPageSectionId[] = ['hero', 'primary-cta', 'offer-price', 'final-cta'];

export function checkPage(page: SalesPageRecord): PageIssue[] {
  const out: PageIssue[] = [];
  const visible = page.blocks.filter((b) => b.visible);
  const seoTitle = page.seoTitle.trim();
  if (!seoTitle) out.push({ level: 'error', text: 'Falta o título SEO.' });
  else if (seoTitle.length > 60) out.push({ level: 'warn', text: `Título SEO com ${seoTitle.length} caracteres (recomendado até 60).` });
  const desc = page.seoDescription.trim();
  if (!desc) out.push({ level: 'error', text: 'Falta a descrição SEO.' });
  else if (desc.length > 160) out.push({ level: 'warn', text: `Descrição SEO com ${desc.length} caracteres (recomendado até 160).` });

  const h1 = visible.filter((b) => b.type === 'hero').length;
  if (h1 !== 1) out.push({ level: 'error', text: h1 === 0 ? 'Não há título principal (H1): mostre um bloco Hero.' : `Há ${h1} blocos Hero visíveis: deve haver exatamente um H1.` });

  for (const b of visible) {
    if (b.imageUrl && !has(b.imageAlt)) out.push({ level: 'error', text: `"${b.label}": imagem sem texto alternativo.`, blockId: b.id });
    if (CTA_BLOCKS.includes(b.type) && (b.ctaLabel || b.type !== 'hero') && !has(b.ctaUrl) && !has(page.commercialConfig.checkoutUrl)) {
      out.push({ level: 'error', text: `"${b.label}": botão sem link (defina o checkout ou o link do bloco).`, blockId: b.id });
    }
    if (b.ctaUrl && !/^(https:\/\/|#)/i.test(b.ctaUrl.trim())) out.push({ level: 'warn', text: `"${b.label}": o link do botão devia começar por https:// ou #.`, blockId: b.id });
    const text = [b.heading, b.subheading, b.body, ...(b.items ?? [])].join(' ');
    if (b.needsWriting || /Por escrever/.test(text)) out.push({ level: 'warn', text: `"${b.label}": ainda por escrever.`, blockId: b.id });
  }
  if (visible.some((b) => b.type === 'testimonials') && !page.testimonials.some((t) => t.authorized && !t.isFictionalDemo)) {
    out.push({ level: 'error', text: 'Bloco de depoimentos visível sem depoimentos reais e autorizados: esconda-o ou registe depoimentos reais.' });
  }
  const textC = contrastRatio(page.style.textColor, page.style.canvasSurface);
  if (textC < 4.5) out.push({ level: 'error', text: `Contraste do texto sobre o fundo é ${textC}:1 (mínimo 4,5:1).` });
  const btnC = contrastRatio('#ffffff', page.style.primaryAccent);
  if (btnC < 3) out.push({ level: 'warn', text: `Contraste do texto dos botões é ${btnC}:1 (recomendado pelo menos 3:1; ideal 4,5:1).` });
  return out;
}

// ---------------------------------------------------------------------------
// Exportação HTML pela ordem dos blocos (páginas do clonador)
// ---------------------------------------------------------------------------

const esc = (s = '') => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const GAP = { compact: '16px', normal: '28px', airy: '48px' } as const;

export function renderOrderedPageHtml(page: SalesPageRecord, lang = 'pt'): string {
  const href = (b: SalesPageBlock) => esc(b.ctaUrl?.trim() || page.commercialConfig.checkoutUrl.trim() || '#oferta');
  const price = formatProductPrice(page.commercialConfig.promoPrice ?? page.commercialConfig.originalPrice, page.commercialConfig.currencySymbol);
  const realTestimonials = page.testimonials.filter((t) => t.authorized && !t.isFictionalDemo);
  const list = (items?: string[], ordered = false) =>
    items?.length ? `<${ordered ? 'ol' : 'ul'}>${items.filter((i) => i.trim()).map((i) => `<li>${esc(i)}</li>`).join('')}</${ordered ? 'ol' : 'ul'}>` : '';
  const img = (b: SalesPageBlock) => (b.imageUrl ? `<img src="${esc(b.imageUrl)}" alt="${esc(b.imageAlt || '')}" loading="lazy" />` : '');
  const cta = (b: SalesPageBlock, label?: string) => `<a class="cta" href="${href(b)}">${esc(label || b.ctaLabel || page.commercialConfig.primaryCtaText)}</a>`;

  const section = (b: SalesPageBlock): string => {
    switch (b.type) {
      case 'hero':
        return `<header class="hero">${b.eyebrow ? `<p class="eyebrow">${esc(b.eyebrow)}</p>` : ''}<h1>${esc(b.heading || page.pageTitle)}</h1>${b.subheading ? `<p class="sub">${esc(b.subheading)}</p>` : ''}${cta(b)}${img(b)}</header>`;
      case 'how-it-works':
        return `<section class="card"><h2>${esc(b.heading || '')}</h2>${list(b.items, true)}</section>`;
      case 'testimonials':
        return realTestimonials.length
          ? `<section class="card"><h2>${esc(b.heading || '')}</h2>${realTestimonials.map((t) => `<blockquote><p>“${esc(t.text)}”</p><cite>${esc(t.authorName)}${t.context ? ` · ${esc(t.context)}` : ''}</cite></blockquote>`).join('')}</section>`
          : '';
      case 'offer-price':
        return `<section id="oferta" class="card center"><h2>${esc(b.heading || page.pageTitle)}</h2>${price ? `<p class="price">${esc(price)}</p>` : ''}${b.subheading ? `<p>${esc(b.subheading)}</p>` : ''}${cta(b)}</section>`;
      case 'faq':
        return page.faqs.length ? `<section class="card"><h2>${esc(b.heading || 'Perguntas frequentes')}</h2>${page.faqs.map((f) => `<details><summary>${esc(f.question)}</summary><p>${esc(f.answer)}</p></details>`).join('')}</section>` : '';
      case 'final-cta':
      case 'primary-cta':
        return `<section class="hero">${b.heading ? `<h2>${esc(b.heading)}</h2>` : ''}${b.subheading ? `<p class="sub">${esc(b.subheading)}</p>` : ''}${cta(b)}</section>`;
      default:
        return `<section class="card">${b.eyebrow ? `<p class="eyebrow">${esc(b.eyebrow)}</p>` : ''}${b.heading ? `<h2>${esc(b.heading)}</h2>` : ''}${b.subheading ? `<p class="sub">${esc(b.subheading)}</p>` : ''}${b.body ? `<p>${esc(b.body)}</p>` : ''}${list(b.items)}${img(b)}</section>`;
    }
  };

  const s = page.style;
  return `<!doctype html>
<html lang="${esc(lang)}">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${esc(page.seoTitle || page.pageTitle)}</title>
<meta name="description" content="${esc(page.seoDescription)}" />
<meta property="og:title" content="${esc(page.seoTitle || page.pageTitle)}" />
<meta property="og:description" content="${esc(page.seoDescription)}" />
<style>
:root{--accent:${s.primaryAccent};--highlight:${s.highlightSurface};--canvas:${s.canvasSurface};--ink:${s.textColor};--gap:${GAP[s.spacing ?? 'normal']}}
*{box-sizing:border-box}body{margin:0;font-family:"${s.bodyFont}",system-ui,sans-serif;background:var(--canvas);color:var(--ink);line-height:1.6}
h1,h2{font-family:"${s.headingFont}",Georgia,serif;line-height:1.2}h1{font-size:clamp(1.9rem,4vw,3rem);margin:.4em 0}
main{max-width:960px;margin:0 auto;padding:24px 18px;display:flex;flex-direction:column;gap:var(--gap)}
.hero{text-align:center;padding:24px 8px}.eyebrow{font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--accent)}
.sub{font-size:1.1rem;max-width:680px;margin:0 auto 20px;opacity:.85}.card{background:#fff;border:1px solid rgba(0,0,0,.08);border-radius:16px;padding:24px}
.center{text-align:center}.cta{display:inline-block;background:var(--accent);color:#fff;text-decoration:none;font-weight:700;padding:15px 30px;border-radius:999px}
.cta:focus-visible{outline:3px solid var(--ink);outline-offset:3px}.price{font-size:2.2rem;font-weight:800;color:var(--accent)}
img{max-width:100%;height:auto;border-radius:14px;display:block;margin:20px auto}blockquote{margin:0 0 16px}details{margin:8px 0}
</style>
</head>
<body>
<main>
${page.blocks.filter((b) => b.visible).map(section).filter(Boolean).join('\n')}
</main>
</body>
</html>`;
}
