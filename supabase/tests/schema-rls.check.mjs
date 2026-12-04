// Valida a migração num Postgres em memória (PGlite) com stubs mínimos de Supabase.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';

const migrationPath = process.argv[2] ?? new URL('../migrations/20261203120000_radar_initial_schema.sql', import.meta.url);
const db = new PGlite();
const ok = (msg) => console.log('OK  ', msg);
const fail = (msg) => { console.log('FAIL', msg); process.exitCode = 1; };

await db.exec(`
  create role anon nologin; create role authenticated nologin;
  create schema auth; create schema storage;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable as
    $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
  grant usage on schema public, auth, storage to anon, authenticated;
  grant execute on all functions in schema auth, storage to anon, authenticated;
  grant select, insert, update, delete on storage.objects to authenticated;
`);

await db.exec(readFileSync(migrationPath, 'utf8'));
ok('migração aplicada sem erros');

// Migrações seguintes (aditivas), por ordem de nome.
if (!process.argv[2]) {
  const dir = new URL('../migrations/', import.meta.url);
  const later = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort().slice(1);
  for (const file of later) {
    await db.exec(readFileSync(new URL(file, dir), 'utf8'));
    ok(`migração ${file} aplicada sem erros`);
  }
  // Aplicar de novo não pode falhar (idempotente).
  for (const file of later) await db.exec(readFileSync(new URL(file, dir), 'utf8'));
  ok('migrações aditivas são idempotentes');
}

const A = '11111111-1111-1111-1111-111111111111';
const B = '22222222-2222-2222-2222-222222222222';
await db.exec(`insert into auth.users (id, email) values ('${A}', 'a@teste.local'), ('${B}', 'b@teste.local');`);
const profiles = await db.query('select count(*)::int n from public.profiles');
profiles.rows[0].n === 2 ? ok('trigger cria perfis') : fail('perfis não criados');

async function as(uid, sql) {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${uid}', false);`);
  try { return await db.query(sql); } finally { await db.exec('reset role;'); }
}

// Utilizador A cria produto + página; B cria produto com o MESMO id
await as(A, `insert into public.products (id, name, data) values ('p1', 'Prod A', '{"id":"p1"}')`);
await as(A, `insert into public.sales_pages (id, product_id, data) values ('s1', 'p1', '{"id":"s1"}')`);
await as(B, `insert into public.products (id, name, data) values ('p1', 'Prod B', '{"id":"p1"}')`);
ok('ids iguais em utilizadores diferentes não colidem');

const seenByB = await as(B, 'select name from public.products');
seenByB.rows.length === 1 && seenByB.rows[0].name === 'Prod B' ? ok('RLS: B só vê as suas linhas') : fail('RLS fuga de dados');

const updB = await as(B, `update public.sales_pages set status = 'x' returning id`);
updB.rows.length === 0 ? ok('RLS: B não altera linhas de A') : fail('B alterou linha de A');

try {
  await as(B, `insert into public.products (owner_id, id, data) values ('${A}', 'intruso', '{}')`);
  fail('B conseguiu inserir em nome de A');
} catch { ok('RLS: B não insere com owner_id de A'); }

try {
  await as(B, `insert into public.sales_pages (id, product_id, data) values ('s9', 'p-de-ninguem', '{}')`);
  fail('FK aceitou produto inexistente');
} catch { ok('FK: rejeita product_id inexistente'); }

await db.exec(`set role anon;`);
try { await db.query('select * from public.products'); fail('anon leu products'); }
catch { ok('anon sem acesso às tabelas'); }
await db.exec('reset role;');

await as(A, `delete from public.products where id = 'p1'`);
const page = await as(A, `select product_id, owner_id::text from public.sales_pages where id = 's1'`);
page.rows[0]?.product_id === null && page.rows[0]?.owner_id === A
  ? ok('apagar produto deixa página com product_id null (owner_id intacto)')
  : fail('ON DELETE SET NULL (product_id) incorreto: ' + JSON.stringify(page.rows));

await as(A, `insert into storage.objects (bucket_id, name) values ('radar-media', '${A}/migration/x.png')`);
try {
  await as(B, `insert into storage.objects (bucket_id, name) values ('radar-media', '${A}/intruso.png')`);
  fail('B escreveu na pasta de A');
} catch { ok('Storage: B não escreve na pasta de A'); }
const objsB = await as(B, 'select name from storage.objects');
objsB.rows.length === 0 ? ok('Storage: B não vê ficheiros de A') : fail('Storage fuga');

const t = await as(A, `insert into public.workspace_state (key, data) values ('offer_builder_draft', '{}') returning updated_at`);
await new Promise((r) => setTimeout(r, 20));
const t2 = await as(A, `update public.workspace_state set data = '{"a":1}' returning updated_at`);
new Date(t2.rows[0].updated_at) > new Date(t.rows[0].updated_at) ? ok('updated_at automático') : fail('updated_at não mudou');

try {
  await as(A, `insert into public.workspace_state (key, data) values ('chave_invalida', '{}')`);
  fail('check de key aceitou valor inválido');
} catch { ok('workspace_state só aceita as 3 chaves previstas'); }

// Etapa 5: mineração (só quando as migrações seguintes foram aplicadas)
if (!process.argv[2]) {
  for (const table of ['mined_offers', 'mining_history']) {
    await as(A, `insert into public.${table} (id, data) values ('m1', '{"id":"m1","dono":"A"}')`);
    await as(B, `insert into public.${table} (id, data) values ('m1', '{"id":"m1","dono":"B"}')`);
    const seen = await as(B, `select data->>'dono' as dono from public.${table}`);
    seen.rows.length === 1 && seen.rows[0].dono === 'B' ? ok(`${table}: B só vê as suas linhas`) : fail(`${table}: fuga de dados`);
    const upd = await as(B, `update public.${table} set data = '{"x":1}' where owner_id = '${A}' returning id`);
    upd.rows.length === 0 ? ok(`${table}: B não altera linhas de A`) : fail(`${table}: B alterou A`);
    try {
      await as(B, `insert into public.${table} (owner_id, id, data) values ('${A}', 'm2', '{}')`);
      fail(`${table}: B inseriu como A`);
    } catch { ok(`${table}: B não insere com owner_id de A`); }
    try {
      await db.exec('set role anon;');
      await db.query(`select * from public.${table}`);
      fail(`${table}: anon leu`);
    } catch { ok(`${table}: anon sem acesso`); } finally { await db.exec('reset role;'); }
  }
}
