import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createWorkspace, setBriefingField } from '../src/lib/offers/workspace';
import {
  FORMAT_SIZE,
  MAX_BATCH,
  POR_ESCREVER,
  TEMPLATES,
  addLibraryItem,
  anglesFromBrief,
  briefForAsset,
  briefFromOffer,
  buildVariants,
  changeFormat,
  checkCreative,
  compositionFrom,
  contrast,
  duplicateCreative,
  regenerateCreative,
  restoreCreativeVersion,
  saveCreativeVersion,
  updateComposition,
} from '../src/lib/creatives/factory';
import { approxMeasure, fitText, layoutCreative, slideCount, wrapText } from '../src/lib/creatives/layout';
import { buildZip, crc32, uniqueNames } from '../src/lib/creatives/zip';

const NOW = '2026-12-04T12:00:00.000Z';

function offer() {
  let ws = createWorkspace({ name: 'TESTE M9 Rotina' }, NOW);
  const set = (id: Parameters<typeof setBriefingField>[1], v: string | string[]) => (ws = setBriefingField(ws, id, v, NOW));
  set('mainProduct', 'Rotina Leve');
  set('avatar', 'Mães que trabalham fora');
  set('problem', 'Falta de tempo para arrumar a casa');
  set('transformation', 'Casa arrumada sem stress');
  set('mechanism', 'Método das 4 zonas');
  set('pains', ['Casa sempre desarrumada', 'Cansaço ao fim do dia']);
  set('deliverables', ['Guia PDF', 'Checklists semanais', 'Planner de limpeza']);
  set('orderBumps', ['Etiquetas para organizar']);
  set('price', 'R$ 47,00');
  set('guarantee', '7 dias');
  return { id: 'teste-m9', name: 'TESTE M9', priceDisplay: 'R$ 47,00', workspace: ws, creativeLibrary: [] as ReturnType<typeof addLibraryItem> };
}

test('M9 briefing → ângulos: só com o que está no briefing, sem números inventados', () => {
  const brief = briefFromOffer(offer(), 'conversao', '#FF5A4E');
  assert.equal(brief.productName, 'Rotina Leve');
  const angles = anglesFromBrief(brief);
  assert.deepEqual(angles.map((a) => a.kind), ['dor', 'desejo', 'mecanismo', 'kit', 'comparacao', 'avatar', 'garantia', 'oferta']);
  const briefText = JSON.stringify(brief);
  for (const a of angles) {
    const text = [a.hook, a.headline, a.subheadline, a.primaryText, a.cta, ...a.bullets].join(' ');
    for (const n of text.match(/\d+(?:[.,]\d+)?/g) ?? []) assert.ok(briefText.includes(n), `número ${n} não está no briefing`);
    assert.doesNotMatch(text, /depoimento|testemunh|alunos|últimas vagas|só hoje/i);
  }
  const cmp = angles.find((a) => a.kind === 'comparacao')!;
  assert.equal(cmp.before, 'Falta de tempo para arrumar a casa');
  assert.equal(cmp.after, 'Casa arrumada sem stress');

  // Briefing vazio: um só ângulo, tudo "Por escrever"
  const empty = briefFromOffer({ id: 'x', name: 'X', priceDisplay: '', workspace: createWorkspace({ name: '' }, NOW) }, 'trafego');
  const only = anglesFromBrief(empty);
  assert.equal(only.length, 1);
  assert.equal(only[0].hook, POR_ESCREVER);
  assert.equal(only[0].cta, 'Saber mais');
});

test('M9 variantes: modelos × formatos suportados, limite do lote, nada de métricas', () => {
  const brief = briefFromOffer(offer(), 'conversao');
  const angles = anglesFromBrief(brief);
  const list = buildVariants({ brief, angles, templates: ['ebook-mockup', 'story', 'carousel'], formats: ['1:1', '9:16', '16:9'], perTemplate: 2, nowIso: NOW });
  // eBook: 3 formatos × 2; story: só 9:16 × 2; carrossel: só 1:1 × 2
  assert.equal(list.length, 6 + 2 + 2);
  assert.ok(list.filter((a) => a.composition!.template === 'story').every((a) => a.format === '9:16'));
  assert.ok(list.filter((a) => a.composition!.template === 'carousel').every((a) => a.format === '1:1' && a.creativeType === 'carrossel'));
  assert.ok(list.every((a) => a.ctrEstimate === 'Por testar' && a.copySource === 'rules' && a.linkedOfferId === 'teste-m9'));
  assert.equal(new Set(list.map((a) => a.batchId)).size, 1);
  assert.equal(new Set(list.map((a) => a.id)).size, list.length);
  // variantes do mesmo modelo usam ângulos diferentes
  const ebooks = list.filter((a) => a.composition!.template === 'ebook-mockup' && a.format === '1:1');
  assert.notEqual(ebooks[0].angle, ebooks[1].angle);
  // carrossel: capa, pontos, CTA
  const car = list.find((a) => a.composition!.template === 'carousel')!;
  assert.ok(slideCount(car.composition!) >= 3);
  // order bump vem dos order bumps do briefing
  const bump = buildVariants({ brief, angles, templates: ['order-bump'], formats: ['1:1'], perTemplate: 1, nowIso: NOW })[0];
  assert.equal(bump.composition!.headline, 'Etiquetas para organizar');
  assert.equal(bump.composition!.cta, 'Adicionar ao pedido');
  // limite
  const all = buildVariants({ brief, angles, templates: TEMPLATES.map((t) => t.id), formats: ['1:1', '4:5', '9:16', '16:9'], perTemplate: 4, nowIso: NOW });
  assert.equal(all.length, MAX_BATCH);
});

test('M9 regenerar só um, editar, versões, repor e duplicar', () => {
  const o = offer();
  o.creativeLibrary = addLibraryItem([], { kind: 'image', label: 'capa.jpg', url: 'data:image/jpeg;base64,AAAA' }, NOW);
  const brief = briefFromOffer(o, 'conversao', '#FF5A4E');
  const angles = anglesFromBrief(brief);
  const [a] = buildVariants({ brief, angles, templates: ['device-mockup'], formats: ['4:5'], perTemplate: 1, nowIso: NOW });
  assert.equal(a.composition!.imageId, o.creativeLibrary[0].id);

  const later = '2026-12-04T13:00:00.000Z';
  const r = regenerateCreative(a, brief, angles, later);
  assert.equal(r.id, a.id);
  assert.equal(r.composition!.template, 'device-mockup');
  assert.equal(r.composition!.format, '4:5');
  assert.equal(r.composition!.imageId, a.composition!.imageId);
  assert.notEqual(r.angle, a.angle);
  assert.notEqual(r.composition!.paletteId, a.composition!.paletteId);
  assert.equal(r.versions!.at(-1)!.label, 'Antes de regenerar');
  assert.deepEqual(briefForAsset(r, [o])?.offerId, 'teste-m9');

  const e = updateComposition(r, { headline: 'Novo título meu' }, later);
  assert.equal(e.copySource, 'user');
  const saved = saveCreativeVersion(e, 'Versão boa', later);
  const e2 = updateComposition(saved, { headline: 'Outro' }, later);
  const restored = restoreCreativeVersion(e2, saved.versions!.at(-1)!.id, later)!;
  assert.equal(restored.composition!.headline, 'Novo título meu');
  assert.equal(restored.versions!.at(-1)!.label, 'Antes de repor');

  const f = changeFormat(restored, '16:9', later);
  assert.equal(f.format, '16:9');
  assert.equal(changeFormat(restored, '9:16', later).format, '9:16');
  const d = duplicateCreative(f, later);
  assert.notEqual(d.id, f.id);
  assert.match(d.title, /\(Cópia\)$/);
  assert.equal(d.versions!.length, 1);
});

test('M9 verificação antes de exportar', () => {
  const brief = briefFromOffer(offer(), 'conversao');
  const [a] = buildVariants({ brief, angles: anglesFromBrief(brief), templates: ['typographic'], formats: ['1:1'], perTemplate: 1, nowIso: NOW });
  assert.deepEqual(checkCreative(a).filter((i) => i.level === 'error'), []);
  const bad = updateComposition(a, { headline: POR_ESCREVER, subheadline: 'Mais de 12.000 alunos e 98% de satisfação', palette: { ...a.composition!.palette, text: '#cccccc', background: '#ffffff' } }, NOW);
  const t = checkCreative(bad).map((i) => i.text).join('\n');
  assert.match(t, /Por escrever/);
  assert.match(t, /prova social/);
  assert.match(t, /Contraste do texto/);
  const lib = addLibraryItem([], { kind: 'image', label: 'web', url: 'https://exemplo.test/a.png' }, NOW);
  const ext = updateComposition(a, { template: 'ebook-mockup', imageId: lib[0].id }, NOW);
  assert.match(checkCreative(ext, lib).map((i) => i.text).join('\n'), /outro site/);
  assert.equal(contrast('#000000', '#ffffff'), 21);
});

test('M9 layout: todos os modelos e formatos ficam dentro da imagem', () => {
  const brief = briefFromOffer(offer(), 'conversao');
  const angles = anglesFromBrief(brief);
  for (const t of TEMPLATES) {
    for (const f of t.formats) {
      for (let style = 0; style < 4; style++) {
        const c = compositionFrom(angles[style % angles.length], { ...brief, logoId: 'logo' }, t.id, f, style);
        const { w, h } = FORMAT_SIZE[f];
        for (let s = 0; s < slideCount(c); s++) {
          const r = layoutCreative(c, approxMeasure, s);
          assert.equal(r.width, w);
          assert.equal(r.height, h);
          assert.ok(r.ops.length > 3);
          for (const op of r.ops) {
            if (op.kind === 'text') {
              const bottom = op.y + op.lines.length * op.font.size * op.lineHeight;
              assert.ok(op.y >= 0 && bottom <= h + 2, `${t.id} ${f} texto fora (y=${op.y}, fim=${bottom})`);
              for (const l of op.lines) {
                const lw = approxMeasure(l, op.font);
                const x0 = op.align === 'left' ? op.x : op.align === 'right' ? op.x - lw : op.x - lw / 2;
                assert.ok(x0 >= -2 && x0 + lw <= w + 2, `${t.id} ${f} linha fora: "${l}"`);
              }
            }
            if (op.kind === 'rect' || op.kind === 'image') assert.ok(op.x >= -1 && op.y >= -1 && op.x + op.w <= w + w * 0.05 && op.y + op.h <= h + h * 0.05, `${t.id} ${f} caixa fora`);
          }
        }
      }
    }
  }
});

test('M9 texto: partir em linhas e reduzir até caber', () => {
  const font = { size: 40, weight: 700, family: 'sans' as const };
  const lines = wrapText('Casa arrumada sem stress em poucos minutos', 400, font, approxMeasure);
  assert.ok(lines.length > 1);
  assert.ok(lines.every((l) => approxMeasure(l, font) <= 400));
  const fit = fitText('Um título bastante comprido que tem de caber numa caixa pequena', { w: 300, h: 120 }, { max: 80, min: 20, weight: 700, family: 'sans', lineHeight: 1.1 }, approxMeasure);
  assert.ok(fit.font.size < 80);
  assert.ok(fit.height <= 120);
  assert.equal(fit.overflow, false);
});

test('M9 ZIP: CRC, estrutura e nomes únicos', () => {
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
  const zip = buildZip([
    { name: 'a.png', data: new Uint8Array([1, 2, 3]) },
    { name: 'a.png', data: new Uint8Array([4]) },
  ]);
  const dv = new DataView(zip.buffer);
  assert.equal(dv.getUint32(0, true), 0x04034b50);
  assert.equal(dv.getUint32(zip.length - 22, true), 0x06054b50);
  assert.equal(dv.getUint16(zip.length - 22 + 10, true), 2);
  assert.ok(new TextDecoder().decode(zip).includes('a-2.png'));
  assert.deepEqual(uniqueNames(['x.png', 'x.png', 'y', 'y']), ['x.png', 'x-2.png', 'y', 'y-2']);
});
