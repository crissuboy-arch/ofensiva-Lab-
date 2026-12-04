import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { WatchedOffer } from '../src/types/radar';
import {
  DEFAULT_FILTERS,
  TREND_MIN_REAL_OFFERS,
  allCollections,
  applyCatalogMarks,
  buildShowcase,
  catalogTouched,
  dedupeOffers,
  discoveredAt,
  filterOffers,
  hasActiveFilters,
  mergeOffer,
  normalizeOfferUrl,
  offerStatus,
  sortOffers,
  toggleCollection,
  verifiedAds,
} from '../src/lib/mining/library';
import { describeSyncStatus } from '../src/components/cloud/CloudBadge';
import { isSessionLostError } from '../src/lib/cloud/sessionFlow';

const NOW = Date.parse('2026-12-04T12:00:00.000Z');
const daysAgo = (n: number) => new Date(NOW - n * 86_400_000).toISOString();

function offer(id: string, extra: Partial<WatchedOffer> = {}): WatchedOffer {
  return {
    id,
    title: `Oferta ${id}`,
    niche: 'Produtividade',
    countryCode: 'PT',
    countryName: 'Portugal',
    priceDisplay: 'PT · € 24',
    priceNumericEur: 24,
    activeAds: 0,
    daysRunning: 0,
    isHot: false,
    imageUrl: '',
    imageAlt: '',
    url: `https://${id}.pt/oferta`,
    promise: 'Promessa',
    mechanism: 'Mecanismo',
    funnelSteps: [],
    adHook: '',
    isWatched: false,
    ...extra,
  };
}

const demo = (id: string, extra: Partial<WatchedOffer> = {}) => offer(id, { isFictionalDemo: true, activeAds: 76, daysRunning: 16, ...extra });
const real = (id: string, extra: Partial<WatchedOffer> = {}) => offer(id, { isFictionalDemo: false, discoveredAt: daysAgo(1), ...extra });
const analysis = (at: string, withAi = true) =>
  ({
    observed: { finalUrl: '', title: '', description: '', headings: [], prices: [], platforms: [], language: 'pt-PT' },
    inferred: withAi
      ? { niche: '', targetAudience: '', promise: '', pains: [], mechanism: '', positioning: '', differentiationOpportunities: [], adHook: '', countryCode: 'PT' }
      : null,
    aiProvider: withAi ? 'openai · gpt-4.1-mini' : null,
    aiError: null,
    analyzedAt: at,
  }) as WatchedOffer['realAnalysis'];
const evidence = (at: string) =>
  ({ query: 'ebook', country: 'PT', libraryUrl: 'https://www.facebook.com/ads/library/?q=ebook', searchedAt: at, sampleSize: 20, ads: [] }) as WatchedOffer['adEvidence'];

test('estado da oferta: fictício, leitura real, leitura + IA, anúncios', () => {
  assert.equal(offerStatus(demo('a')), 'demo');
  assert.equal(offerStatus(real('b', { realAnalysis: analysis(daysAgo(1), false) })), 'url');
  assert.equal(offerStatus(real('c', { realAnalysis: analysis(daysAgo(1)) })), 'url-ai');
  assert.equal(offerStatus(real('d', { adEvidence: evidence(daysAgo(1)) })), 'ads');
});

test('anúncios só aparecem quando há fonte: exemplos com números inventados não contam', () => {
  assert.equal(verifiedAds(demo('a')), null, 'o exemplo tem activeAds=76 mas não tem fonte');
  assert.equal(verifiedAds(real('b', { activeAds: 5 })), null, 'leitura de URL não traz anúncios');
  assert.deepEqual(verifiedAds(real('c', { activeAds: 7, daysRunning: 30, adEvidence: evidence(daysAgo(1)) })), { activeAds: 7, daysRunning: 30, sample: 0 });
});

test('URL normalizado: sem www, protocolo, barra final e parâmetros; pesquisas da Ad Library não contam', () => {
  assert.equal(normalizeOfferUrl('https://www.Loja.pt/Produto/?utm_source=fb#topo'), 'loja.pt/produto');
  assert.equal(normalizeOfferUrl('http://loja.pt/produto'), 'loja.pt/produto');
  assert.equal(normalizeOfferUrl('https://www.facebook.com/ads/library/?q=x'), '');
  assert.equal(normalizeOfferUrl('javascript:alert(1)'), '');
  assert.equal(normalizeOfferUrl(undefined), '');
});

test('deduplicação ao adicionar: o mesmo URL atualiza a oferta e mantém id, marcas e anúncios', () => {
  const adsOffer = real('a', {
    url: 'https://loja.pt/produto?utm_source=fb',
    isWatched: true,
    collections: ['Natal'],
    notes: 'boa',
    activeAds: 9,
    daysRunning: 40,
    adEvidence: evidence(daysAgo(5)),
    discoveredAt: daysAgo(5),
  });
  const analyzed = real('novo', {
    url: 'https://www.loja.pt/produto/',
    title: 'Título lido pela IA',
    realAnalysis: analysis(daysAgo(0)),
    discoveredAt: undefined,
  });
  const res = mergeOffer([adsOffer, demo('x')], analyzed, daysAgo(0));
  assert.equal(res.merged, true);
  assert.equal(res.id, 'a');
  assert.equal(res.list.length, 2, 'não duplica');
  const m = res.list[0];
  assert.equal(m.title, 'Título lido pela IA');
  assert.equal(m.isWatched, true);
  assert.deepEqual(m.collections, ['Natal']);
  assert.equal(m.notes, 'boa');
  assert.equal(m.activeAds, 9, 'a leitura de URL não apaga os anúncios verificados');
  assert.ok(m.adEvidence && m.realAnalysis);
  assert.equal(discoveredAt(m), daysAgo(5), 'mantém a data de descoberta');
});

test('deduplicação: uma pesquisa de anúncios não substitui o que a IA já leu na página', () => {
  const analyzed = real('a', { title: 'Título da IA', promise: 'Promessa da IA', realAnalysis: analysis(daysAgo(3)) });
  const ads = real('b', { url: 'https://a.pt/oferta?fbclid=1', title: 'Nome do anunciante', promise: 'Não analisado', activeAds: 4, daysRunning: 12, adEvidence: evidence(daysAgo(0)) });
  const { list } = mergeOffer([analyzed], ads, daysAgo(0));
  assert.equal(list.length, 1);
  assert.equal(list[0].title, 'Título da IA');
  assert.equal(list[0].promise, 'Promessa da IA');
  assert.equal(list[0].activeAds, 4);
});

test('exemplos fictícios nunca são juntados, mesmo com o mesmo URL', () => {
  const { list, merged } = mergeOffer([demo('a', { url: 'https://x.pt' })], demo('b', { url: 'https://x.pt' }));
  assert.equal(merged, false);
  assert.equal(list.length, 2);
});

test('dedupeOffers junta duplicados já guardados e une coleções', () => {
  const list = dedupeOffers([
    real('novo', { url: 'https://loja.pt/p', collections: ['A'], realAnalysis: analysis(daysAgo(0)) }),
    real('velho', { url: 'https://www.loja.pt/p/', collections: ['B'], isWatched: true }),
    real('outro', { url: 'https://outra.pt' }),
  ]);
  assert.equal(list.length, 2);
  assert.equal(list[0].id, 'novo');
  assert.deepEqual(list[0].collections?.sort(), ['A', 'B']);
  assert.equal(list[0].isWatched, true);
});

test('catálogo: só se guardam as marcas do utilizador; o conteúdo vem sempre do código', () => {
  const original = demo('cat-1', { isWatched: true });
  assert.equal(catalogTouched(original, original), false);
  assert.equal(catalogTouched({ ...original, isWatched: false }, original), true);
  assert.equal(catalogTouched({ ...original, notes: '  ' }, original), false);
  assert.equal(catalogTouched({ ...original, collections: ['X'] }, original), true);

  const stored = [{ ...original, title: 'Título antigo guardado', isWatched: false, notes: 'nota' }];
  const [applied] = applyCatalogMarks([original], stored);
  assert.equal(applied.title, 'Oferta cat-1', 'conteúdo do catálogo prevalece');
  assert.equal(applied.isWatched, false);
  assert.equal(applied.notes, 'nota');
});

test('coleções: criar, remover e listar sem repetidos', () => {
  let o = toggleCollection(real('a'), '  Natal   2026 ');
  assert.deepEqual(o.collections, ['Natal 2026']);
  o = toggleCollection(o, 'Ebooks');
  assert.deepEqual(allCollections([o, toggleCollection(real('b'), 'Ebooks')]), ['Ebooks', 'Natal 2026']);
  o = toggleCollection(toggleCollection(o, 'Natal 2026'), 'Ebooks');
  assert.equal(o.collections, undefined);
  assert.equal(toggleCollection(real('c'), '   ').collections, undefined);
});

test('filtros: texto em vários campos, origem, idioma, data, coleção e preço', () => {
  const offers = [
    real('a', { niche: 'Fitness', notes: 'ver checkout', collections: ['Natal'], realAnalysis: analysis(daysAgo(2)), discoveredAt: daysAgo(2) }),
    real('b', { priceNumericEur: 0, priceDisplay: 'Preço não visível', adEvidence: evidence(daysAgo(40)), discoveredAt: daysAgo(40), isWatched: true }),
    demo('c', { niche: 'Fitness', priceNumericEur: 37 }),
  ];
  const f = (patch: Partial<typeof DEFAULT_FILTERS>) => filterOffers(offers, { ...DEFAULT_FILTERS, ...patch }, NOW).map((o) => o.id);
  assert.deepEqual(f({ text: 'checkout' }), ['a'], 'pesquisa nas notas');
  assert.deepEqual(f({ text: 'natal fitness' }), ['a'], 'todas as palavras têm de existir');
  assert.deepEqual(f({ text: 'b.pt' }), ['b'], 'pesquisa no URL');
  assert.deepEqual(f({ source: 'real' }), ['a', 'b']);
  assert.deepEqual(f({ source: 'demo' }), ['c']);
  assert.deepEqual(f({ source: 'ads' }), ['b']);
  assert.deepEqual(f({ language: 'pt' }), ['a']);
  assert.deepEqual(f({ date: '7d' }), ['a'], 'exemplos sem data não entram em filtros de data');
  assert.deepEqual(f({ date: '30d' }), ['a']);
  assert.deepEqual(f({ collection: 'saved' }), ['b']);
  assert.deepEqual(f({ collection: 'Natal' }), ['a']);
  assert.deepEqual(f({ priceRange: 'under-19' }), [], 'sem preço visível não conta como barato');
  assert.deepEqual(f({ priceRange: '30-plus' }), ['c']);
  assert.deepEqual(f({ niche: 'Fitness' }), ['a', 'c']);
  assert.equal(hasActiveFilters(DEFAULT_FILTERS), false);
  assert.equal(hasActiveFilters({ ...DEFAULT_FILTERS, text: '   ' }), false);
  assert.equal(hasActiveFilters({ ...DEFAULT_FILTERS, source: 'ads' }), true);
});

test('ordenação: recentes (reais primeiro), preço (sem preço no fim) e anúncios verificados', () => {
  const offers = [
    demo('demo', { priceNumericEur: 10 }),
    real('velha', { discoveredAt: daysAgo(10), priceNumericEur: 0 }),
    real('nova', { discoveredAt: daysAgo(1), priceNumericEur: 47 }),
    real('ads', { discoveredAt: daysAgo(5), activeAds: 3, adEvidence: evidence(daysAgo(5)), priceNumericEur: 19 }),
    real('ads2', { discoveredAt: daysAgo(6), activeAds: 12, adEvidence: evidence(daysAgo(6)), priceNumericEur: 0 }),
  ];
  const ids = (sort: Parameters<typeof sortOffers>[1]) => sortOffers(offers, sort).map((o) => o.id);
  assert.deepEqual(ids('recent'), ['nova', 'ads', 'ads2', 'velha', 'demo']);
  assert.deepEqual(ids('price-asc').slice(0, 3), ['demo', 'ads', 'nova']);
  assert.deepEqual(ids('price-desc').slice(0, 3), ['nova', 'ads', 'demo']);
  assert.deepEqual(ids('price-asc').slice(-2).sort(), ['ads2', 'velha']);
  assert.deepEqual(ids('ads').slice(0, 2), ['ads2', 'ads'], 'exemplos com activeAds inventados não sobem');
});

test('vitrine sem ofertas reais: mostra exemplos identificados, sem tendências', () => {
  const s = buildShowcase([demo('a'), demo('b', { niche: 'Fitness' })]);
  assert.equal(s.recentAreDemo, true);
  assert.deepEqual(s.recent.map((o) => o.id), ['a', 'b']);
  assert.equal(s.featured?.id, 'a');
  assert.deepEqual(s.trends, []);
  assert.deepEqual(s.analyzed, []);
  assert.deepEqual(s.withAds, []);
});

test('vitrine com ofertas reais: destaque, secções e tendências só com dados suficientes', () => {
  const offers = [
    real('r1', { niche: 'Ebooks', realAnalysis: analysis(daysAgo(1)), discoveredAt: daysAgo(1) }),
    real('r2', { niche: 'Ebooks', activeAds: 7, adEvidence: evidence(daysAgo(2)), discoveredAt: daysAgo(2), isWatched: true }),
    real('r3', { niche: 'Ebooks', activeAds: 2, adEvidence: evidence(daysAgo(3)), discoveredAt: daysAgo(3) }),
    real('r4', { niche: 'Fitness', discoveredAt: daysAgo(4) }),
    demo('d1', { niche: 'Fitness', isWatched: true }),
  ];
  const s = buildShowcase(offers);
  assert.equal(s.recentAreDemo, false);
  assert.equal(s.featured?.id, 'r2', 'oferta real guardada tem prioridade');
  assert.deepEqual(s.recent.map((o) => o.id), ['r1', 'r2', 'r3', 'r4']);
  assert.deepEqual(s.saved.map((o) => o.id), ['r2', 'd1']);
  assert.deepEqual(s.analyzed.map((o) => o.id), ['r1']);
  assert.deepEqual(s.withAds.map((o) => o.id), ['r2', 'r3']);
  assert.equal(s.byNiche[0].niche, 'Ebooks');
  assert.equal(TREND_MIN_REAL_OFFERS, 3);
  assert.deepEqual(s.trends, [{ niche: 'Ebooks', realOffers: 3, verifiedActiveAds: 9, lastSeen: daysAgo(1) }]);
});

test('indicador da conta: só diz "Guardado na conta" depois de um envio bem-sucedido', () => {
  assert.equal(describeSyncStatus(null).label, 'Só neste dispositivo');
  assert.equal(describeSyncStatus({ state: 'idle', lastSyncedAt: null }).label, 'Ligado à conta');
  assert.equal(describeSyncStatus({ state: 'idle', lastSyncedAt: new Date() }).label, 'Guardado na conta');
  assert.equal(describeSyncStatus({ state: 'error', lastSyncedAt: new Date(), message: 'x' }).label, 'Erro ao guardar');
});

test('erros de sessão perdida são reconhecidos; erros de rede não', () => {
  assert.equal(isSessionLostError('JWT expired'), true);
  assert.equal(isSessionLostError('Auth session missing'), true);
  assert.equal(isSessionLostError('Invalid Refresh Token: Refresh Token Not Found'), true);
  assert.equal(isSessionLostError('Failed to fetch'), false);
  assert.equal(isSessionLostError('new row violates row-level security policy'), false);
  assert.equal(isSessionLostError(undefined), false);
});
