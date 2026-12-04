// Teste de integração REAL do motor de sincronização, com a conta de teste A.
//   npm run check:remote:sync
// Simula dois dispositivos (armazenamentos em memória). Começa e termina
// apagando apenas os dados da conta de teste A (tabelas, Storage, migration_runs).
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { existsSync, readFileSync } from 'node:fs';
import { RADAR_STORAGE_KEYS as K, createLocalSnapshot } from '../../src/lib/persistence/localSnapshot';
import {
  CLOUD_OWNER_KEY,
  MEDIA_BUCKET,
  canonicalJson,
  getMigrationStatus,
  pushLocalToCloud,
  restoreCloudToLocal,
  runInitialMigration,
  type SyncContext,
} from '../../src/lib/cloud/syncEngine';
import { decideSessionAction } from '../../src/lib/cloud/sessionFlow';

const root = new URL('../../', import.meta.url);
const readEnv = (name: string): Record<string, string> =>
  existsSync(new URL(name, root))
    ? Object.fromEntries(
        readFileSync(new URL(name, root), 'utf8')
          .split(/\r?\n/)
          .map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*"?([^"]*)"?\s*$/))
          .filter((m): m is RegExpMatchArray => !!m)
          .map((m) => [m[1], m[2]])
      )
    : {};
const env = readEnv('.env.local');
const t = readEnv('.env.test.local');

let failures = 0;
const ok = (m: string) => console.log('OK  ', m);
const fail = (m: string) => { console.log('FAIL', m); failures++; };
const info = (m: string) => console.log('INFO', m);

function mem() {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
}

const TABLES = ['creative_briefs', 'creatives', 'deliverables', 'sales_pages', 'products', 'built_offers', 'mined_offers', 'mining_history', 'workspace_state', 'media_assets', 'migration_runs'];

async function wipeAccount(sb: SupabaseClient, uid: string) {
  for (const table of TABLES) {
    const { error } = await sb.from(table).delete().eq('owner_id', uid);
    if (error) throw new Error(`limpar ${table}: ${error.message}`);
  }
  for (const folder of ['media', 'migration']) {
    const { data } = await sb.storage.from(MEDIA_BUCKET).list(`${uid}/${folder}`, { limit: 1000 });
    if (data?.length) await sb.storage.from(MEDIA_BUCKET).remove(data.map((f) => `${uid}/${folder}/${f.name}`));
  }
}

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

const sb = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const { data: auth, error: authError } = await sb.auth.signInWithPassword({
  email: t.RADAR_TEST_A_EMAIL,
  password: t.RADAR_TEST_A_PASSWORD,
});
if (authError || !auth.user) {
  console.error('Login da conta de teste A falhou:', authError?.message);
  process.exit(2);
}
const uid = auth.user.id;
ok('login conta de teste A');

try {
  await wipeAccount(sb, uid);
  ok('conta de teste A começa vazia');

  // ------------------------------------------------------------ dispositivo 1
  const d1 = mem();
  const products = [
    { id: 'prod-1', name: 'Produto Um', coverImage: { imageUrl: PNG }, visualAssets: [{ id: 'v1', imageUrl: PNG }] },
    { id: 'prod-2', name: 'Produto Dois', visualAssets: [] },
    { id: 'prod-3', name: 'Produto Três', visualAssets: [] },
  ];
  d1.setItem(K.productsHub, JSON.stringify(products));
  d1.setItem(K.salesPages, JSON.stringify([
    { id: 'sp-1', productId: 'prod-1', slug: 'um', status: 'Rascunho', blocks: [{ id: 'b1', imageUrl: PNG }] },
    { id: 'sp-2', productId: 'prod-inexistente', slug: 'orfa', status: 'Rascunho', blocks: [] },
  ]));
  d1.setItem(K.creativeBriefs, JSON.stringify([{ id: 'br-1', productId: 'prod-1', salesPageId: 'sp-1', images: [] }]));
  d1.setItem(K.creatives, JSON.stringify([
    { id: 'cr-1', projectId: 'proj-1', productId: 'prod-1', salesPageId: 'sp-1', status: 'Pronto', imageUrl: PNG },
    { id: 'cr-2', projectId: 'proj-1', status: 'Em teste' },
  ]));
  d1.setItem(K.deliverables, JSON.stringify([{ id: 'del-1', projectId: 'proj-1', productId: 'prod-2', contents: ['a'] }]));
  d1.setItem(K.builtOffers, JSON.stringify([{ id: 'off-1', name: 'Oferta', status: 'Rascunho', builderState: { creatives: [{ previewUrl: PNG }] } }]));
  d1.setItem(K.offerBuilderDraft, JSON.stringify({ step: 'input', promptText: 'olá', creatives: [{ id: 'c', previewUrl: PNG }] }));
  d1.setItem(K.seasonalIdeaForm, JSON.stringify({ countryCode: 'PT', selectedMonths: [11] }));
  d1.setItem(K.conceptionWorkspace, JSON.stringify({ ideaInput: 'ideia', proposals: [] }));
  d1.setItem(K.minedOffers, JSON.stringify([
    { id: 'oferta-real-1', title: 'Oferta lida', url: 'https://exemplo.pt', isFictionalDemo: false, isWatched: true,
      realAnalysis: { observed: { prices: ['€ 27'] }, inferred: null, aiProvider: null, aiError: 'teste' } },
  ]));
  d1.setItem(K.miningHistory, JSON.stringify([
    { id: 'hist-1', type: 'url', query: 'https://exemplo.pt', modeLabel: 'Leitura real (sem IA)', offerId: 'oferta-real-1', createdAt: '2026-12-04T10:00:00Z' },
  ]));

  const ctx1: SyncContext = { supabase: sb, userId: uid, storage: d1, mediaCache: new Map() };
  (await getMigrationStatus(ctx1)) === 'none' ? ok('sem migração anterior') : fail('já havia migração');
  decideSessionAction(d1, uid, 'none').action === 'offer-migration' ? ok('decisão: propor migração') : fail('decisão errada');

  const backup = await createLocalSnapshot(d1);
  const outcome = await runInitialMigration(ctx1, backup);
  if (outcome.verified) ok('migração inicial verificada (nuvem == local, incluindo imagens e ordem)');
  else fail(`migração com diferenças em: ${outcome.mismatches.join(', ')}`);
  info(`enviado: ${JSON.stringify(outcome.report.upserted)} · imagens novas ${outcome.report.mediaUploaded}, reaproveitadas ${outcome.report.mediaReused}`);
  outcome.report.mediaUploaded === 1 ? ok('imagem repetida enviada uma só vez (SHA-256)') : fail(`esperava 1 envio, houve ${outcome.report.mediaUploaded}`);
  d1.getItem(CLOUD_OWNER_KEY) === uid ? ok('dispositivo 1 marcado como desta conta') : fail('marcador em falta');
  (await getMigrationStatus(ctx1)) === 'completed' ? ok('migration_runs: completed') : fail('migration_runs não ficou completed');

  const { data: orphan } = await sb.from('sales_pages').select('product_id,data').eq('id', 'sp-2').single();
  orphan?.product_id === null && (orphan.data as { productId: string }).productId === 'prod-inexistente'
    ? ok('referência órfã: coluna null, valor original preservado')
    : fail('referência órfã mal tratada');
  const { data: cloudProd } = await sb.from('products').select('data').eq('id', 'prod-1').single();
  JSON.stringify(cloudProd?.data).includes('storage://radar-media/') && !JSON.stringify(cloudProd?.data).includes('data:image')
    ? ok('na nuvem as imagens são referências ao Storage (sem base64 no banco)')
    : fail('imagem base64 ficou no banco');

  // ---------------------------------------------- alterações no dispositivo 1
  const edited = [{ ...products[2] }, { ...products[0], name: 'Produto Um (editado)' }, { ...products[1] }];
  d1.setItem(K.productsHub, JSON.stringify(edited));
  d1.setItem(K.creatives, JSON.stringify([JSON.parse(d1.getItem(K.creatives)!)[0]]));
  const push = await pushLocalToCloud(ctx1);
  push.deleted.creatives === 1 ? ok('remover localmente apaga só esse item na nuvem') : fail(`creatives apagados: ${push.deleted.creatives}`);
  push.upserted.products === 3 ? ok('edição + nova ordem: 3 produtos reenviados') : fail(`produtos reenviados: ${push.upserted.products}`);
  (push.upserted.sales_pages ?? 0) === 0 ? ok('o que não mudou não é reenviado') : fail('reenviou páginas sem alterações');

  const again = await pushLocalToCloud(ctx1);
  Object.values(again.upserted).every((n) => n === 0) && Object.values(again.deleted).every((n) => n === 0)
    ? ok('sem alterações: nada enviado')
    : fail(`envio desnecessário: ${JSON.stringify(again.upserted)}`);

  // ------------------------------------------------------- dispositivo 2 vazio
  const d2 = mem();
  const decision = decideSessionAction(d2, uid, 'completed');
  decision.action === 'restore' && !decision.backupFirst ? ok('dispositivo novo: restaurar sem cópia (nada local)') : fail('decisão no dispositivo 2');
  const restored = await restoreCloudToLocal({ supabase: sb, userId: uid, storage: d2 });
  let identical = true;
  for (const key of Object.values(K)) {
    const a = d1.getItem(key);
    const b = d2.getItem(key);
    if (canonicalJson(a === null ? null : JSON.parse(a)) !== canonicalJson(b === null ? null : JSON.parse(b))) {
      identical = false;
      fail(`restauro diferente em ${key}`);
    }
  }
  if (identical) ok('restauro noutro dispositivo: as 11 chaves iguais ao original (imagens e ordem incluídas)');
  if (restored.warnings.length) info(`avisos do restauro: ${restored.warnings.join(' | ')}`);

  const d2push = await pushLocalToCloud({ supabase: sb, userId: uid, storage: d2, mediaCache: new Map() });
  Object.values(d2push.upserted).every((n) => n === 0) && Object.values(d2push.deleted).every((n) => n === 0)
    ? ok('após restauro, o dispositivo 2 não reenvia nada')
    : fail(`dispositivo 2 reenviou: ${JSON.stringify(d2push.upserted)} / apagou ${JSON.stringify(d2push.deleted)}`);
} catch (err) {
  fail(`erro: ${err instanceof Error ? err.message : String(err)}`);
} finally {
  try {
    await wipeAccount(sb, uid);
    const counts = await Promise.all(
      TABLES.map(async (tb) => (await sb.from(tb).select('*', { count: 'exact', head: true }).eq('owner_id', uid)).count ?? 0)
    );
    const files = (await sb.storage.from(MEDIA_BUCKET).list(`${uid}/media`)).data?.length ?? 0;
    counts.every((c) => c === 0) && files === 0 ? ok('limpeza: conta de teste A vazia no fim') : fail('limpeza incompleta');
  } catch (e) {
    fail(`limpeza: ${e instanceof Error ? e.message : String(e)}`);
  }
  await sb.auth.signOut();
}

console.log(failures ? `\n${failures} verificação(ões) FALHARAM.` : '\nTodas as verificações passaram.');
process.exit(failures ? 1 : 0);
