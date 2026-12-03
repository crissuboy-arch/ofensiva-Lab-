import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLocalSnapshot, RADAR_STORAGE_KEYS as K } from '../src/lib/persistence/localSnapshot';
import { describeDataUrl, findDataUrls, planMigration, setAtPath } from '../src/lib/persistence/migrationPlan';

function storageOf(entries: Record<string, unknown>) {
  const map = new Map(Object.entries(entries).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)]));
  return { getItem: (k: string) => map.get(k) ?? null, setItem: () => {} };
}

const PNG = 'data:image/png;base64,iVBORw0KGgo='; // 8 bytes

test('cria uma linha por registo e guarda o registo completo em data', async () => {
  const product = { id: 'p1', name: 'Produto', coverImage: { imageUrl: PNG }, extra: { nested: [1, 2] } };
  const snap = await createLocalSnapshot(
    storageOf({
      [K.productsHub]: [product],
      [K.salesPages]: [{ id: 's1', productId: 'p1', slug: 'pag', status: 'Rascunho' }],
      [K.creatives]: [{ id: 'c1', productId: 'p1', salesPageId: 's1', projectId: 'proj-1', status: 'Pronto' }],
      [K.builtOffers]: [{ id: 'o1', name: 'Oferta', status: 'Rascunho' }],
      [K.offerBuilderDraft]: { step: 'input', creatives: [{ previewUrl: PNG }] },
    })
  );
  const plan = planMigration(snap);

  assert.deepEqual(plan.rows.products[0].data, product);
  assert.equal(plan.rows.sales_pages[0].columns.product_id, 'p1');
  assert.equal(plan.rows.creatives[0].columns.sales_page_id, 's1');
  assert.equal(plan.rows.built_offers[0].columns.name, 'Oferta');
  assert.equal(plan.rows.workspace_state[0].id, 'offer_builder_draft');
  assert.equal(plan.totals.rows, 5);
  assert.deepEqual(plan.warnings, []);

  assert.equal(plan.media.length, 2);
  assert.deepEqual(plan.media[0], {
    table: 'products', rowId: 'p1', path: ['coverImage', 'imageUrl'], mimeType: 'image/png', approxBytes: 8,
  });
  assert.deepEqual(plan.media[1].path, ['creatives', 0, 'previewUrl']);
});

test('referências órfãs ficam a null na coluna mas preservadas em data', async () => {
  const snap = await createLocalSnapshot(storageOf({ [K.salesPages]: [{ id: 's1', productId: 'nao-existe' }] }));
  const plan = planMigration(snap);
  assert.equal(plan.rows.sales_pages[0].columns.product_id, null);
  assert.equal((plan.rows.sales_pages[0].data as { productId: string }).productId, 'nao-existe');
  assert.equal(plan.warnings.length, 1);
});

test('ids em falta ou duplicados não fazem perder registos', async () => {
  const snap = await createLocalSnapshot(storageOf({ [K.creatives]: [{ id: 'x' }, { id: 'x' }, { title: 'sem id' }] }));
  const plan = planMigration(snap);
  assert.deepEqual(plan.rows.creatives.map((r) => r.id), ['x', 'x-dup-1', 'legacy-radar_creatives_v1-2']);
  assert.equal(plan.warnings.length, 2);
});

test('JSON corrompido é reportado e não interrompe as outras chaves', async () => {
  const snap = await createLocalSnapshot(
    storageOf({ [K.salesPages]: '{quebrado', [K.deliverables]: [{ id: 'd1', productId: null }] })
  );
  const plan = planMigration(snap);
  assert.equal(plan.parseErrors.length, 1);
  assert.equal(plan.parseErrors[0].key, K.salesPages);
  assert.equal(plan.rows.deliverables.length, 1);
});

test('snapshot vazio gera plano vazio', async () => {
  const plan = planMigration(await createLocalSnapshot(storageOf({})));
  assert.equal(plan.totals.rows, 0);
  assert.equal(plan.totals.media, 0);
});

test('utilitários de data URL e substituição por caminho', () => {
  assert.deepEqual(describeDataUrl(PNG), { mimeType: 'image/png', approxBytes: 8 });
  assert.equal(describeDataUrl('https://exemplo.pt/a.png'), null);
  const obj = { a: [{ img: PNG }, { img: 'https://x' }] };
  assert.deepEqual(findDataUrls(obj).map((f) => f.path), [['a', 0, 'img']]);
  const replaced = setAtPath(obj, ['a', 0, 'img'], 'storage://radar-media/u/p.png');
  assert.equal(replaced.a[0].img, 'storage://radar-media/u/p.png');
  assert.equal(obj.a[0].img, PNG, 'o original não é alterado');
});
