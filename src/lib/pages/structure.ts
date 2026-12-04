/**
 * M8 — Leitura da ARQUITETURA de uma página de vendas (sem IA, sem dependências).
 *
 * Corre no servidor (URL lido com proteção SSRF) e no browser (HTML colado pelo utilizador).
 * Só guarda a estrutura: tipos de secção, ordem, níveis de título, contagens, cores e fontes
 * aproximadas. Nenhum texto, imagem ou código da página de origem é guardado, para que a página
 * criada a partir do mapa seja original.
 */

export type SectionKind =
  | 'hero'
  | 'problem'
  | 'benefits'
  | 'mechanism'
  | 'how-it-works'
  | 'demo'
  | 'kit'
  | 'bonuses'
  | 'testimonials'
  | 'offer'
  | 'guarantee'
  | 'faq'
  | 'about'
  | 'cta'
  | 'content';

export const SECTION_KIND_LABEL: Record<SectionKind, string> = {
  hero: 'Hero',
  problem: 'Problema',
  benefits: 'Benefícios',
  mechanism: 'Mecanismo',
  'how-it-works': 'Como funciona',
  demo: 'Demonstração',
  kit: 'Conteúdo do kit',
  bonuses: 'Bónus',
  testimonials: 'Prova social',
  offer: 'Oferta e preço',
  guarantee: 'Garantia',
  faq: 'FAQ',
  about: 'Sobre o autor',
  cta: 'Chamada final',
  content: 'Conteúdo',
};

export interface StructureSection {
  index: number;
  kind: SectionKind;
  /** Nível do título que abre a secção (1–3) ou null no topo sem título. */
  headingLevel: number | null;
  /** Só o comprimento do título, não o texto. */
  headingChars: number;
  ctaCount: number;
  imageCount: number;
  videoCount: number;
  listItemCount: number;
  hasForm: boolean;
  hasPrice: boolean;
}

export interface PageStructureMap {
  /** Só o domínio da origem (ou null se o HTML foi colado). */
  sourceHost: string | null;
  readAt: string;
  sections: StructureSection[];
  totals: { h1: number; h2: number; h3: number; ctas: number; images: number; videos: number; forms: number };
  mobile: { viewportMeta: boolean; mediaQueries: number };
  /** Cores mais usadas (hex), sem preto/branco puros. */
  palette: string[];
  /** Famílias de letra declaradas. */
  fonts: string[];
  trust: { guarantee: boolean; testimonials: boolean; faq: boolean; securePayment: boolean };
  /** Avisos: elementos que NÃO serão reproduzidos. */
  warnings: string[];
}

// ---------------------------------------------------------------------------

const decode = (s: string) =>
  s
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d) || 32))
    .replace(/&[a-z]+;/gi, ' ');
const textOf = (html: string) => decode(html.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const HIDDEN =
  /<([a-z][a-z0-9]*)\b(?=[^>]*(?:\shidden(?=[\s>=/])|style\s*=\s*["'][^"']*(?:display\s*:\s*none|visibility\s*:\s*hidden)))[^>]*>[\s\S]*?<\/\1\s*>/gi;

function bodyContent(html: string): string {
  const body = html.match(/<body\b[^>]*>([\s\S]*)<\/body>/i)?.[1] ?? html;
  return body
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|template|svg|canvas)\b[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(HIDDEN, ' ');
}

const RULES: [SectionKind, RegExp][] = [
  ['faq', /\b(perguntas|duvidas|faq|preguntas|questions|frequent)/],
  ['guarantee', /\b(garantia|guarantee|reembolso|devolu|money.?back|refund)/],
  ['bonuses', /\b(bonus|bonos|brinde|presente|gift)/],
  ['testimonials', /\b(depoiment|testemunh|testimon|o que (dizem|falam)|avalia|reviews?|resultados d[eo]s? (alun|client))/],
  ['how-it-works', /\b(como funciona|passo a passo|em \d+ passos|etapas|how it works|step)/],
  ['mechanism', /\b(metodo|sistema|segredo|mecanismo|protocolo|framework|method|system|formula)/],
  ['kit', /\b(o que (vai|vais|voce vai|vc vai) receber|conteudo|modulos?|inclui|o que esta incluido|kit|what you get|included|entregaveis)/],
  ['about', /\b(quem sou|quem e|sobre (mim|a autora|o autor|nos)|about|criador|criadora|conheca)/],
  ['problem', /\b(cansad|problema|dificuldade|frustra|sofre|sofrimento|nao consegue|struggl|problem|dor\b|dores)/],
  ['benefits', /\b(benefic|vantag|voce vai (aprender|conseguir)|vais aprender|aprender|para quem|learn|benefits|transforma)/],
  ['demo', /\b(veja|demonstra|por dentro|na pratica|preview|amostra|inside)/],
  ['offer', /\b(oferta|preco|investimento|plano|price|pricing|comprar|garanta (ja|o seu|a sua))/],
];

const CTA_RE = /<(a|button)\b[^>]*>[\s\S]*?<\/\1\s*>/gi;
const CTA_WORDS = /\b(compr|quero|garant|acess|inscrev|comec|adquir|buy|get|order|checkout|pagar|sim[,!]? quero)/;
const CHECKOUT_HOST = /(hotmart|kiwify|eduzz|monetizze|braip|perfectpay|stripe|gumroad|clickbank|digistore|thrivecart|samcart|checkout|pay\.)/i;
const PRICE_RE = /(R\$\s?\d|€\s?\d|\d\s?€|US\$\s?\d|\$\s?\d{1,4}(?:[.,]\d{2})?\b|\d+x de)/i;

function countCtas(html: string): number {
  let n = 0;
  for (const m of html.matchAll(CTA_RE)) {
    const tag = m[0];
    const href = tag.match(/href\s*=\s*["']([^"']+)/i)?.[1] ?? '';
    if (m[1].toLowerCase() === 'button' || CHECKOUT_HOST.test(href) || /class\s*=\s*["'][^"']*(btn|button|cta)/i.test(tag) || CTA_WORDS.test(norm(textOf(tag)))) n++;
  }
  return n;
}

function classify(headingText: string, sectionText: string, s: Omit<StructureSection, 'kind' | 'index'>, isFirst: boolean, isLast: boolean): SectionKind {
  if (isFirst && (s.headingLevel === 1 || s.headingLevel === null)) return 'hero';
  const h = norm(headingText);
  for (const [kind, re] of RULES) if (re.test(h)) return kind;
  if (s.hasPrice) return 'offer';
  const body = norm(sectionText.slice(0, 600));
  for (const [kind, re] of RULES) if (kind !== 'offer' && re.test(body)) return kind;
  if (s.videoCount > 0) return 'demo';
  if (isLast && s.ctaCount > 0) return 'cta';
  if (s.listItemCount >= 3) return 'benefits';
  return 'content';
}

function hexColors(css: string): string[] {
  const counts = new Map<string, number>();
  for (const m of css.matchAll(/#([0-9a-f]{6}|[0-9a-f]{3})\b/gi)) {
    let hex = m[1].toLowerCase();
    if (hex.length === 3) hex = hex.split('').map((c) => c + c).join('');
    if (hex === 'ffffff' || hex === '000000') continue;
    counts.set(`#${hex}`, (counts.get(`#${hex}`) ?? 0) + 1);
  }
  for (const m of css.matchAll(/rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/gi)) {
    const hex = `#${[m[1], m[2], m[3]].map((v) => Math.min(255, Number(v)).toString(16).padStart(2, '0')).join('')}`;
    if (hex === '#ffffff' || hex === '#000000') continue;
    counts.set(hex, (counts.get(hex) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([c]) => c);
}

function fontFamilies(html: string): string[] {
  const out = new Set<string>();
  for (const m of html.matchAll(/fonts\.googleapis\.com\/css2?\?([^"'\s>]+)/gi)) {
    for (const f of m[1].matchAll(/family=([^&:;]+)/g)) out.add(decodeURIComponent(f[1].replace(/\+/g, ' ')).trim());
  }
  const GENERIC = /^(inherit|initial|sans-serif|serif|monospace|system-ui|-apple-system|blinkmacsystemfont|cursive|var\(.*)$/i;
  for (const m of html.matchAll(/font-family\s*:\s*([^;}"]+)/gi)) {
    const first = m[1].split(',')[0].replace(/['"]/g, '').replace(/&quot;/g, '').trim();
    if (first && !GENERIC.test(first) && first.length < 40) out.add(first);
  }
  return [...out].slice(0, 4);
}

/** Lê a estrutura. `html` é a página completa (head + body). */
export function parsePageStructure(html: string, sourceUrl: string | null, nowIso = new Date().toISOString()): PageStructureMap {
  const head = html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1] ?? '';
  const styleCss = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join('\n');
  const inlineCss = [...html.matchAll(/style\s*=\s*"([^"]*)"/gi)].map((m) => m[1]).join(';');
  const body = bodyContent(html);

  // Divide pelas aberturas de H1/H2 (e H3 se não houver H2).
  const h2count = (body.match(/<h2\b/gi) ?? []).length;
  const splitRe = h2count >= 2 ? /<h[12]\b/gi : /<h[123]\b/gi;
  const starts = [...body.matchAll(splitRe)].map((m) => m.index ?? 0);
  const chunks: string[] = [];
  if (!starts.length) chunks.push(body);
  else {
    if (textOf(body.slice(0, starts[0])).length > 40 || /<(a|button|img|video)\b/i.test(body.slice(0, starts[0]))) chunks.push(body.slice(0, starts[0]));
    starts.forEach((s, i) => chunks.push(body.slice(s, starts[i + 1] ?? body.length)));
  }

  const sections: StructureSection[] = chunks.map((chunk, i) => {
    const hm = chunk.match(/^\s*<h([1-3])\b[^>]*>([\s\S]*?)<\/h\1\s*>/i) ?? chunk.match(/<h([1-3])\b[^>]*>([\s\S]*?)<\/h\1\s*>/i);
    const headingText = hm ? textOf(hm[2]) : '';
    const base = {
      headingLevel: hm ? Number(hm[1]) : null,
      headingChars: headingText.length,
      ctaCount: countCtas(chunk),
      imageCount: (chunk.match(/<img\b/gi) ?? []).length,
      videoCount: (chunk.match(/<video\b|<iframe\b[^>]*(youtube|vimeo|wistia|vturb|panda)/gi) ?? []).length,
      listItemCount: (chunk.match(/<li\b/gi) ?? []).length,
      hasForm: /<form\b|<input\b[^>]*type\s*=\s*["']?email/i.test(chunk),
      hasPrice: PRICE_RE.test(textOf(chunk)),
    };
    return { index: i, kind: classify(headingText, textOf(chunk), base, i === 0, i === chunks.length - 1), ...base };
  });

  const allText = norm(textOf(body));
  const warnings: string[] = [];
  if (/(countdown|contagem regressiva|cronometro|timer|expira em|termina em)/.test(allText + norm(html.slice(0, 200000).match(/class\s*=\s*["'][^"']*(countdown|timer)[^"']*/i)?.[0] ?? ''))) {
    warnings.push('Contagem regressiva detetada: não será reproduzida (só se usa um prazo real definido por si).');
  }
  if (sections.some((s) => s.kind === 'testimonials')) {
    warnings.push('Depoimentos detetados: o bloco só entra com depoimentos reais e autorizados dos seus produtos.');
  }
  if (/(vagas|unidades) (restantes|limitadas)|ultimas vagas|so restam/.test(allText)) {
    warnings.push('Escassez detetada ("últimas vagas"): não será reproduzida.');
  }
  if (/(\d{2,3}[.,]?\d{3}|\d+ mil) (alun[oa]s|client[ea]s|pessoas|vendas|compradores)/.test(allText)) {
    warnings.push('Números de alunos/vendas detetados: não são copiados nem convertidos em prova.');
  }

  let host: string | null = null;
  if (sourceUrl) {
    try {
      host = new URL(sourceUrl).hostname;
    } catch {
      host = null;
    }
  }

  return {
    sourceHost: host,
    readAt: nowIso,
    sections,
    totals: {
      h1: (body.match(/<h1\b/gi) ?? []).length,
      h2: (body.match(/<h2\b/gi) ?? []).length,
      h3: (body.match(/<h3\b/gi) ?? []).length,
      ctas: sections.reduce((a, s) => a + s.ctaCount, 0),
      images: sections.reduce((a, s) => a + s.imageCount, 0),
      videos: sections.reduce((a, s) => a + s.videoCount, 0),
      forms: sections.filter((s) => s.hasForm).length,
    },
    mobile: {
      viewportMeta: /<meta\b[^>]*name\s*=\s*["']viewport["'][^>]*width\s*=\s*device-width/i.test(head || html),
      mediaQueries: (styleCss.match(/@media\b[^{]*\b(max|min)-width/gi) ?? []).length,
    },
    palette: hexColors(`${styleCss};${inlineCss};${(head.match(/<meta\b[^>]*theme-color[^>]*>/i) ?? [''])[0]}`),
    fonts: fontFamilies(html),
    trust: {
      guarantee: sections.some((s) => s.kind === 'guarantee') || /garantia|guarantee/.test(allText),
      testimonials: sections.some((s) => s.kind === 'testimonials'),
      faq: sections.some((s) => s.kind === 'faq'),
      securePayment: /(compra|pagamento|checkout) (100% )?segur|secure (checkout|payment)|ssl/.test(allText),
    },
    warnings,
  };
}
