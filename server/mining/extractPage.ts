/**
 * Extração de factos de uma página de vendas, sem dependências e sem IA.
 * Tudo o que sai daqui foi lido diretamente do HTML.
 */
import type { DetectedPrice, PageFacts } from '../../src/lib/mining/analysisTypes.js';

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', euro: '€', copy: '©', reg: '®',
  aacute: 'á', agrave: 'à', acirc: 'â', atilde: 'ã', eacute: 'é', ecirc: 'ê', iacute: 'í',
  oacute: 'ó', ocirc: 'ô', otilde: 'õ', uacute: 'ú', ccedil: 'ç', ntilde: 'ñ',
  Aacute: 'Á', Agrave: 'À', Acirc: 'Â', Atilde: 'Ã', Eacute: 'É', Ecirc: 'Ê', Iacute: 'Í',
  Oacute: 'Ó', Ocirc: 'Ô', Otilde: 'Õ', Uacute: 'Ú', Ccedil: 'Ç', Ntilde: 'Ñ',
  ndash: '–', mdash: '—', hellip: '…', laquo: '«', raquo: '»', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”',
};

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : m;
    }
    return NAMED_ENTITIES[e] ?? NAMED_ENTITIES[e.toLowerCase()] ?? m;
  });
}

const clean = (s: string) => decodeEntities(s.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();

function parseAttrs(tag: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  for (const m of tag.matchAll(/([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*("([^"]*)"|'([^']*)'|([^\s"'>]+))/g)) {
    attrs[m[1].toLowerCase()] = decodeEntities(m[3] ?? m[4] ?? m[5] ?? '');
  }
  return attrs;
}

/**
 * Elementos escondidos (atributo hidden, display:none, visibility:hidden): não são texto visível
 * e são o sítio habitual para instruções escondidas dirigidas à IA. Aproximação por regex:
 * remove até ao primeiro fecho da mesma etiqueta.
 */
const HIDDEN_ELEMENT =
  /<([a-z][a-z0-9]*)\b(?=[^>]*(?:\shidden(?=[\s>=/])|style\s*=\s*["'][^"']*(?:display\s*:\s*none|visibility\s*:\s*hidden)))[^>]*>[\s\S]*?<\/\1\s*>/gi;

function stripNonContent(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|template|iframe|canvas)\b[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(HIDDEN_ELEMENT, ' ');
}

/** Texto visível aproximado, com quebras nos blocos. */
export function visibleText(html: string): string {
  const body = html.match(/<body\b[^>]*>([\s\S]*)<\/body>/i)?.[1] ?? html;
  return decodeEntities(
    stripNonContent(body)
      .replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/section|\/article|\/tr|\/button|\/a)\b[^>]*>/gi, '\n')
      .replace(/<[^>]*>/g, ' ')
  )
    .replace(/[ \t\f\v ]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

function toNumber(raw: string, decimalComma: boolean): number {
  const digits = raw.replace(/[^\d.,]/g, '');
  const normalized = decimalComma ? digits.replace(/\./g, '').replace(',', '.') : digits.replace(/,/g, '');
  return Number.parseFloat(normalized);
}

const PRICE_PATTERNS: { re: RegExp; currency: DetectedPrice['currency']; comma: boolean | 'auto' }[] = [
  { re: /R\$\s?\d{1,3}(?:\.\d{3})*(?:,\d{2})?(?!\d)/g, currency: 'BRL', comma: true },
  { re: /€\s?\d{1,4}(?:[.,]\d{2})?(?!\d)/g, currency: 'EUR', comma: 'auto' },
  { re: /\d{1,4}(?:[.,]\d{2})?\s?€/g, currency: 'EUR', comma: 'auto' },
  { re: /\d{1,4}(?:[.,]\d{2})?\s?EUR\b/g, currency: 'EUR', comma: 'auto' },
  { re: /(?:US\$|USD\s?)\s?\d{1,4}(?:\.\d{2})?(?!\d)/g, currency: 'USD', comma: false },
  { re: /(?<![R\w])\$\s?\d{1,4}(?:\.\d{2})?(?!\d)/g, currency: 'USD', comma: false },
];

export function findPrices(text: string, limit = 8): DetectedPrice[] {
  const found: (DetectedPrice & { index: number })[] = [];
  const seen = new Set<string>();
  for (const { re, currency, comma } of PRICE_PATTERNS) {
    for (const m of text.matchAll(re)) {
      const raw = m[0].trim();
      const useComma = comma === 'auto' ? /,\d{2}\b/.test(raw) : comma;
      const amount = toNumber(raw, useComma);
      if (!Number.isFinite(amount) || amount <= 0 || amount > 100_000) continue;
      const key = `${currency}:${amount}`;
      if (seen.has(key)) continue;
      seen.add(key);
      found.push({ raw, amount, currency, index: m.index ?? 0 });
    }
  }
  return found
    .sort((a, b) => a.index - b.index)
    .slice(0, limit)
    .map(({ index: _i, ...p }) => p);
}

const PLATFORM_SIGNATURES: [string, RegExp][] = [
  ['Hotmart', /hotmart\.com|pay\.hotmart/i],
  ['Kiwify', /kiwify\.(?:com|app)/i],
  ['Eduzz', /eduzz\.com|sun\.eduzz/i],
  ['Monetizze', /monetizze\.com/i],
  ['Braip', /braip\.com/i],
  ['PerfectPay', /perfectpay\.com/i],
  ['Ticto', /ticto\.(?:com|app)/i],
  ['Greenn', /greenn\.com/i],
  ['Hubla', /hub\.la|hubla\.com/i],
  ['Lastlink', /lastlink\.com/i],
  ['Cakto', /cakto\.com/i],
  ['Yampi', /yampi\.(?:com|io)/i],
  ['Stripe', /checkout\.stripe\.com|buy\.stripe\.com|js\.stripe\.com/i],
  ['Gumroad', /gumroad\.com/i],
  ['ClickBank', /clickbank\.(?:net|com)|hop\.clickbank/i],
  ['Digistore24', /digistore24\.com/i],
  ['ThriveCart', /thrivecart\.com/i],
  ['SamCart', /samcart\.com/i],
  ['Shopify', /cdn\.shopify\.com|myshopify\.com/i],
  ['WooCommerce', /woocommerce/i],
  ['Systeme.io', /systeme\.io/i],
  ['Kajabi', /kajabi/i],
  ['Teachable', /teachable\.com/i],
  ['Wix', /wixstatic\.com|wix\.com/i],
  ['WordPress', /wp-content\//i],
  ['Elementor', /elementor/i],
];

export function detectPlatforms(html: string): string[] {
  return PLATFORM_SIGNATURES.filter(([, re]) => re.test(html)).map(([name]) => name);
}

// --- M6: factos observados adicionais ----------------------------------------

const CHECKOUT_LINKS: [string, RegExp][] = [
  ['Hotmart', /^https?:\/\/(pay|go)\.hotmart\.com\//i],
  ['Kiwify', /^https?:\/\/(pay\.kiwify\.com(\.br)?|kiwify\.app)\//i],
  ['Eduzz', /^https?:\/\/(sun|chk)\.eduzz\.com\//i],
  ['Monetizze', /^https?:\/\/app\.monetizze\.com\.br\/checkout/i],
  ['Braip', /^https?:\/\/ev\.braip\.com\//i],
  ['PerfectPay', /^https?:\/\/checkout\.perfectpay\.com\.br\//i],
  ['Ticto', /^https?:\/\/checkout\.ticto\.(app|com\.br)\//i],
  ['Greenn', /^https?:\/\/payfast\.greenn\.com\.br\//i],
  ['Hubla', /^https?:\/\/pay\.hub\.la\//i],
  ['Lastlink', /^https?:\/\/(www\.)?lastlink\.com\/p\//i],
  ['Cakto', /^https?:\/\/pay\.cakto\.com\.br\//i],
  ['Stripe', /^https?:\/\/(buy|checkout)\.stripe\.com\//i],
  ['Gumroad', /^https?:\/\/[\w-]+\.gumroad\.com\/l\/|^https?:\/\/gumroad\.com\/l\//i],
  ['ClickBank', /^https?:\/\/([\w-]+\.)?(pay|hop)\.clickbank\.net/i],
  ['Digistore24', /^https?:\/\/(www\.)?digistore24\.com\/product\//i],
  ['ThriveCart', /^https?:\/\/[\w-]+\.thrivecart\.com\//i],
  ['SamCart', /^https?:\/\/[\w-]+\.samcart\.com\//i],
  ['Checkout próprio', /^https?:\/\/[^/]+\/(checkout|carrinho|cart)\b/i],
];

function uniqueBy(list: string[], max: number): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of list) {
    const k = item.toLowerCase();
    if (!item || seen.has(k)) continue;
    seen.add(k);
    out.push(item);
    if (out.length >= max) break;
  }
  return out;
}

/** Frases do texto visível que correspondem ao padrão. */
function sentencesMatching(text: string, re: RegExp, max: number, maxLen = 220): string[] {
  const parts = text.split(/\n|(?<=[.!?])\s+/).map((p) => p.trim());
  return uniqueBy(parts.filter((p) => p.length >= 12 && p.length <= maxLen && re.test(p)), max);
}

export interface ObservedExtras {
  headline: string;
  subheadline: string;
  ctas: string[];
  checkoutLinks: { platform: string; url: string }[];
  guarantees: string[];
  bonuses: string[];
  faq: string[];
  testimonialBlocks: number;
}

export function extractObservedExtras(html: string, text: string, finalUrl: string): ObservedExtras {
  const content = stripNonContent(html);
  const h1 = content.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
  const headline = h1 ? clean(h1[1]).slice(0, 200) : '';
  const afterH1 = h1 ? content.slice((h1.index ?? 0) + h1[0].length) : content;
  const subheadline = clean(afterH1.match(/<h2\b[^>]*>([\s\S]*?)<\/h2>/i)?.[1] ?? '').slice(0, 240);

  const ctaTexts: string[] = [];
  const checkoutLinks: { platform: string; url: string }[] = [];
  for (const m of content.matchAll(/<(button|a)\b([^>]*)>([\s\S]*?)<\/\1>/gi)) {
    const attrs = parseAttrs(m[2]);
    const label = clean(m[3]);
    let href: string | null = null;
    if (m[1].toLowerCase() === 'a' && attrs.href) {
      try {
        const u = new URL(attrs.href, finalUrl);
        href = u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : null;
      } catch {
        href = null;
      }
    }
    const platform = href ? CHECKOUT_LINKS.find(([, re]) => re.test(href!))?.[0] : undefined;
    if (href && platform && !checkoutLinks.some((c) => c.url === href) && checkoutLinks.length < 6) {
      checkoutLinks.push({ platform, url: href.slice(0, 300) });
    }
    const looksLikeCta = m[1].toLowerCase() === 'button' || /\b(btn|button|cta|botao|botão)\b/i.test(attrs.class ?? '') || !!platform;
    if (looksLikeCta && label.length >= 2 && label.length <= 60) ctaTexts.push(label);
  }
  for (const m of content.matchAll(/<input\b[^>]*>/gi)) {
    const a = parseAttrs(m[0]);
    if ((a.type ?? '').toLowerCase() === 'submit' && a.value && a.value.length <= 60) ctaTexts.push(a.value.trim());
  }

  const faqCandidates = [...content.matchAll(/<(summary|dt|h[2-6]|button|strong|p|span)\b[^>]*>([\s\S]*?)<\/\1>/gi)]
    .map((m) => clean(m[2]))
    .filter((q) => q.endsWith('?') && q.length >= 8 && q.length <= 160);

  const testimonialBlocks = Math.min(
    50,
    (content.match(/<blockquote\b/gi)?.length ?? 0) +
      (content.match(/<[a-z]+\b[^>]*\b(class|id)=["'][^"']*(testimon|depoiment|review|avalia)[^"']*["']/gi)?.length ?? 0)
  );

  return {
    headline,
    subheadline,
    ctas: uniqueBy(ctaTexts, 10),
    checkoutLinks,
    guarantees: sentencesMatching(text, /garantia|reembolso|devolu[çc][ãa]o|devolvemos|money[- ]back|guarantee|garant[íi]a/i, 3),
    bonuses: sentencesMatching(text, /b[óôo]nus/i, 3),
    faq: uniqueBy(faqCandidates, 8),
    testimonialBlocks,
  };
}

export function extractPageFacts(html: string, url: string, finalUrl: string): PageFacts & { text: string } {
  const head = html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1] ?? html.slice(0, 60_000);
  const meta: Record<string, string> = {};
  for (const m of head.matchAll(/<meta\b[^>]*>/gi)) {
    const a = parseAttrs(m[0]);
    const key = (a.property || a.name || '').toLowerCase();
    if (key && a.content && !(key in meta)) meta[key] = a.content.trim();
  }
  const titleTag = clean(head.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '');
  const content = stripNonContent(html);
  const headings = [...content.matchAll(/<h([1-3])\b[^>]*>([\s\S]*?)<\/h\1>/gi)]
    .map((m) => clean(m[2]))
    .filter((h) => h.length > 2 && h.length < 300)
    .filter((h, i, arr) => arr.indexOf(h) === i)
    .slice(0, 12);

  let imageUrl: string | null = meta['og:image'] || meta['twitter:image'] || null;
  if (imageUrl) {
    try {
      const abs = new URL(imageUrl, finalUrl);
      imageUrl = abs.protocol === 'https:' || abs.protocol === 'http:' ? abs.toString() : null;
    } catch {
      imageUrl = null;
    }
  }

  const text = visibleText(html);
  const host = new URL(finalUrl).hostname.replace(/^www\./, '');
  const extras = extractObservedExtras(html, text, finalUrl);
  const description = (meta['og:description'] || meta['description'] || meta['twitter:description'] || '').slice(0, 500);
  return {
    url,
    finalUrl,
    host,
    title: (meta['og:title'] || titleTag || headings[0] || host).slice(0, 200),
    description,
    imageUrl,
    language: html.match(/<html\b[^>]*\blang=["']?([\w-]+)/i)?.[1] ?? null,
    headings,
    prices: findPrices(text),
    platforms: detectPlatforms(html),
    textLength: text.length,
    ...extras,
    subheadline: extras.subheadline || description.slice(0, 240),
    text,
  };
}
