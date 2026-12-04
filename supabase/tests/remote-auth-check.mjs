// Teste remoto de autenticação, isolamento RLS e Storage com DUAS contas de teste.
//
//   npm run check:remote:auth            -> só faz login e testa
//   npm run check:remote:auth -- --signup -> cria as contas se ainda não existirem
//
// Credenciais em .env.test.local (ignorado pelo Git):
//   RADAR_TEST_A_EMAIL / RADAR_TEST_A_PASSWORD / RADAR_TEST_B_EMAIL / RADAR_TEST_B_PASSWORD
// Se as palavras-passe não existirem, são geradas ao acaso e gravadas nesse ficheiro.
//
// Todos os dados de teste usam o prefixo "rls-test-" e são apagados no fim.
// Não toca em dados reais, não usa chaves secretas.
import { createClient } from '@supabase/supabase-js';
import { randomBytes, createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../../', import.meta.url);
const readEnv = (name) =>
  existsSync(new URL(name, root))
    ? Object.fromEntries(
        readFileSync(new URL(name, root), 'utf8')
          .split(/\r?\n/)
          .map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*"?([^"]*)"?\s*$/))
          .filter(Boolean)
          .map((m) => [m[1], m[2]])
      )
    : {};

const env = readEnv('.env.local');
const testEnvPath = new URL('.env.test.local', root);
const testEnv = readEnv('.env.test.local');
const URL_ = env.VITE_SUPABASE_URL;
const KEY = env.VITE_SUPABASE_PUBLISHABLE_KEY;
if (!URL_ || !KEY || KEY.startsWith('sb_secret_')) {
  console.error('Configure .env.local com URL e chave PUBLICÁVEL.');
  process.exit(2);
}
if (!testEnv.RADAR_TEST_A_EMAIL || !testEnv.RADAR_TEST_B_EMAIL) {
  console.error('Defina RADAR_TEST_A_EMAIL e RADAR_TEST_B_EMAIL em .env.test.local.');
  process.exit(2);
}
let changed = false;
for (const who of ['A', 'B']) {
  if (!testEnv[`RADAR_TEST_${who}_PASSWORD`]) {
    testEnv[`RADAR_TEST_${who}_PASSWORD`] = randomBytes(18).toString('base64url');
    changed = true;
  }
}
if (changed) {
  writeFileSync(
    testEnvPath,
    '# Contas de teste RADAR (NÃO commitar)\n' +
      Object.entries(testEnv).map(([k, v]) => `${k}="${v}"`).join('\n') + '\n'
  );
  console.log('INFO palavras-passe de teste geradas e gravadas em .env.test.local');
}

const SIGNUP = process.argv.includes('--signup');
const RUN = `rls-test-${Date.now().toString(36)}`;
let failures = 0;
const ok = (m) => console.log('OK  ', m);
const fail = (m) => { console.log('FAIL', m); failures++; };
const info = (m) => console.log('INFO', m);
const newClient = () =>
  createClient(URL_, KEY, { auth: { persistSession: false, autoRefreshToken: false } });

async function login(who) {
  const email = testEnv[`RADAR_TEST_${who}_EMAIL`];
  const password = testEnv[`RADAR_TEST_${who}_PASSWORD`];
  const sb = newClient();
  let { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error && SIGNUP && /invalid login credentials/i.test(error.message)) {
    const res = await sb.auth.signUp({ email, password });
    if (res.error) { fail(`registo ${who}: ${res.error.message}`); return null; }
    if (!res.data.session) {
      info(`conta ${who} criada; aguarda confirmação por e-mail (${email}).`);
      return null;
    }
    ok(`registo ${who} com sessão imediata`);
    data = res.data; error = null;
  }
  if (error) { fail(`login ${who}: ${error.message}`); return null; }
  ok(`login ${who}`);
  return { sb, uid: data.user.id, who };
}

const A = await login('A');
const B = await login('B');
if (!A || !B) {
  console.log('\nTestes de isolamento não executados: as duas contas precisam de sessão válida.');
  process.exit(failures ? 1 : 3);
}
if (A.uid === B.uid) { fail('A e B são o mesmo utilizador'); process.exit(1); }

const cleanups = [];
try {
  // ---------------------------------------------------------------- perfis
  for (const u of [A, B]) {
    const { data, error } = await u.sb.from('profiles').select('id');
    if (error) fail(`profiles ${u.who}: ${error.message}`);
    else if (data.length === 1 && data[0].id === u.uid) ok(`profiles: ${u.who} vê só o próprio perfil (trigger criou-o)`);
    else fail(`profiles ${u.who}: vê ${data.length} linhas`);
  }
  {
    const { data } = await B.sb.from('profiles').update({ display_name: 'intruso' }).eq('id', A.uid).select();
    data?.length ? fail('profiles: B alterou o perfil de A') : ok('profiles: B não altera o perfil de A');
  }

  // ------------------------------------------------- 11 tabelas com owner_id
  const sha = createHash('sha256').update(RUN).digest('hex');
  const tables = [
    { t: 'products', pk: 'id', row: { id: `${RUN}-p`, name: 'teste', data: { id: `${RUN}-p` } } },
    { t: 'built_offers', pk: 'id', row: { id: `${RUN}-o`, name: 'teste', data: {} } },
    { t: 'sales_pages', pk: 'id', row: { id: `${RUN}-s`, product_id: `${RUN}-p`, data: {} } },
    { t: 'creative_briefs', pk: 'id', row: { id: `${RUN}-b`, product_id: `${RUN}-p`, sales_page_id: `${RUN}-s`, data: {} } },
    { t: 'creatives', pk: 'id', row: { id: `${RUN}-c`, product_id: `${RUN}-p`, sales_page_id: `${RUN}-s`, data: {} } },
    { t: 'deliverables', pk: 'id', row: { id: `${RUN}-d`, product_id: `${RUN}-p`, data: {} } },
    { t: 'workspace_state', pk: 'key', row: { key: 'seasonal_idea_form', data: { test: RUN } } },
    { t: 'media_assets', pk: 'object_path', row: { object_path: `${A.uid}/${RUN}/x.png`, mime_type: 'image/png', size_bytes: 1, sha256: sha } },
    { t: 'migration_runs', pk: 'snapshot_sha256', row: { snapshot_sha256: sha } },
    { t: 'mined_offers', pk: 'id', row: { id: `${RUN}-m`, title: 'teste', data: {} } },
    { t: 'mining_history', pk: 'id', row: { id: `${RUN}-h`, query: 'teste', data: {} } },
  ];

  // workspace_state pode já ter linha real de A: não arriscar sobrescrever.
  {
    const { data } = await A.sb.from('workspace_state').select('key').eq('key', 'seasonal_idea_form');
    if (data?.length) {
      info('workspace_state de A já tem dados reais; tabela testada só em leitura cruzada.');
      tables.splice(tables.findIndex((x) => x.t === 'workspace_state'), 1);
    }
  }

  for (const { t, pk, row } of tables) {
    const ins = await A.sb.from(t).insert(row).select();
    if (ins.error) { fail(`${t}: A não conseguiu inserir (${ins.error.message})`); continue; }
    cleanups.unshift(() => A.sb.from(t).delete().eq(pk, row[pk]));
    const own = ins.data[0];
    own.owner_id === A.uid ? ok(`${t}: owner_id preenchido automaticamente com A`) : fail(`${t}: owner_id errado`);

    const seeB = await B.sb.from(t).select('*').eq(pk, row[pk]);
    seeB.data?.length ? fail(`${t}: B VÊ a linha de A`) : ok(`${t}: B não vê a linha de A`);

    const updB = await B.sb.from(t).update({ data: { hacked: true } }).eq(pk, row[pk]).select();
    if (t === 'media_assets' || t === 'migration_runs') {
      const upd2 = await B.sb.from(t).update({ owner_id: B.uid }).eq(pk, row[pk]).select();
      upd2.data?.length ? fail(`${t}: B alterou linha de A`) : ok(`${t}: B não altera a linha de A`);
    } else {
      updB.data?.length ? fail(`${t}: B alterou linha de A`) : ok(`${t}: B não altera a linha de A`);
    }

    const delB = await B.sb.from(t).delete().eq(pk, row[pk]).select();
    delB.data?.length ? fail(`${t}: B apagou linha de A`) : ok(`${t}: B não apaga a linha de A`);

    const spoof = await B.sb.from(t).insert({ ...row, owner_id: A.uid, ...(pk === 'id' ? { id: `${row.id}-spoof` } : {}) });
    spoof.error ? ok(`${t}: B não insere em nome de A`) : fail(`${t}: B inseriu com owner_id de A`);

    const still = await A.sb.from(t).select(pk).eq(pk, row[pk]);
    still.data?.length === 1 ? ok(`${t}: linha de A intacta`) : fail(`${t}: linha de A desapareceu/alterada`);
  }

  // FK entre contas: B não pode ligar-se ao produto de A
  {
    const { error } = await B.sb.from('sales_pages').insert({ id: `${RUN}-sB`, product_id: `${RUN}-p`, data: {} });
    if (error) ok('FK: B não liga uma página ao produto de A');
    else { fail('FK: B ligou página ao produto de A'); await B.sb.from('sales_pages').delete().eq('id', `${RUN}-sB`); }
  }

  // anon (sem login) continua sem acesso
  {
    const { data, error } = await newClient().from('products').select('id').eq('id', `${RUN}-p`);
    error || !data?.length ? ok('anon: não lê dados mesmo com linhas existentes') : fail('anon leu products');
  }

  // ---------------------------------------------------------------- Storage
  const bucket = 'radar-media';
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
  const pathA = `${A.uid}/${RUN}/a.png`;
  const pathB = `${B.uid}/${RUN}/b.png`;
  const blob = () => new Blob([png], { type: 'image/png' });

  const upA = await A.sb.storage.from(bucket).upload(pathA, blob(), { contentType: 'image/png' });
  if (upA.error) fail(`storage: A não enviou para a própria pasta (${upA.error.message})`);
  else { ok('storage: A envia para a própria pasta'); cleanups.unshift(() => A.sb.storage.from(bucket).remove([pathA])); }

  const dlA = await A.sb.storage.from(bucket).download(pathA);
  dlA.error ? fail(`storage: A não descarrega o próprio ficheiro (${dlA.error.message})`) : ok('storage: A descarrega o próprio ficheiro');

  const dlB = await B.sb.storage.from(bucket).download(pathA);
  dlB.error ? ok('storage: B não descarrega o ficheiro de A') : fail('storage: B descarregou ficheiro de A');

  const lsB = await B.sb.storage.from(bucket).list(`${A.uid}/${RUN}`);
  !lsB.data?.length ? ok('storage: B não lista a pasta de A') : fail('storage: B listou a pasta de A');

  const intr = await B.sb.storage.from(bucket).upload(`${A.uid}/${RUN}/intruso.png`, blob(), { contentType: 'image/png' });
  if (intr.error) ok('storage: B não escreve na pasta de A');
  else { fail('storage: B escreveu na pasta de A'); cleanups.unshift(() => A.sb.storage.from(bucket).remove([`${A.uid}/${RUN}/intruso.png`])); }

  const rmB = await B.sb.storage.from(bucket).remove([pathA]);
  const afterRm = await A.sb.storage.from(bucket).download(pathA);
  !afterRm.error ? ok('storage: B não apaga o ficheiro de A') : fail(`storage: ficheiro de A desapareceu após remove de B (${JSON.stringify(rmB.data)})`);

  const upB = await B.sb.storage.from(bucket).upload(pathB, blob(), { contentType: 'image/png' });
  if (upB.error) fail(`storage: B não envia para a própria pasta (${upB.error.message})`);
  else { ok('storage: B envia para a própria pasta'); cleanups.unshift(() => B.sb.storage.from(bucket).remove([pathB])); }

  const svg = await A.sb.storage.from(bucket).upload(`${A.uid}/${RUN}/x.svg`, new Blob(['<svg xmlns="http://www.w3.org/2000/svg"/>'], { type: 'image/svg+xml' }), { contentType: 'image/svg+xml' });
  if (svg.error) ok('storage: SVG recusado pelo bucket');
  else { fail('storage: SVG foi aceite'); cleanups.unshift(() => A.sb.storage.from(bucket).remove([`${A.uid}/${RUN}/x.svg`])); }

  const anonDl = await newClient().storage.from(bucket).download(pathA);
  anonDl.error ? ok('storage: anon não descarrega ficheiros') : fail('storage: anon descarregou ficheiro');

  const pub = await fetch(`${URL_}/storage/v1/object/public/${bucket}/${pathA}`);
  pub.ok ? fail('storage: ficheiro acessível por URL pública') : ok('storage: bucket não é público');
} finally {
  for (const c of cleanups) {
    try { await c(); } catch { /* segue para o próximo */ }
  }
  // confirmação da limpeza
  const left = await A.sb.from('products').select('id').like('id', `${RUN}%`);
  const leftFiles = await A.sb.storage.from('radar-media').list(`${A.uid}/${RUN}`);
  !left.data?.length && !leftFiles.data?.length
    ? ok('limpeza: nenhum dado de teste ficou no banco nem no Storage')
    : fail('limpeza incompleta');
  await A.sb.auth.signOut();
  await B.sb.auth.signOut();
}

console.log(failures ? `\n${failures} verificação(ões) FALHARAM.` : '\nTodas as verificações passaram.');
process.exit(failures ? 1 : 0);
