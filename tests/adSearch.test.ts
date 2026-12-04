import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { buildAdLibraryUrl, maxChargeUsd, normalizeAd, searchAdLibrary, ApifyError } from '../server/mining/adSearch';
import {
  MAX_USD_PER_DAY,
  SEARCHES_PER_HOUR,
  _resetAdSearchLimits,
  handleSearchAds,
} from '../server/mining/searchAdsHandler';
import { daysSince, landingKey, offersFromAds } from '../src/lib/mining/offersFromAds';
import type { AdRecord, SearchAdsResponse } from '../src/lib/mining/analysisTypes';

/** 6 anúncios reais (Meta Ad Library via Apify, pesquisa "ebook", PT), reduzidos aos campos usados. */
const SAMPLE = JSON.parse(readFileSync(new URL('./fixtures/apify-ads-sample.json', import.meta.url), 'utf8')) as Record<string, unknown>[];
const ENV = { APIFY_API_TOKEN: 'apify-test', SUPABASE_URL: 'https://x.supabase.co', SUPABASE_ANON_KEY: 'k' };
const okUser = async () => 'user-1';

test('URL da Ad Library: anúncios ativos, país e palavra-chave codificados', () => {
  const url = new URL(buildAdLibraryUrl('emagrecer rápido', 'BR'));
  assert.equal(url.origin + url.pathname, 'https://www.facebook.com/ads/library/');
  assert.equal(url.searchParams.get('active_status'), 'active');
  assert.equal(url.searchParams.get('country'), 'BR');
  assert.equal(url.searchParams.get('q'), 'emagrecer rápido');
});

test('limite de gasto: 20 anúncios ≈ 0,11 USD (0,005 por anúncio + margem)', () => {
  assert.equal(maxChargeUsd(20), 0.11);
  assert.equal(maxChargeUsd(10), 0.06);
});

test('normalizeAd: só campos observados, com datas e variações reais', () => {
  const ad = normalizeAd(SAMPLE[0])!;
  assert.equal(ad.adArchiveId, '1710256273017515');
  assert.equal(ad.pageId, '366533319867140');
  assert.equal(ad.isActive, true);
  assert.equal(ad.startDate, '2025-09-19T07:00:00.000Z');
  assert.equal(ad.variations, 7);
  assert.equal(ad.displayFormat, 'VIDEO');
  assert.ok(ad.imageUrl?.startsWith('http'), 'vídeo usa a imagem de pré-visualização');
  assert.ok(ad.body.length > 0 && ad.body.length <= 600);
  // Campos que o Apify não dá de forma fiável (gasto, alcance) não entram no registo.
  assert.equal('spend' in ad, false);
  assert.equal('reachEstimate' in ad, false);
});

test('normalizeAd: sem collationCount conta 1 variação; sem id é ignorado; URLs não http são rejeitados', () => {
  assert.equal(normalizeAd(SAMPLE[3])!.variations, 1);
  assert.equal(normalizeAd({ pageName: 'x' }), null);
  const bad = normalizeAd({ adArchiveID: '1', snapshot: { linkUrl: 'javascript:alert(1)' } })!;
  assert.equal(bad.linkUrl, null);
  assert.equal(bad.isActive, false, 'sem isActive=true não se assume ativo');
});

test('searchAdLibrary: envia limites de custo e remove duplicados', async () => {
  let calledUrl = '';
  let sentBody: Record<string, unknown> = {};
  const fetchImpl = (async (url: string, init: RequestInit) => {
    calledUrl = url;
    sentBody = JSON.parse(String(init.body));
    return new Response(JSON.stringify([...SAMPLE, SAMPLE[0]]), { status: 200 });
  }) as unknown as typeof fetch;
  const res = await searchAdLibrary('tok', 'ebook', 'PT', { fetchImpl });
  const qs = new URL(calledUrl).searchParams;
  assert.equal(qs.get('maxItems'), '20');
  assert.equal(qs.get('maxTotalChargeUsd'), '0.11');
  assert.equal(sentBody.resultsLimit, 20);
  assert.equal(sentBody.isDetailsPerAd, false);
  assert.equal(res.ads.length, 6, 'anúncio repetido conta uma vez');
});

test('searchAdLibrary: sem créditos dá erro claro', async () => {
  const fetchImpl = (async () => new Response('{}', { status: 402 })) as unknown as typeof fetch;
  await assert.rejects(searchAdLibrary('tok', 'ebook', 'PT', { fetchImpl }), (e) => e instanceof ApifyError && /créditos/.test(e.message));
});

const fakeSearch = (ads: AdRecord[] = SAMPLE.map((i) => normalizeAd(i)!)) =>
  (async () => ({ libraryUrl: buildAdLibraryUrl('ebook', 'PT'), ads })) as never;

test('handler: exige sessão e token do Apify no servidor', async () => {
  _resetAdSearchLimits();
  const noAuth = await handleSearchAds({ method: 'POST', body: { query: 'ebook' } }, ENV, { search: fakeSearch() });
  assert.equal(noAuth.status, 401);
  const badSession = await handleSearchAds(
    { method: 'POST', authorization: 'Bearer t', body: { query: 'ebook' } },
    ENV,
    { verifyToken: async () => null, search: fakeSearch() }
  );
  assert.equal(badSession.status, 401);
  const noToken = await handleSearchAds(
    { method: 'POST', authorization: 'Bearer t', body: { query: 'ebook' } },
    { ...ENV, APIFY_API_TOKEN: '' },
    { verifyToken: okUser, search: fakeSearch() }
  );
  assert.equal(noToken.status, 503);
});

test('handler: valida palavra-chave e país', async () => {
  _resetAdSearchLimits();
  const deps = { verifyToken: okUser, search: fakeSearch() };
  const call = (body: unknown) => handleSearchAds({ method: 'POST', authorization: 'Bearer t', body }, ENV, deps);
  assert.equal((await call({ query: 'a' })).status, 400);
  assert.equal((await call({ query: 'x'.repeat(81) })).status, 400);
  assert.equal((await call({ query: 'ebook', country: 'FR' })).status, 400);
  const ok = await call({ query: '  ebook   grátis ', country: 'pt' });
  assert.equal(ok.status, 200);
  const body = ok.body as SearchAdsResponse;
  assert.equal(body.query, 'ebook grátis');
  assert.equal(body.country, 'PT');
  assert.equal(body.estimatedCostUsd, 0.03, '6 anúncios × 0,005 USD');
});

test(`handler: no máximo ${SEARCHES_PER_HOUR} pesquisas por hora por conta`, async () => {
  _resetAdSearchLimits();
  let t = 1_000_000;
  const deps = { verifyToken: okUser, search: fakeSearch([]), now: () => t };
  const call = () => handleSearchAds({ method: 'POST', authorization: 'Bearer t', body: { query: 'ebook' } }, ENV, deps);
  for (let i = 0; i < SEARCHES_PER_HOUR; i++) assert.equal((await call()).status, 200);
  assert.equal((await call()).status, 429);
  // Outra conta não é afetada.
  const other = await handleSearchAds(
    { method: 'POST', authorization: 'Bearer t', body: { query: 'ebook' } },
    ENV,
    { ...deps, verifyToken: async () => 'user-2' }
  );
  assert.equal(other.status, 200);
  t += 60 * 60 * 1000 + 1;
  assert.equal((await call()).status, 200, 'passada uma hora volta a permitir');
});

test(`handler: no máximo ${MAX_USD_PER_DAY} USD por dia por conta`, async () => {
  _resetAdSearchLimits();
  let t = 5_000_000;
  const full = Array.from({ length: 20 }, (_, i) => ({ ...normalizeAd(SAMPLE[0])!, adArchiveId: String(i) }));
  const deps = { verifyToken: okUser, search: fakeSearch(full), now: () => t };
  const call = () => handleSearchAds({ method: 'POST', authorization: 'Bearer t', body: { query: 'ebook' } }, ENV, deps);
  // 20 pesquisas de 0,10 USD = 2 USD, espaçadas para não bater no limite por hora.
  for (let i = 0; i < 20; i++) {
    assert.equal((await call()).status, 200, `pesquisa ${i + 1}`);
    t += 7 * 60 * 1000;
  }
  const blocked = await call();
  assert.equal(blocked.status, 429);
  assert.match((blocked.body as { error: string }).error, /diário/);
});

test('handler: erro do Apify vira 502 sem rebentar', async () => {
  _resetAdSearchLimits();
  const res = await handleSearchAds(
    { method: 'POST', authorization: 'Bearer t', body: { query: 'ebook' } },
    ENV,
    { verifyToken: okUser, search: (async () => { throw new ApifyError('A conta Apify não tem créditos suficientes.'); }) as never }
  );
  assert.equal(res.status, 502);
  assert.equal((res.body as { code: string }).code, 'upstream_failed');
});

test('landingKey e daysSince', () => {
  assert.equal(landingKey('https://www.Loja.pt/produto/?utm_source=fb&fbclid=1'), 'loja.pt/produto');
  assert.equal(landingKey(null), '');
  assert.equal(daysSince('2026-11-24T00:00:00.000Z', '2026-12-04T12:00:00.000Z'), 10);
  assert.equal(daysSince(null, '2026-12-04T00:00:00.000Z'), 0);
});

test('offersFromAds: agrupa por anunciante + página de destino, com números observados', () => {
  const res: SearchAdsResponse = {
    query: 'ebook',
    country: 'PT',
    libraryUrl: buildAdLibraryUrl('ebook', 'PT'),
    ads: SAMPLE.map((i) => normalizeAd(i)!),
    estimatedCostUsd: 0.03,
    searchedAt: '2026-12-04T10:00:00.000Z',
  };
  const offers = offersFromAds(res, { idPrefix: 'x', fallbackImageUrl: 'https://img/fallback.png' });
  assert.equal(offers.length, 5, 'dois anúncios do mesmo anunciante e destino juntam-se');

  const jar = offers.find((o) => o.adEvidence!.ads.length === 2)!;
  assert.deepEqual(jar.adEvidence!.ads.map((a) => a.adArchiveId).sort(), ['1663758834474963', '887039063342520']);
  assert.equal(jar.activeAds, 2);
  assert.equal(jar.daysRunning, daysSince('2024-08-31T07:00:00.000Z', res.searchedAt), 'conta desde o anúncio mais antigo');

  // Ordenação: mais anúncios ativos primeiro (7 variações no primeiro).
  assert.equal(offers[0].activeAds, 7);

  for (const o of offers) {
    assert.equal(o.isFictionalDemo, false);
    assert.equal(o.isHot, false, 'nada é marcado "em destaque" por estimativa');
    assert.equal(o.priceNumericEur, 0);
    assert.equal(o.priceDisplay, 'Preço não visível no anúncio');
    assert.match(o.promise, /Não analisado/);
    assert.equal(o.countryName, 'Portugal');
    assert.equal(o.niche, 'Pesquisa: ebook');
  }
});

test('offersFromAds: anúncios inativos não contam como ativos', () => {
  const ad = { ...normalizeAd(SAMPLE[2])!, isActive: false, variations: 3 };
  const res: SearchAdsResponse = {
    query: 'q', country: 'ALL', libraryUrl: 'https://www.facebook.com/ads/library/', ads: [ad], estimatedCostUsd: 0.005, searchedAt: '2026-12-04T00:00:00.000Z',
  };
  const [o] = offersFromAds(res, { idPrefix: 'y', fallbackImageUrl: 'f' });
  assert.equal(o.activeAds, 0);
  assert.equal(o.countryCode, '—');
});
