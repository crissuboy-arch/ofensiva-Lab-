import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RADAR_STORAGE_KEYS as K, createLocalSnapshot } from '../src/lib/persistence/localSnapshot';
import { planMigration } from '../src/lib/persistence/migrationPlan';
import {
  SYNC_MANIFEST_KEY,
  isMissingTableError,
  pushLocalToCloud,
  readCloudState,
  type SyncContext,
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

/** Supabase falso: guarda linhas por tabela; as tabelas em `missing` respondem como inexistentes. */
function fakeSupabase(missing: string[] = []) {
  const tables = new Map<string, Map<string, Record<string, unknown>>>();
  const missingError = (t: string) => ({ message: `Could not find the table 'public.${t}' in the schema cache` });
  const from = (table: string) => {
    const rows = tables.get(table) ?? new Map();
    tables.set(table, rows);
    const gone = missing.includes(table);
    return {
      upsert: async (payload: Record<string, unknown>[]) => {
        if (gone) return { error: missingError(table) };
        for (const r of payload) rows.set(String(r.id ?? r.key), r);
        return { error: null };
      },
      delete: () => ({
        eq: () => ({
          in: async (_c: string, ids: string[]) => {
            if (gone) return { error: missingError(table) };
            ids.forEach((id) => rows.delete(id));
            return { error: null };
          },
        }),
      }),
      select: () => ({
        eq: () => ({
          order: () => ({
            range: async () => (gone ? { data: null, error: missingError(table) } : { data: [...rows.values()], error: null }),
          }),
        }),
      }),
    };
  };
  return { tables, client: { from } as unknown as SyncContext['supabase'] };
}

const offer = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  title: `Oferta ${id}`,
  url: `https://${id}.pt`,
  isFictionalDemo: false,
  isWatched: true,
  realAnalysis: { aiProvider: 'openai · gpt-4.1-mini' },
  ...extra,
});

test('plano: ofertas mineradas e histórico viram linhas com colunas úteis', async () => {
  const s = mem({
    [K.minedOffers]: JSON.stringify([offer('a'), offer('b', { isFictionalDemo: true, isWatched: false, realAnalysis: undefined })]),
    [K.miningHistory]: JSON.stringify([{ id: 'h1', type: 'url', query: 'https://a.pt', modeLabel: 'Leitura real + IA', offerId: 'a' }]),
  });
  const plan = planMigration(await createLocalSnapshot(s));
  assert.deepEqual(plan.rows.mined_offers.map((r) => r.columns), [
    { title: 'Oferta a', source_url: 'https://a.pt', is_fictional_demo: false, is_watched: true, ai_provider: 'openai · gpt-4.1-mini' },
    { title: 'Oferta b', source_url: 'https://b.pt', is_fictional_demo: true, is_watched: false, ai_provider: null },
  ]);
  assert.deepEqual(plan.rows.mining_history[0].columns, {
    entry_type: 'url', query: 'https://a.pt', mode_label: 'Leitura real + IA', offer_id: 'a',
  });
});

test('sincronização: envia ofertas e histórico quando as tabelas existem', async () => {
  const sb = fakeSupabase();
  const s = mem({ [K.minedOffers]: JSON.stringify([offer('a')]), [K.miningHistory]: JSON.stringify([{ id: 'h1', type: 'url' }]) });
  const report = await pushLocalToCloud({ supabase: sb.client, userId: 'u1', storage: s });
  assert.equal(report.upserted.mined_offers, 1);
  assert.equal(report.upserted.mining_history, 1);
  assert.deepEqual(report.missingTables, []);
  assert.equal(sb.tables.get('mined_offers')?.get('a')?.title, 'Oferta a');
});

test('sincronização: sem o SQL corrido, o resto continua e nada fica marcado como enviado', async () => {
  const sb = fakeSupabase(['mined_offers', 'mining_history']);
  const s = mem({ [K.productsHub]: '[{"id":"p1","name":"P"}]', [K.minedOffers]: JSON.stringify([offer('a')]) });
  const report = await pushLocalToCloud({ supabase: sb.client, userId: 'u1', storage: s });
  assert.equal(report.upserted.products, 1, 'outras tabelas continuam a sincronizar');
  assert.deepEqual(report.missingTables, ['mined_offers'], 'sem histórico local não há nada a enviar');
  const manifest = JSON.parse(s.getItem(SYNC_MANIFEST_KEY)!);
  assert.equal(manifest.tables.mined_offers, undefined, 'não marca como enviado o que não foi');

  // Depois de correr o SQL: a próxima sincronização envia as ofertas.
  const sb2 = fakeSupabase();
  const again = await pushLocalToCloud({ supabase: sb2.client, userId: 'u1', storage: s });
  assert.equal(again.upserted.mined_offers, 1);
  assert.equal(again.upserted.products ?? 0, 0);
});

test('restauro: tabelas em falta são ignoradas, sem erro', async () => {
  const sb = fakeSupabase(['mined_offers', 'mining_history']);
  const res = await readCloudState({ supabase: sb.client, userId: 'u1', storage: mem() });
  assert.deepEqual(res.missingTables, ['mined_offers', 'mining_history']);
});

test('erro de tabela inexistente é reconhecido; outros erros não', () => {
  assert.equal(isMissingTableError("Could not find the table 'public.mined_offers' in the schema cache"), true);
  assert.equal(isMissingTableError('relation "public.mining_history" does not exist'), true);
  assert.equal(isMissingTableError('new row violates row-level security policy'), false);
});
