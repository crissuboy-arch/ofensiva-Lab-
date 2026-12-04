// Verificação SÓ DE LEITURA do esquema aplicado no Supabase remoto.
// Usa apenas VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY de .env.local.
// Não cria utilizadores, não escreve dados, não altera nada.
//
//   npm run check:remote
import { readFileSync, existsSync } from 'node:fs';

const envFile = new URL('../../.env.local', import.meta.url);
if (!existsSync(envFile)) {
  console.error('Falta .env.local com VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY.');
  process.exit(2);
}
const env = Object.fromEntries(
  readFileSync(envFile, 'utf8')
    .split(/\r?\n/)
    .map((l) => l.match(/^\s*([A-Z0-9_]+)\s*=\s*"?([^"]*)"?\s*$/))
    .filter(Boolean)
    .map((m) => [m[1], m[2]])
);
const url = (env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
const key = env.VITE_SUPABASE_PUBLISHABLE_KEY || '';
if (!url || !key) {
  console.error('VITE_SUPABASE_URL ou VITE_SUPABASE_PUBLISHABLE_KEY em falta em .env.local.');
  process.exit(2);
}
if (key.startsWith('sb_secret_')) {
  console.error('Chave secreta detetada em VITE_SUPABASE_PUBLISHABLE_KEY. Remova-a: só a chave publicável é permitida.');
  process.exit(2);
}

const headers = { apikey: key, Authorization: `Bearer ${key}` };
let failures = 0;
const ok = (m) => console.log('OK  ', m);
const fail = (m) => { console.log('FAIL', m); failures++; };

const TABLES = [
  'profiles', 'products', 'built_offers', 'sales_pages', 'creative_briefs',
  'creatives', 'deliverables', 'workspace_state', 'media_assets', 'migration_runs',
  'mined_offers', 'mining_history',
];

for (const table of TABLES) {
  const res = await fetch(`${url}/rest/v1/${table}?select=*&limit=1`, { headers });
  const body = await res.text();
  // Tabela inexistente -> 404 / PGRST205. Sem permissão para anon -> 401/403 / 42501.
  if (res.status === 404 || body.includes('PGRST205')) fail(`${table}: tabela não encontrada`);
  else if (res.status === 401 || res.status === 403 || body.includes('42501')) ok(`${table}: existe e está fechada para anon`);
  else if (res.ok && body.trim() === '[]') ok(`${table}: existe; anon não vê linhas (RLS)`);
  else fail(`${table}: resposta inesperada ${res.status} ${body.slice(0, 160)}`);
}

const settings = await fetch(`${url}/auth/v1/settings`, { headers });
if (settings.ok) {
  const s = await settings.json();
  console.log('INFO', `Auth: email=${s.external?.email ? 'ativo' : 'inativo'}, autoconfirm=${s.mailer_autoconfirm}, signup_desativado=${s.disable_signup}`);
} else {
  fail(`Auth settings: ${settings.status}`);
}

console.log(failures ? `\n${failures} verificação(ões) falharam.` : '\nTodas as verificações passaram.');
process.exit(failures ? 1 : 0);
