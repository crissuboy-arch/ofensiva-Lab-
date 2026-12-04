import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  ALL_RADAR_STORAGE_KEYS,
  RADAR_STORAGE_KEYS,
  createLocalSnapshot,
  restoreLocalSnapshot,
  verifyLocalSnapshot,
} from '../src/lib/persistence/localSnapshot';

function memoryStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => void map.set(k, v),
  };
}

test('as 11 chaves coincidem com as usadas em src/App.tsx', () => {
  const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  const inApp = [...app.matchAll(/_STORAGE_KEY = '([^']+)'/g)].map((m) => m[1]).sort();
  assert.equal(ALL_RADAR_STORAGE_KEYS.length, 11);
  assert.deepEqual([...ALL_RADAR_STORAGE_KEYS].sort(), inApp);
});

test('snapshot guarda o texto bruto, incluindo JSON inválido e chaves ausentes', async () => {
  const storage = memoryStorage({
    [RADAR_STORAGE_KEYS.productsHub]: '[{"id":"p1"}]',
    [RADAR_STORAGE_KEYS.salesPages]: '{corrompido',
  });
  const snap = await createLocalSnapshot(storage, new Date('2026-12-03T00:00:00Z'));
  assert.equal(snap.entries[RADAR_STORAGE_KEYS.productsHub], '[{"id":"p1"}]');
  assert.equal(snap.entries[RADAR_STORAGE_KEYS.salesPages], '{corrompido');
  assert.equal(snap.entries[RADAR_STORAGE_KEYS.creatives], null);
  assert.match(snap.checksum, /^[0-9a-f]{64}$/);
  assert.equal((await verifyLocalSnapshot(snap)).ok, true);
});

test('checksum deteta cópia alterada', async () => {
  const snap = await createLocalSnapshot(memoryStorage({ [RADAR_STORAGE_KEYS.creatives]: '[]' }));
  const tampered = { ...snap, entries: { ...snap.entries, [RADAR_STORAGE_KEYS.creatives]: '[1]' } };
  const result = await verifyLocalSnapshot(tampered);
  assert.equal(result.ok, false);
  await assert.rejects(() => restoreLocalSnapshot(tampered, memoryStorage()));
});

test('restauro não sobrescreve dados existentes por omissão', async () => {
  const source = memoryStorage({
    [RADAR_STORAGE_KEYS.productsHub]: '["antigo"]',
    [RADAR_STORAGE_KEYS.creatives]: '["c"]',
  });
  const snap = await createLocalSnapshot(source);
  const target = memoryStorage({ [RADAR_STORAGE_KEYS.productsHub]: '["novo"]' });

  const report = await restoreLocalSnapshot(snap, target);
  assert.deepEqual(report.restored, [RADAR_STORAGE_KEYS.creatives]);
  assert.deepEqual(report.skippedExisting, [RADAR_STORAGE_KEYS.productsHub]);
  assert.equal(target.getItem(RADAR_STORAGE_KEYS.productsHub), '["novo"]');

  await restoreLocalSnapshot(snap, target, { overwrite: true });
  assert.equal(target.getItem(RADAR_STORAGE_KEYS.productsHub), '["antigo"]');
});

test('ida e volta reproduz exatamente o conteúdo original', async () => {
  const original: Record<string, string> = {};
  ALL_RADAR_STORAGE_KEYS.forEach((k, i) => (original[k] = JSON.stringify({ k, i, img: 'data:image/png;base64,AAAA' })));
  const snap = await createLocalSnapshot(memoryStorage(original));
  const restoredStorage = memoryStorage();
  await restoreLocalSnapshot(JSON.parse(JSON.stringify(snap)), restoredStorage);
  assert.deepEqual(Object.fromEntries(restoredStorage.map), original);
});
