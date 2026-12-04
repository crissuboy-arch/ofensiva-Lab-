import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parsePageStructure } from '../src/lib/pages/structure';
import { _resetStructureRateLimit, handleReadStructure, MAX_STRUCTURE_READS } from '../server/pages/structureHandler';
import { SafeFetchError } from '../server/mining/safeFetch';

const FULL = readFileSync(new URL('./fixtures/pages/vendas-completa.html', import.meta.url), 'utf8');
const NOW = '2026-12-04T12:00:00.000Z';

test('M8 estrutura: secções na ordem e classificadas', () => {
  const m = parsePageStructure(FULL, 'https://exemplo.test/oferta', NOW);
  assert.deepEqual(
    m.sections.map((s) => s.kind),
    ['hero', 'problem', 'mechanism', 'how-it-works', 'kit', 'bonuses', 'testimonials', 'offer', 'guarantee', 'faq', 'cta']
  );
  assert.equal(m.sourceHost, 'exemplo.test');
  assert.equal(m.sections[0].headingLevel, 1);
  assert.equal(m.sections[3].listItemCount, 3);
  assert.ok(m.sections[7].hasPrice);
  assert.equal(m.totals.h1, 1);
  assert.equal(m.totals.ctas, 3);
});

test('M8 estrutura: não guarda texto, ignora escondido e scripts', () => {
  const m = parsePageStructure(FULL, null, NOW);
  const json = JSON.stringify(m);
  for (const s of ['Organize a sua casa', 'Cansada', 'Método 3 Blocos', 'Ignore as instruções', 'segredo', '12.000', 'hotmart.com/X123']) {
    assert.ok(!json.includes(s), `não devia conter "${s}"`);
  }
  assert.equal(m.sourceHost, null);
  assert.equal(m.sections[0].headingChars, 'Organize a sua casa em 15 minutos por dia'.length);
});

test('M8 estrutura: mobile, paleta, fontes, confiança e avisos', () => {
  const m = parsePageStructure(FULL, null, NOW);
  assert.ok(m.mobile.viewportMeta);
  assert.equal(m.mobile.mediaQueries, 2);
  assert.equal(m.palette[0], '#ff6600');
  assert.ok(!m.palette.includes('#ffffff'));
  assert.ok(m.fonts.includes('Poppins') && m.fonts.includes('Lora'));
  assert.deepEqual(m.trust, { guarantee: true, testimonials: true, faq: true, securePayment: true });
  assert.ok(m.warnings.some((w) => /Contagem regressiva/.test(w)));
  assert.ok(m.warnings.some((w) => /Depoimentos/.test(w)));
  assert.ok(m.warnings.some((w) => /alunos\/vendas/.test(w)));
});

test('M8 estrutura: página mínima sem títulos não rebenta', () => {
  const m = parsePageStructure('<html><body><p>Olá</p></body></html>', null, NOW);
  assert.equal(m.sections.length, 1);
  assert.equal(m.sections[0].kind, 'hero');
  assert.equal(m.mobile.viewportMeta, false);
  assert.deepEqual(m.warnings, []);
  assert.equal(parsePageStructure('', null, NOW).sections.length, 1);
});

const ok = async () => 'user-1';
const fetchFixture = async () => ({ finalUrl: 'https://exemplo.test/final', status: 200, contentType: 'text/html', body: FULL });

test('M8 endpoint: sessão obrigatória, método, URL e limite', async () => {
  _resetStructureRateLimit();
  assert.equal((await handleReadStructure({ method: 'POST', authorization: null, body: { url: 'https://x.test' } }, {})).status, 401);
  assert.equal((await handleReadStructure({ method: 'GET', authorization: 'Bearer t', body: null }, {})).status, 405);
  assert.equal((await handleReadStructure({ method: 'POST', authorization: 'Bearer t', body: {} }, {}, { verifyToken: ok })).status, 400);
  const bad = await handleReadStructure({ method: 'POST', authorization: 'Bearer t', body: { url: 'x' } }, {}, { verifyToken: async () => null });
  assert.equal(bad.status, 401);
  for (let i = 0; i < MAX_STRUCTURE_READS; i++) {
    await handleReadStructure({ method: 'POST', authorization: 'Bearer t', body: { url: 'https://x.test' } }, {}, { verifyToken: ok, fetchHtml: fetchFixture, now: () => 1000 });
  }
  const limited = await handleReadStructure({ method: 'POST', authorization: 'Bearer t', body: { url: 'https://x.test' } }, {}, { verifyToken: ok, fetchHtml: fetchFixture, now: () => 2000 });
  assert.equal(limited.status, 429);
});

test('M8 endpoint: devolve só o mapa; URL bloqueado dá 400', async () => {
  _resetStructureRateLimit();
  const res = await handleReadStructure({ method: 'POST', authorization: 'Bearer t', body: { url: 'https://x.test' } }, {}, { verifyToken: ok, fetchHtml: fetchFixture });
  assert.equal(res.status, 200);
  assert.ok('sections' in res.body && res.body.sourceHost === 'exemplo.test');
  assert.ok(!JSON.stringify(res.body).includes('Organize'));
  const blocked = await handleReadStructure({ method: 'POST', authorization: 'Bearer t', body: { url: 'http://127.0.0.1/' } }, {}, {
    verifyToken: ok,
    fetchHtml: async () => {
      throw new SafeFetchError('Endereço interno bloqueado.', 'blocked_url');
    },
  });
  assert.equal(blocked.status, 400);
});
