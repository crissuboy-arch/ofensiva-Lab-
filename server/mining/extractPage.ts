/**
 * Extração de factos de uma página de vendas, sem dependências e sem IA.
 * Tudo o que sai daqui foi lido diretamente do HTML.
 */
import type { DetectedPrice, PageFacts } from '../../src/lib/mining/analysisTypes';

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

function stripNonContent(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|template|iframe|canvas)\b[\s\S]*?<\/\1\s*>/gi, ' ');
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
  return {
    url,
    finalUrl,
    host,
    title: (meta['og:title'] || titleTag || headings[0] || host).slice(0, 200),
    description: (meta['og:description'] || meta['description'] || meta['twitter:description'] || '').slice(0, 500),
    imageUrl,
    language: html.match(/<html\b[^>]*\blang=["']?([\w-]+)/i)?.[1] ?? null,
    headings,
    prices: findPrices(text),
    platforms: detectPlatforms(html),
    textLength: text.length,
    text,
  };
}
