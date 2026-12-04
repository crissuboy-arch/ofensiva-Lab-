import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parsePageStructure } from '../src/lib/pages/structure';
import { blueprintFromMap, buildPageFromBlueprint, checkPage, contrastRatio, duplicatePage, renderOrderedPageHtml, styleFor } from '../src/lib/pages/blueprint';
import { createWorkspace, setBriefingField } from '../src/lib/offers/workspace';

const FULL = readFileSync(new URL('./fixtures/pages/vendas-completa.html', import.meta.url), 'utf8');
const NOW = '2026-12-04T12:00:00.000Z';
const map = parsePageStructure(FULL, 'https://exemplo.test/', NOW);

function project() {
  let ws = createWorkspace({ name: 'TESTE M8' }, NOW);
  const set = (id: Parameters<typeof setBriefingField>[1], v: string) => (ws = setBriefingField(ws, id, v, NOW));
  set('niche', 'Organização doméstica');
  set('transformation', 'Casa arrumada sem stress');
  set('mechanism', 'Rotina Leve em 4 zonas');
  set('problem', 'Falta de tempo para arrumar');
  set('deliverables', 'Guia PDF\nChecklists');
  set('price', 'R$ 47,00');
  set('currency', 'BRL');
  set('guarantee', '7 dias');
  return ws;
}

test('M8 mapa → blocos: mesma ordem, com mecanismo e como funciona', () => {
  const items = blueprintFromMap(map);
  assert.deepEqual(items.map((i) => i.target), ['hero', 'problem-block', 'mechanism', 'how-it-works', 'what-you-get', 'bonuses', 'testimonials', 'offer-price', 'guarantee', 'faq', 'final-cta']);
  const minimal = blueprintFromMap(parsePageStructure('<body><h2>Benefícios</h2><ul><li>a</li><li>b</li><li>c</li></ul></body>', null, NOW));
  assert.equal(minimal[0].target, 'hero');
  assert.ok(minimal.some((i) => i.target === 'offer-price' && i.sourceKind === null));
  assert.equal(minimal.at(-1)!.target, 'final-cta');
});

test('M8 página própria: texto só do briefing, nada da origem; depoimentos escondidos', () => {
  const items = blueprintFromMap(map);
  items.find((i) => i.target === 'bonuses')!.include = false;
  const page = buildPageFromBlueprint({ title: 'TESTE M8 Rotina', items, map, workspace: project(), linkedOfferId: 'built-1', styleChoice: 'template-01-visual', nowIso: NOW });
  assert.equal(page.sourceMode, 'from-structure');
  assert.equal(page.linkedOfferId, 'built-1');
  assert.equal(page.blocks.length, 10);
  assert.ok(!page.blocks.some((b) => b.type === 'bonuses'));
  const hero = page.blocks[0];
  assert.equal(hero.heading, 'Casa arrumada sem stress');
  assert.equal(hero.needsWriting, false);
  assert.equal(page.blocks.find((b) => b.type === 'mechanism')!.heading, 'Rotina Leve em 4 zonas');
  assert.deepEqual(page.blocks.find((b) => b.type === 'what-you-get')!.items, ['Guia PDF', 'Checklists']);
  assert.equal(page.blocks.find((b) => b.type === 'testimonials')!.visible, false);
  assert.equal(page.blocks.find((b) => b.type === 'how-it-works')!.needsWriting, true);
  assert.equal(page.commercialConfig.promoPrice, 47);
  assert.equal(page.commercialConfig.currencySymbol, 'R$');
  const json = JSON.stringify(page.blocks);
  for (const s of ['Organize a sua casa', 'Cansada', 'Método 3 Blocos', 'hotmart', '12.000', 'Bônus exclusivos']) assert.ok(!json.includes(s), s);
  assert.equal(page.versions.length, 1);
});

test('M8 sem projeto: tudo marcado por escrever; estilo da origem só usa cores', () => {
  const page = buildPageFromBlueprint({ title: 'Sem projeto', items: blueprintFromMap(map), map, workspace: null, styleChoice: 'source', nowIso: NOW });
  assert.ok(page.blocks.filter((b) => b.needsWriting).length >= 8);
  assert.equal(page.style.primaryAccent, '#ff6600');
  assert.equal(styleFor('template-02-premium', map).headingFont, 'Fraunces');
});

test('M8 verificação antes de exportar', () => {
  const page = buildPageFromBlueprint({ title: 'TESTE M8', items: blueprintFromMap(map), map, workspace: project(), styleChoice: 'template-01-visual', nowIso: NOW });
  let issues = checkPage(page);
  assert.ok(issues.some((i) => /botão sem link/.test(i.text)));
  assert.ok(issues.some((i) => /por escrever/.test(i.text)));
  assert.ok(!issues.some((i) => /H1/.test(i.text)));
  const fixed = {
    ...page,
    commercialConfig: { ...page.commercialConfig, checkoutUrl: 'https://pay.exemplo.test/1' },
    blocks: page.blocks.map((b) => ({ ...b, needsWriting: false, items: b.items?.filter((x) => !/Por escrever/.test(x)), body: b.body && /Por escrever/.test(b.body) ? 'ok' : b.body, heading: b.heading && /Por escrever/.test(b.heading) ? 'ok' : b.heading, subheading: b.subheading && /Por escrever/.test(b.subheading) ? 'ok' : b.subheading, customNote: undefined })),
  };
  issues = checkPage(fixed);
  assert.deepEqual(issues.filter((i) => i.level === 'error'), []);
  // dois heros, imagem sem alt, depoimentos visíveis sem reais, contraste fraco
  const broken = {
    ...fixed,
    seoTitle: '',
    style: { ...fixed.style, textColor: '#cccccc', canvasSurface: '#ffffff' },
    blocks: [...fixed.blocks, { ...fixed.blocks[0], id: 'x' }, { id: 'img', type: 'custom-block' as const, label: 'Img', visible: true, imageUrl: 'a.png' }, { ...fixed.blocks.find((b) => b.type === 'testimonials')!, visible: true }],
  };
  const texts = checkPage(broken).map((i) => i.text).join('\n');
  assert.match(texts, /Falta o título SEO/);
  assert.match(texts, /exatamente um H1/);
  assert.match(texts, /sem texto alternativo/);
  assert.match(texts, /depoimentos visível sem depoimentos reais/);
  assert.match(texts, /Contraste do texto/);
  assert.ok(contrastRatio('#000000', '#ffffff') === 21);
});

test('M8 exportação pela ordem, com link do bloco; duplicar', () => {
  const page = buildPageFromBlueprint({ title: 'TESTE <M8>', items: blueprintFromMap(map), map, workspace: project(), styleChoice: 'template-01-visual', nowIso: NOW });
  page.blocks = page.blocks.map((b) => (b.type === 'final-cta' ? { ...b, ctaUrl: 'https://pay.exemplo.test/final' } : b));
  const html = renderOrderedPageHtml(page, 'pt-BR');
  assert.match(html, /<html lang="pt-BR">/);
  assert.equal((html.match(/<h1>/g) ?? []).length, 1);
  assert.ok(html.indexOf('Rotina Leve em 4 zonas') < html.indexOf('Como funciona'));
  assert.match(html, /href="https:\/\/pay\.exemplo\.test\/final"/);
  assert.match(html, /TESTE &lt;M8&gt;/);
  assert.doesNotMatch(html, /O que dizem os clientes/); // depoimentos escondidos
  const dup = duplicatePage(page, '2026-12-05T10:00:00.000Z');
  assert.notEqual(dup.id, page.id);
  assert.equal(dup.pageTitle, 'TESTE <M8> (Cópia)');
  assert.equal(dup.versions.length, 1);
  assert.equal(dup.status, 'Rascunho');
  assert.equal(dup.blocks.length, page.blocks.length);
});
