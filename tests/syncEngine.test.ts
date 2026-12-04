import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RADAR_STORAGE_KEYS as K } from '../src/lib/persistence/localSnapshot';
import type { PlannedRow } from '../src/lib/persistence/migrationPlan';
import { decideSessionAction, clearOtherAccountLocalData, SyncScheduler, SyncStatus } from '../src/lib/cloud/sessionFlow';
import {
  CLOUD_OWNER_KEY,
  SYNC_MANIFEST_KEY,
  contentHash,
  dataUrlToBytes,
  diffTable,
  readManifest,
  writeManifest,
} from '../src/lib/cloud/syncEngine';

function mem(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
}

const row = (id: string, data: unknown = { id }): PlannedRow => ({ id, columns: {}, data });

test('diffTable: primeira vez envia tudo e não apaga nada', () => {
  const d = diffTable([row('a'), row('b')], undefined);
  assert.deepEqual(d.upserts.map((u) => u.row.id), ['a', 'b']);
  assert.deepEqual(d.deletes, []);
});

test('diffTable: só reenvia o que mudou e apaga só o que este dispositivo conhecia', () => {
  const first = diffTable([row('a'), row('b'), row('c')], undefined);
  const second = diffTable([row('a'), row('b', { id: 'b', name: 'novo' })], first.nextHashes);
  assert.deepEqual(second.upserts.map((u) => u.row.id), ['b']);
  assert.deepEqual(second.deletes, ['c']);
});

test('diffTable: mudar a ordem reenvia os itens que mudaram de posição', () => {
  const first = diffTable([row('a'), row('b')], undefined);
  const swapped = diffTable([row('b'), row('a')], first.nextHashes);
  assert.equal(swapped.upserts.length, 2);
  assert.deepEqual(swapped.upserts.map((u) => [u.row.id, u.position]), [['b', 0], ['a', 1]]);
});

test('contentHash é estável e sensível ao conteúdo', () => {
  assert.equal(contentHash({ a: 1 }), contentHash({ a: 1 }));
  assert.notEqual(contentHash({ a: 1 }), contentHash({ a: 2 }));
});

test('dataUrlToBytes descodifica base64 e texto', () => {
  const png = dataUrlToBytes('data:image/png;base64,iVBORw0KGgo=');
  assert.equal(png?.mimeType, 'image/png');
  assert.equal(png?.bytes.length, 8);
  const txt = dataUrlToBytes('data:text/plain,ol%C3%A1');
  assert.equal(new TextDecoder().decode(txt!.bytes), 'olá');
  assert.equal(dataUrlToBytes('https://x/y.png'), null);
});

test('manifesto é por utilizador: outro utilizador começa vazio', () => {
  const s = mem();
  writeManifest(s, { userId: 'u1', tables: { products: { a: 'h' } } });
  assert.deepEqual(readManifest(s, 'u1').tables, { products: { a: 'h' } });
  assert.deepEqual(readManifest(s, 'u2').tables, {});
});

test('decisão: mesmo dono -> sincronizar', () => {
  const s = mem({ [CLOUD_OWNER_KEY]: 'u1', [K.creatives]: '[]' });
  assert.equal(decideSessionAction(s, 'u1', 'completed').action, 'sync');
});

test('decisão: conta já migrada noutro dispositivo -> restaurar com cópia antes', () => {
  const s = mem({ [K.productsHub]: '[]' });
  const d = decideSessionAction(s, 'u1', 'completed');
  assert.deepEqual(d, { action: 'restore', backupFirst: true, localBelongsToOtherAccount: false });
  assert.equal(decideSessionAction(mem(), 'u1', 'completed').backupFirst, false);
});

test('decisão: primeira vez com dados locais -> propor migração', () => {
  const d = decideSessionAction(mem({ [K.salesPages]: '[]' }), 'u1', 'none');
  assert.equal(d.action, 'offer-migration');
  assert.equal(d.backupFirst, true);
});

test('decisão: dados locais de OUTRA conta nunca são migrados para esta', () => {
  const s = mem({ [CLOUD_OWNER_KEY]: 'outra', [K.productsHub]: '[{"id":"x"}]' });
  const nova = decideSessionAction(s, 'u1', 'none');
  assert.equal(nova.action, 'fresh-start');
  assert.equal(nova.localBelongsToOtherAccount, true);
  assert.equal(nova.backupFirst, true);
  const migrada = decideSessionAction(s, 'u1', 'completed');
  assert.equal(migrada.action, 'restore');
  assert.equal(migrada.localBelongsToOtherAccount, true);
});

test('decisão: conta nova sem dados locais -> começar do zero', () => {
  assert.deepEqual(decideSessionAction(mem(), 'u1', 'none'), {
    action: 'fresh-start',
    backupFirst: false,
    localBelongsToOtherAccount: false,
  });
});

test('limpeza de outra conta remove só chaves RADAR e de sincronização', () => {
  const s = mem({ [K.productsHub]: '[]', [SYNC_MANIFEST_KEY]: '{}', [CLOUD_OWNER_KEY]: 'x', outra_app: 'fica' });
  clearOtherAccountLocalData(s);
  assert.deepEqual([...s.map.keys()], ['outra_app']);
});

test('agendador junta escritas seguidas num só envio e reporta erros', async () => {
  let runs = 0;
  const statuses: SyncStatus['state'][] = [];
  const sched = new SyncScheduler(async () => { runs++; }, (st) => statuses.push(st.state), 20);
  sched.schedule();
  sched.schedule();
  sched.schedule();
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(runs, 1);
  assert.equal(statuses.at(-1), 'idle');

  const failing = new SyncScheduler(async () => { throw new Error('rede'); }, (st) => statuses.push(st.state), 5);
  await failing.flush();
  assert.equal(statuses.at(-1), 'error');
  sched.stop();
  failing.stop();
});

test('canonicalJson ignora a ordem das chaves mas não a ordem das listas', async () => {
  const { canonicalJson } = await import('../src/lib/cloud/syncEngine');
  assert.equal(canonicalJson({ b: 1, a: { d: 2, c: 3 } }), canonicalJson({ a: { c: 3, d: 2 }, b: 1 }));
  assert.notEqual(canonicalJson([1, 2]), canonicalJson([2, 1]));
  assert.equal(contentHash({ x: 1, y: 2 }), contentHash({ y: 2, x: 1 }));
});
