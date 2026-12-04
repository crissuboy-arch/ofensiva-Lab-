/**
 * M9.1 — Fábrica de criativos (sem custo de imagem).
 *
 * Tudo aqui é lógica pura, sem interface:
 *  - briefing do criativo a partir do projeto de oferta (M7);
 *  - ângulos e copies por regras, só com o que está no briefing;
 *  - variantes (modelo × formato), regenerar uma só, editar, versões, duplicar;
 *  - verificação antes de exportar.
 *
 * Regras fixas: nunca inventar testemunhos, resultados, números, selos, escassez
 * ou contagens regressivas. O que falta no briefing fica "Por escrever".
 * Um criativo guarda a COMPOSIÇÃO (texto, cores, posições) e referências às imagens
 * da biblioteca do projeto; o PNG só é desenhado quando se exporta.
 */
import type { CreativeAsset, CreativeFormat, OfferRecord } from '../../types/radar';
import type { OfferWorkspace } from '../offers/workspace';

export const POR_ESCREVER = 'Por escrever';

// ---------------------------------------------------------------------------
// Formatos e modelos
// ---------------------------------------------------------------------------

export const FORMATS: CreativeFormat[] = ['1:1', '4:5', '9:16', '16:9'];

export const FORMAT_SIZE: Record<CreativeFormat, { w: number; h: number }> = {
  '1:1': { w: 1080, h: 1080 },
  '4:5': { w: 1080, h: 1350 },
  '9:16': { w: 1080, h: 1920 },
  '16:9': { w: 1920, h: 1080 },
};

export const FORMAT_LABEL: Record<CreativeFormat, string> = {
  '1:1': 'Quadrado 1:1',
  '4:5': 'Feed 4:5',
  '9:16': 'Vertical 9:16',
  '16:9': 'Horizontal 16:9',
};

export type CreativeTemplateId =
  | 'ebook-mockup'
  | 'device-mockup'
  | 'typographic'
  | 'infographic'
  | 'comparison'
  | 'carousel'
  | 'story'
  | 'order-bump';

export const TEMPLATES: { id: CreativeTemplateId; label: string; text: string; formats: CreativeFormat[] }[] = [
  { id: 'ebook-mockup', label: 'Mockup de eBook / kit', text: 'Capa do produto em livro, com a promessa ao lado.', formats: ['1:1', '4:5', '9:16', '16:9'] },
  { id: 'device-mockup', label: 'Produto no telemóvel / tablet', text: 'A imagem do produto dentro de um ecrã.', formats: ['1:1', '4:5', '9:16', '16:9'] },
  { id: 'typographic', label: 'Tipográfico', text: 'Só texto forte, com a cor da marca.', formats: ['1:1', '4:5', '9:16', '16:9'] },
  { id: 'infographic', label: 'Infográfico editorial', text: 'Objetivo, passos numerados, alerta e etiquetas.', formats: ['1:1', '4:5', '9:16', '16:9'] },
  { id: 'comparison', label: 'Comparação (antes / depois do método)', text: 'A situação antes e depois — nunca resultados de clientes.', formats: ['1:1', '4:5', '9:16', '16:9'] },
  { id: 'carousel', label: 'Carrossel', text: 'Vários cartões: gancho, pontos e CTA.', formats: ['1:1', '4:5'] },
  { id: 'story', label: 'Story', text: 'Vertical com zonas seguras para a interface.', formats: ['9:16'] },
  { id: 'order-bump', label: 'Imagem de order bump', text: 'Cartão "adicionar ao pedido" para o checkout.', formats: ['1:1', '4:5', '16:9'] },
];

export const TEMPLATE_LABEL = Object.fromEntries(TEMPLATES.map((t) => [t.id, t.label])) as Record<CreativeTemplateId, string>;

export type CreativeObjective = 'conversao' | 'trafego' | 'reconhecimento' | 'remarketing';
export const OBJECTIVE_LABEL: Record<CreativeObjective, string> = {
  conversao: 'Conversão (vendas)',
  trafego: 'Tráfego para a página',
  reconhecimento: 'Reconhecimento',
  remarketing: 'Remarketing',
};
const OBJECTIVE_CTA: Record<CreativeObjective, string> = {
  conversao: 'Quero começar',
  trafego: 'Saber mais',
  reconhecimento: 'Conhecer',
  remarketing: 'Voltar à oferta',
};

// ---------------------------------------------------------------------------
// Biblioteca do projeto (imagens e logótipos)
// ---------------------------------------------------------------------------

export interface CreativeLibraryItem {
  id: string;
  kind: 'image' | 'logo';
  label: string;
  /** data URL (enviada e reduzida) ou URL. Na nuvem, a sincronização troca data URLs por storage://. */
  url: string;
  addedAt: string;
}

export const MAX_LIBRARY_ITEMS = 24;

export function addLibraryItem(lib: CreativeLibraryItem[] | undefined, item: Omit<CreativeLibraryItem, 'id' | 'addedAt'>, nowIso: string): CreativeLibraryItem[] {
  const list = lib ?? [];
  if (list.some((x) => x.url === item.url)) return list;
  return [{ ...item, id: newId('lib', nowIso), addedAt: nowIso }, ...list].slice(0, MAX_LIBRARY_ITEMS);
}

/** Tamanho aproximado (bytes) das imagens guardadas no browser. */
export function libraryBytes(lib: CreativeLibraryItem[] | undefined): number {
  return (lib ?? []).reduce((n, x) => n + (x.url.startsWith('data:') ? Math.round(x.url.length * 0.75) : 0), 0);
}

// ---------------------------------------------------------------------------
// Briefing do criativo
// ---------------------------------------------------------------------------

export interface CreativePalette {
  background: string;
  text: string;
  accent: string;
  ctaText: string;
  /** Cor secundária (ornamentos, filetes). */
  detail: string;
  /** Alertas (infográfico). */
  alert: string;
  surface: string;
}

export interface CreativeBriefInput {
  offerId: string | null;
  productName: string;
  avatar: string;
  problem: string;
  desire: string;
  transformation: string;
  mechanism: string;
  positioning: string;
  pains: string[];
  deliverables: string[];
  bonuses: string[];
  orderBumps: string[];
  price: string;
  guarantee: string;
  objective: CreativeObjective;
  accent: string;
  /** Ids da biblioteca. */
  productImageId?: string;
  logoId?: string;
}

const clean = (s: string | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
const cleanList = (l: string[] | undefined) => (l ?? []).map(clean).filter(Boolean);

export function briefFromOffer(
  offer: Pick<OfferRecord, 'id' | 'name' | 'priceDisplay'> & { workspace?: OfferWorkspace; creativeLibrary?: CreativeLibraryItem[] },
  objective: CreativeObjective,
  accent?: string
): CreativeBriefInput {
  const b = offer.workspace?.briefing;
  const lib = offer.creativeLibrary ?? [];
  return {
    offerId: offer.id,
    productName: clean(b?.mainProduct) || clean(offer.workspace?.name) || clean(offer.name),
    avatar: clean(b?.avatar),
    problem: clean(b?.problem),
    desire: clean(b?.desire),
    transformation: clean(b?.transformation),
    mechanism: clean(b?.mechanism),
    positioning: clean(b?.positioning),
    pains: cleanList(b?.pains),
    deliverables: cleanList(b?.deliverables),
    bonuses: cleanList(b?.bonuses),
    orderBumps: cleanList(b?.orderBumps),
    price: clean(b?.price) || (offer.priceDisplay && !/sugerid/i.test(offer.priceDisplay) ? clean(offer.priceDisplay) : ''),
    guarantee: clean(b?.guarantee),
    objective,
    accent: isHex(accent) ? accent! : '#FF5A4E',
    productImageId: lib.find((x) => x.kind === 'image')?.id,
    logoId: lib.find((x) => x.kind === 'logo')?.id,
  };
}

// ---------------------------------------------------------------------------
// Ângulos (regras, sem IA)
// ---------------------------------------------------------------------------

export type AngleKind = 'dor' | 'desejo' | 'mecanismo' | 'kit' | 'comparacao' | 'garantia' | 'oferta' | 'avatar';

export const ANGLE_LABEL: Record<AngleKind | 'ia' | 'manual', string> = {
  dor: 'Dor',
  desejo: 'Desejo',
  mecanismo: 'Mecanismo',
  kit: 'O que recebe',
  comparacao: 'Antes e depois do método',
  garantia: 'Garantia',
  oferta: 'Oferta',
  avatar: 'Para quem é',
  ia: 'Sugestão da IA',
  manual: 'Escrito por si',
};

export interface AdAngle {
  kind: AngleKind | 'ia' | 'manual';
  label: string;
  hook: string;
  headline: string;
  subheadline: string;
  primaryText: string;
  cta: string;
  bullets: string[];
  before?: string;
  after?: string;
  source: 'rules' | 'ai' | 'user';
}

const cap = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const low = (s: string) => (s && !/^[A-ZÁÉÍÓÚÂÊÔÃÕÇ]{2}/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);
const noDot = (s: string) => s.replace(/[.!?…]+$/, '');
const firstOf = (...xs: string[]) => xs.find((x) => x) ?? '';

/**
 * Ângulos possíveis com o briefing atual. Um ângulo só aparece se tiver os campos de que precisa;
 * nunca se acrescenta texto factual que não esteja no briefing.
 */
export function anglesFromBrief(brief: CreativeBriefInput): AdAngle[] {
  const p = brief.productName || POR_ESCREVER;
  const promise = firstOf(brief.transformation, brief.desire);
  const cta = OBJECTIVE_CTA[brief.objective];
  const mech = brief.mechanism;
  const out: AdAngle[] = [];
  const add = (a: Omit<AdAngle, 'label' | 'cta' | 'source'> & { cta?: string }) =>
    out.push({ cta, ...a, label: ANGLE_LABEL[a.kind], source: 'rules' });

  const pain = firstOf(brief.pains[0] ?? '', brief.problem);
  if (pain) {
    add({
      kind: 'dor',
      hook: `${cap(noDot(pain))}?`,
      headline: promise ? cap(noDot(promise)) : p,
      subheadline: mech ? `Com ${noDot(mech)}.` : p,
      primaryText: `Se ${low(noDot(pain))} faz parte do seu dia a dia, ${p} mostra outro caminho${mech ? `: ${noDot(mech)}` : ''}.`,
      bullets: brief.pains.slice(0, 3),
    });
  }
  if (promise) {
    add({
      kind: 'desejo',
      hook: `${cap(noDot(promise))}.`,
      headline: cap(noDot(promise)),
      subheadline: p,
      primaryText: `${p}: ${low(noDot(promise))}${mech ? `, com ${noDot(mech)}` : ''}.`,
      bullets: brief.deliverables.slice(0, 3),
    });
  }
  if (mech) {
    add({
      kind: 'mecanismo',
      hook: `Conheça ${noDot(mech)}.`,
      headline: cap(noDot(mech)),
      subheadline: promise ? cap(noDot(promise)) : p,
      primaryText: `${cap(noDot(mech))} é a base de ${p}.${promise ? ` O objetivo: ${low(noDot(promise))}.` : ''}`,
      bullets: brief.deliverables.slice(0, 3),
    });
  }
  if (brief.deliverables.length > 0) {
    add({
      kind: 'kit',
      hook: `O que vem em ${p}:`,
      headline: `O que vem em ${p}`,
      subheadline: promise ? cap(noDot(promise)) : '',
      primaryText: `Dentro de ${p}: ${brief.deliverables.slice(0, 4).join(', ')}${brief.bonuses.length ? `. Bónus: ${brief.bonuses.slice(0, 2).join(', ')}` : ''}.`,
      bullets: brief.deliverables.slice(0, 4),
    });
  }
  if ((brief.problem || pain) && promise) {
    add({
      kind: 'comparacao',
      hook: `Antes: ${low(noDot(firstOf(brief.problem, pain)))}. Depois: ${low(noDot(promise))}.`,
      headline: mech ? `Antes e depois de ${noDot(mech)}` : `Antes e depois de ${p}`,
      subheadline: p,
      primaryText: `Do ponto de partida (${low(noDot(firstOf(brief.problem, pain)))}) ao objetivo (${low(noDot(promise))}).`,
      bullets: [],
      before: cap(noDot(firstOf(brief.problem, pain))),
      after: cap(noDot(promise)),
    });
  }
  if (brief.avatar) {
    add({
      kind: 'avatar',
      hook: `Para ${low(noDot(brief.avatar))}.`,
      headline: `Feito para ${low(noDot(brief.avatar))}`,
      subheadline: promise ? cap(noDot(promise)) : p,
      primaryText: `${p} foi pensado para ${low(noDot(brief.avatar))}.`,
      bullets: brief.pains.slice(0, 3),
    });
  }
  if (brief.guarantee) {
    add({
      kind: 'garantia',
      hook: `Experimente com garantia: ${noDot(brief.guarantee)}.`,
      headline: `Garantia: ${noDot(brief.guarantee)}`,
      subheadline: p,
      primaryText: `${p} tem garantia (${noDot(brief.guarantee)}), nas condições da página de vendas.`,
      bullets: brief.deliverables.slice(0, 3),
    });
  }
  if (brief.price) {
    add({
      kind: 'oferta',
      hook: `${p} por ${brief.price}.`,
      headline: p,
      subheadline: promise ? cap(noDot(promise)) : '',
      primaryText: `${p} por ${brief.price}${brief.guarantee ? `, com garantia (${noDot(brief.guarantee)})` : ''}.`,
      bullets: brief.deliverables.slice(0, 3),
      cta: brief.objective === 'conversao' ? 'Quero o meu' : cta,
    });
  }
  if (out.length === 0) {
    out.push({
      kind: 'manual',
      label: ANGLE_LABEL.manual,
      hook: POR_ESCREVER,
      headline: brief.productName || POR_ESCREVER,
      subheadline: POR_ESCREVER,
      primaryText: POR_ESCREVER,
      cta,
      bullets: [],
      source: 'rules',
    });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Composição
// ---------------------------------------------------------------------------

export type TextPosition = 'top' | 'center' | 'bottom';
export type ImagePosition = 'left' | 'right' | 'top' | 'bottom' | 'background' | 'none';
export type LogoPosition = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'hidden';

export interface CarouselSlide {
  headline: string;
  body: string;
}

export interface CreativeComposition {
  template: CreativeTemplateId;
  format: CreativeFormat;
  headline: string;
  subheadline: string;
  cta: string;
  /** Etiqueta curta (preço, "Novo", nome do método). Nunca selos inventados. */
  badge: string;
  bullets: string[];
  before?: string;
  after?: string;
  slides?: CarouselSlide[];
  productName: string;
  palette: CreativePalette;
  paletteId: PaletteId;
  font: 'serif' | 'sans';
  imageId?: string;
  logoId?: string;
  crop: { zoom: number; x: number; y: number };
  positions: { text: TextPosition; image: ImagePosition; logo: LogoPosition };
  angleKind: AdAngle['kind'];
  objective?: CreativeObjective;
  /** Cor da marca usada para as paletas (a paleta "editorial" não a usa). */
  brandAccent?: string;
}

export type PaletteId = 'escuro' | 'claro' | 'cor' | 'editorial';

export const PALETTE_LABEL: Record<PaletteId, string> = {
  escuro: 'Escuro',
  claro: 'Claro',
  cor: 'Cor da marca',
  editorial: 'Editorial (creme, verde e dourado)',
};

export function paletteFor(id: PaletteId, accent: string): CreativePalette {
  const a = isHex(accent) ? accent : '#FF5A4E';
  switch (id) {
    case 'escuro':
      return { background: '#15171C', text: '#F5F5F2', accent: a, ctaText: readableOn(a), detail: '#B8FF65', alert: '#FF5A4E', surface: '#22252C' };
    case 'claro':
      return { background: '#F5F5F2', text: '#15171C', accent: a, ctaText: readableOn(a), detail: '#15171C', alert: '#C8202A', surface: '#FFFFFF' };
    case 'cor':
      return { background: a, text: readableOn(a), accent: readableOn(a) === '#FFFFFF' ? '#15171C' : '#FFFFFF', ctaText: readableOn(a) === '#FFFFFF' ? '#FFFFFF' : '#15171C', detail: readableOn(a), alert: '#15171C', surface: mix(a, readableOn(a), 0.12) };
    case 'editorial':
    default:
      return { background: '#FBF7EF', text: '#123D2B', accent: '#123D2B', ctaText: '#FBF7EF', detail: '#C9A45C', alert: '#C8202A', surface: '#FFFFFF' };
  }
}

const STYLE_PALETTES: PaletteId[] = ['editorial', 'escuro', 'claro', 'cor'];

function defaultPositions(template: CreativeTemplateId, format: CreativeFormat, style: number): CreativeComposition['positions'] {
  const wide = format === '16:9';
  const square = format === '1:1';
  let image: ImagePosition = 'none';
  if (template === 'ebook-mockup' || template === 'device-mockup' || template === 'order-bump') {
    image = wide || square ? (style % 2 ? 'left' : 'right') : style % 2 ? 'top' : 'bottom';
  } else if (template === 'story') {
    image = 'top';
  } else if (template === 'typographic') {
    image = style === 2 ? 'background' : 'none';
  }
  return { text: 'center', image, logo: style % 2 ? 'top-right' : 'top-left' };
}

function slidesFor(angle: AdAngle, brief: CreativeBriefInput): CarouselSlide[] {
  const pts = (angle.bullets.length ? angle.bullets : brief.deliverables).slice(0, 4);
  const slides: CarouselSlide[] = [{ headline: angle.hook, body: angle.subheadline }];
  if (pts.length) pts.forEach((x, i) => slides.push({ headline: `${i + 1}.`, body: x }));
  else slides.push({ headline: angle.headline, body: brief.mechanism || POR_ESCREVER });
  slides.push({ headline: angle.cta, body: brief.productName || POR_ESCREVER });
  return slides;
}

export function compositionFrom(
  angle: AdAngle,
  brief: CreativeBriefInput,
  template: CreativeTemplateId,
  format: CreativeFormat,
  style: number,
  keep?: Partial<Pick<CreativeComposition, 'palette' | 'paletteId' | 'font' | 'imageId' | 'logoId' | 'crop' | 'positions'>>
): CreativeComposition {
  const paletteId = keep?.paletteId ?? STYLE_PALETTES[style % STYLE_PALETTES.length];
  const bump = brief.orderBumps[0];
  const isBump = template === 'order-bump';
  return {
    template,
    format,
    headline: isBump ? bump || POR_ESCREVER : angle.headline || POR_ESCREVER,
    subheadline: isBump ? (bump ? `Complemento de ${brief.productName || 'o produto'}` : POR_ESCREVER) : angle.subheadline,
    cta: isBump ? 'Adicionar ao pedido' : angle.cta,
    badge: isBump ? '' : angle.kind === 'oferta' && brief.price ? brief.price : '',
    // O infográfico precisa de passos: sem pontos no ângulo, usa os entregáveis ou as dores do briefing.
    bullets: (template === 'infographic' && angle.bullets.length === 0 ? (brief.deliverables.length ? brief.deliverables : brief.pains) : angle.bullets).slice(0, template === 'infographic' ? 4 : 3),
    before: angle.before,
    after: angle.after,
    slides: template === 'carousel' ? slidesFor(angle, brief) : undefined,
    productName: brief.productName || POR_ESCREVER,
    palette: keep?.palette ?? paletteFor(paletteId, brief.accent),
    paletteId,
    font: keep?.font ?? (paletteId === 'editorial' || style % 2 === 1 ? 'serif' : 'sans'),
    imageId: keep?.imageId ?? brief.productImageId,
    logoId: keep?.logoId ?? brief.logoId,
    crop: keep?.crop ?? { zoom: 1, x: 0, y: 0 },
    positions: keep?.positions ?? defaultPositions(template, format, style),
    angleKind: angle.kind,
    objective: brief.objective,
    brandAccent: brief.accent,
  };
}

// ---------------------------------------------------------------------------
// Criativos, variantes, versões
// ---------------------------------------------------------------------------

export interface CreativeVersion {
  id: string;
  label: string;
  createdAt: string;
  composition: CreativeComposition;
  hook: string;
  primaryText: string;
}

export const MAX_CREATIVE_VERSIONS = 20;
export const MAX_BATCH = 48;

let seq = 0;
function newId(prefix: string, nowIso: string) {
  seq = (seq + 1) % 1000;
  return `${prefix}-${Date.parse(nowIso).toString(36)}-${seq.toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

const typeFor = (t: CreativeTemplateId, f: CreativeFormat): CreativeAsset['creativeType'] =>
  t === 'story' ? 'stories' : t === 'carousel' ? 'carrossel' : f === '9:16' ? 'vertical' : 'quadrado';

function titleFor(c: CreativeComposition, angleLabel: string) {
  return `${TEMPLATE_LABEL[c.template]} · ${angleLabel} · ${c.format}`;
}

export function assetFrom(
  comp: CreativeComposition,
  angle: AdAngle,
  brief: CreativeBriefInput,
  opts: { nowIso: string; batchId?: string; id?: string }
): CreativeAsset {
  return {
    id: opts.id ?? newId('cr', opts.nowIso),
    projectId: brief.offerId ?? 'fabrica',
    linkedOfferId: brief.offerId ?? undefined,
    title: titleFor(comp, angle.label),
    format: comp.format,
    creativeType: typeFor(comp.template, comp.format),
    angle: angle.label,
    hook: angle.hook,
    primaryText: angle.primaryText,
    cta: comp.cta,
    ctrEstimate: 'Por testar',
    status: 'Em teste',
    accentColor: comp.palette.accent,
    priceDisplay: brief.price || undefined,
    carouselSlides: comp.slides?.map((s, i) => `Slide ${i + 1}: ${s.headline} — ${s.body}`),
    composition: comp,
    batchId: opts.batchId,
    copySource: angle.source,
    createdAt: opts.nowIso,
    updatedAt: opts.nowIso,
    versions: [{ id: newId('cv', opts.nowIso), label: 'Criação', createdAt: opts.nowIso, composition: comp, hook: angle.hook, primaryText: angle.primaryText }],
  };
}

export interface BuildVariantsInput {
  brief: CreativeBriefInput;
  angles: AdAngle[];
  templates: CreativeTemplateId[];
  formats: CreativeFormat[];
  /** Variantes por modelo (1–4): cada uma com outro ângulo e outro estilo. */
  perTemplate: number;
  nowIso: string;
}

/** Gera as variantes. Cada modelo só usa os formatos que suporta. No máximo MAX_BATCH. */
export function buildVariants(input: BuildVariantsInput): CreativeAsset[] {
  const angles = input.angles.length ? input.angles : anglesFromBrief(input.brief);
  const per = Math.max(1, Math.min(4, Math.round(input.perTemplate)));
  const batchId = newId('lote', input.nowIso);
  const out: CreativeAsset[] = [];
  input.templates.forEach((t, ti) => {
    const def = TEMPLATES.find((x) => x.id === t);
    if (!def) return;
    let formats = input.formats.filter((f) => def.formats.includes(f));
    if (formats.length === 0) formats = [def.formats[0]];
    for (let v = 0; v < per; v++) {
      let angle = angles[(ti + v) % angles.length];
      if (t === 'comparison') angle = angles.find((a) => a.before && a.after) ?? angle;
      for (const f of formats) {
        if (out.length >= MAX_BATCH) return;
        out.push(assetFrom(compositionFrom(angle, input.brief, t, f, v), angle, input.brief, { nowIso: input.nowIso, batchId }));
      }
    }
  });
  return out;
}

function pushVersion(asset: CreativeAsset, label: string, nowIso: string): CreativeVersion[] {
  const v: CreativeVersion | null = asset.composition
    ? { id: newId('cv', nowIso), label, createdAt: nowIso, composition: asset.composition, hook: asset.hook, primaryText: asset.primaryText }
    : null;
  return [...(asset.versions ?? []), ...(v ? [v] : [])].slice(-MAX_CREATIVE_VERSIONS);
}

/**
 * Regenera SÓ este criativo: outro ângulo e outro estilo, mantendo modelo, formato,
 * imagens, recorte e logótipo. O estado anterior fica no histórico.
 */
export function regenerateCreative(asset: CreativeAsset, brief: CreativeBriefInput, angles: AdAngle[], nowIso: string): CreativeAsset {
  const c = asset.composition;
  if (!c) return asset;
  const list = angles.length ? angles : anglesFromBrief(brief);
  const idx = list.findIndex((a) => a.label === asset.angle);
  const angle = list.length > 1 ? list[(idx + 1 + list.length) % list.length] : list[0];
  const nextPalette = STYLE_PALETTES[(STYLE_PALETTES.indexOf(c.paletteId) + 1) % STYLE_PALETTES.length];
  const comp = compositionFrom(angle, brief, c.template, c.format, STYLE_PALETTES.indexOf(nextPalette), {
    paletteId: nextPalette,
    imageId: c.imageId,
    logoId: c.logoId,
    crop: c.crop,
  });
  return {
    ...assetFrom(comp, angle, brief, { nowIso, batchId: asset.batchId, id: asset.id }),
    status: asset.status,
    createdAt: asset.createdAt ?? nowIso,
    versions: pushVersion(asset, 'Antes de regenerar', nowIso),
  };
}

/** Edição no editor. O texto passa a "escrito por si". */
export function updateComposition(asset: CreativeAsset, patch: Partial<CreativeComposition>, nowIso: string, extra?: Partial<Pick<CreativeAsset, 'hook' | 'primaryText'>>): CreativeAsset {
  if (!asset.composition) return asset;
  const composition = { ...asset.composition, ...patch };
  const textChanged = ['headline', 'subheadline', 'cta', 'badge', 'bullets', 'slides', 'before', 'after'].some((k) => k in patch) || !!extra;
  return {
    ...asset,
    ...extra,
    composition,
    cta: composition.cta,
    accentColor: composition.palette.accent,
    format: composition.format,
    creativeType: typeFor(composition.template, composition.format),
    title: titleFor(composition, asset.angle),
    carouselSlides: composition.slides?.map((s, i) => `Slide ${i + 1}: ${s.headline} — ${s.body}`),
    copySource: textChanged ? 'user' : asset.copySource,
    updatedAt: nowIso,
  };
}

export function saveCreativeVersion(asset: CreativeAsset, label: string, nowIso: string): CreativeAsset {
  return { ...asset, versions: pushVersion(asset, label.trim() || 'Guardada por si', nowIso), updatedAt: nowIso };
}

export function restoreCreativeVersion(asset: CreativeAsset, versionId: string, nowIso: string): CreativeAsset | null {
  const v = asset.versions?.find((x) => x.id === versionId);
  if (!v || !asset.composition) return null;
  const before = pushVersion(asset, 'Antes de repor', nowIso);
  const restored = updateComposition({ ...asset, versions: before }, v.composition, nowIso, { hook: v.hook, primaryText: v.primaryText });
  return { ...restored, copySource: asset.copySource };
}

export function duplicateCreative(asset: CreativeAsset, nowIso: string): CreativeAsset {
  const id = newId('cr', nowIso);
  return {
    ...asset,
    id,
    title: `${asset.title} (Cópia)`,
    status: 'Em teste',
    createdAt: nowIso,
    updatedAt: nowIso,
    versions: asset.composition
      ? [{ id: newId('cv', nowIso), label: 'Criação (cópia)', createdAt: nowIso, composition: asset.composition, hook: asset.hook, primaryText: asset.primaryText }]
      : [],
  };
}

/** Muda o formato de um criativo, ajustando as posições por defeito. */
export function changeFormat(asset: CreativeAsset, format: CreativeFormat, nowIso: string): CreativeAsset {
  const c = asset.composition;
  if (!c) return asset;
  const def = TEMPLATES.find((t) => t.id === c.template);
  if (def && !def.formats.includes(format)) return asset;
  return updateComposition(asset, { format, positions: { ...defaultPositions(c.template, format, 0), logo: c.positions.logo } }, nowIso);
}

/** Briefing atual do projeto de um criativo (para regenerar). */
export function briefForAsset(
  asset: CreativeAsset,
  offers: (Pick<OfferRecord, 'id' | 'name' | 'priceDisplay'> & { workspace?: OfferWorkspace; creativeLibrary?: CreativeLibraryItem[] })[]
): CreativeBriefInput | null {
  const offer = offers.find((o) => o.id === asset.linkedOfferId);
  if (!offer || !asset.composition) return null;
  return briefFromOffer(offer, asset.composition.objective ?? 'conversao', asset.composition.brandAccent ?? asset.composition.palette.accent);
}

// ---------------------------------------------------------------------------
// Verificação antes de exportar
// ---------------------------------------------------------------------------

export interface CreativeIssue {
  level: 'error' | 'warn';
  text: string;
}

const FAKE_PROOF = /(depoimento|testemunho|avalia[çc][ãa]o|\b\d[\d.,]*\s*(alun[oa]s|client[ea]s|vendas|pessoas)\b|garantid[oa]s?\s+(resultado|lucro)|últimas? (vagas|unidades)|só hoje|termina (hoje|em)|\b\d{1,3}\s?%)/i;

export function checkCreative(asset: CreativeAsset, lib: CreativeLibraryItem[] = []): CreativeIssue[] {
  const c = asset.composition;
  if (!c) return [];
  const issues: CreativeIssue[] = [];
  const texts = [c.headline, c.subheadline, c.cta, c.badge, ...c.bullets, c.before ?? '', c.after ?? '', ...(c.slides ?? []).flatMap((s) => [s.headline, s.body])];
  if (texts.some((t) => t.includes(POR_ESCREVER))) issues.push({ level: 'error', text: 'Há texto "Por escrever".' });
  if (!c.headline.trim()) issues.push({ level: 'error', text: 'Falta o título.' });
  if (!c.cta.trim()) issues.push({ level: 'warn', text: 'Falta o texto do botão (CTA).' });
  const all = [...texts, asset.hook, asset.primaryText].join(' \n ');
  if (FAKE_PROOF.test(all)) issues.push({ level: 'warn', text: 'O texto parece ter prova social, números, percentagens ou escassez. Confirme que é real e comprovável.' });
  if (c.headline.length > 90) issues.push({ level: 'warn', text: 'Título longo: pode ficar pequeno no formato escolhido.' });
  const ratio = contrast(c.palette.text, c.palette.background);
  if (ratio < 4.5) issues.push({ level: 'warn', text: `Contraste do texto fraco (${ratio.toFixed(1)}:1; recomendado 4,5:1).` });
  const btn = contrast(c.palette.ctaText, c.palette.accent);
  if (btn < 3) issues.push({ level: 'warn', text: `Contraste do botão fraco (${btn.toFixed(1)}:1; recomendado 3:1).` });
  const needsImage = c.template === 'ebook-mockup' || c.template === 'device-mockup' || c.template === 'story';
  if (needsImage && !lib.some((x) => x.id === c.imageId)) issues.push({ level: 'warn', text: 'Sem imagem do produto: é desenhado um marcador com o nome.' });
  const img = lib.find((x) => x.id === c.imageId);
  if (img && /^https?:/i.test(img.url)) issues.push({ level: 'warn', text: 'A imagem vem de outro site: a exportação PNG pode ser bloqueada pelo browser. Envie a imagem para a biblioteca.' });
  return issues;
}

// ---------------------------------------------------------------------------
// Cores
// ---------------------------------------------------------------------------

export function isHex(s: string | undefined): boolean {
  return !!s && /^#([0-9a-f]{6}|[0-9a-f]{3})$/i.test(s.trim());
}

function rgb(hex: string): [number, number, number] {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function lum(hex: string) {
  const [r, g, b] = rgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  if (!isHex(a) || !isHex(b)) return 21;
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100;
}

export function readableOn(bg: string): '#FFFFFF' | '#15171C' {
  return contrast('#FFFFFF', bg) >= contrast('#15171C', bg) ? '#FFFFFF' : '#15171C';
}

export function mix(a: string, b: string, t: number): string {
  const [x, y] = [rgb(a), rgb(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
}

export function slugify(s: string): string {
  return (
    s
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60) || 'criativo'
  );
}
