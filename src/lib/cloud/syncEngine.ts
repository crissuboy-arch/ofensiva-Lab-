/**
 * Motor de sincronização localStorage <-> Supabase (Etapa 3).
 *
 * Princípios:
 *  - O localStorage continua a ser a fonte que a app lê e escreve. A nuvem é
 *    um espelho por conta (dupla escrita) e permite restaurar noutro dispositivo.
 *  - Nada local é apagado: o restauro só acontece com cópia de segurança antes.
 *  - Só se apagam na nuvem linhas que ESTE dispositivo já tinha sincronizado e
 *    que deixaram de existir localmente (manifesto), nunca "tudo o que falta".
 *  - Imagens base64 vão para o Storage (endereçadas pelo SHA-256) e, na nuvem,
 *    ficam como "storage://radar-media/<caminho>". Localmente nada muda.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  ALL_RADAR_STORAGE_KEYS,
  KeyValueStorage,
  LocalSnapshot,
  RADAR_STORAGE_KEYS,
  RadarStorageKey,
  createLocalSnapshot,
} from '../persistence/localSnapshot';
import { MigrationTable, PlannedRow, findDataUrls, planMigration, setAtPath } from '../persistence/migrationPlan';

export const MEDIA_BUCKET = 'radar-media';
export const STORAGE_REF_PREFIX = `storage://${MEDIA_BUCKET}/`;
export const CLOUD_OWNER_KEY = 'radar_cloud_owner_v1';
export const SYNC_MANIFEST_KEY = 'radar_sync_manifest_v1';

/** Ordem de escrita (pais antes dos filhos). */
export const TABLE_ORDER: MigrationTable[] = [
  'products',
  'built_offers',
  'sales_pages',
  'creative_briefs',
  'creatives',
  'deliverables',
  'mined_offers',
  'mining_history',
  'workspace_state',
];

/**
 * Tabelas criadas por migrações posteriores. Enquanto o SQL não for corrido no
 * projeto, são ignoradas (com aviso) em vez de bloquearem a sincronização.
 */
export const OPTIONAL_TABLES: ReadonlySet<MigrationTable> = new Set<MigrationTable>(['mined_offers', 'mining_history']);

export function isMissingTableError(message: string): boolean {
  return /could not find the table|relation .* does not exist|PGRST205|42P01/i.test(message);
}

export const LIST_TABLE_TO_KEY: Record<Exclude<MigrationTable, 'workspace_state'>, RadarStorageKey> = {
  products: RADAR_STORAGE_KEYS.productsHub,
  built_offers: RADAR_STORAGE_KEYS.builtOffers,
  sales_pages: RADAR_STORAGE_KEYS.salesPages,
  creative_briefs: RADAR_STORAGE_KEYS.creativeBriefs,
  creatives: RADAR_STORAGE_KEYS.creatives,
  deliverables: RADAR_STORAGE_KEYS.deliverables,
  mined_offers: RADAR_STORAGE_KEYS.minedOffers,
  mining_history: RADAR_STORAGE_KEYS.miningHistory,
};

export const WORKSPACE_KEY_TO_STORAGE: Record<string, RadarStorageKey> = {
  offer_builder_draft: RADAR_STORAGE_KEYS.offerBuilderDraft,
  conception_workspace: RADAR_STORAGE_KEYS.conceptionWorkspace,
  seasonal_idea_form: RADAR_STORAGE_KEYS.seasonalIdeaForm,
};

const MIME_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
  'application/pdf': 'pdf',
};

// ---------------------------------------------------------------------------
// Manifesto: o que este dispositivo já sincronizou (id -> hash do conteúdo)
// ---------------------------------------------------------------------------
export interface SyncManifest {
  userId: string;
  tables: Partial<Record<MigrationTable, Record<string, string>>>;
}

export function readManifest(storage: KeyValueStorage, userId: string): SyncManifest {
  try {
    const parsed = JSON.parse(storage.getItem(SYNC_MANIFEST_KEY) || 'null');
    if (parsed && parsed.userId === userId && parsed.tables) return parsed as SyncManifest;
  } catch {
    /* manifesto ilegível = começar vazio */
  }
  return { userId, tables: {} };
}

export function writeManifest(storage: KeyValueStorage, manifest: SyncManifest): void {
  try {
    storage.setItem(SYNC_MANIFEST_KEY, JSON.stringify(manifest));
  } catch {
    /* sem espaço: a próxima sincronização volta a enviar tudo, sem perda */
  }
}

/**
 * JSON com as chaves ordenadas. O jsonb do Postgres reordena as chaves dos
 * objetos, por isso a comparação local <-> nuvem tem de ignorar essa ordem
 * (a ordem dos itens das listas continua a contar).
 */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

/** Hash rápido (cyrb53) só para detetar alterações; não é criptográfico. */
export function contentHash(value: unknown): string {
  const str = canonicalJson(value);
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

export interface TableDiff {
  upserts: { row: PlannedRow; position: number; hash: string }[];
  deletes: string[];
  nextHashes: Record<string, string>;
}

/** Função pura: o que enviar e o que apagar numa tabela. */
export function diffTable(rows: PlannedRow[], previous: Record<string, string> | undefined): TableDiff {
  const prev = previous ?? {};
  const nextHashes: Record<string, string> = {};
  const upserts: TableDiff['upserts'] = [];
  rows.forEach((row, position) => {
    const hash = contentHash({ position, data: row.data, columns: row.columns });
    nextHashes[row.id] = hash;
    if (prev[row.id] !== hash) upserts.push({ row, position, hash });
  });
  const deletes = Object.keys(prev).filter((id) => !(id in nextHashes));
  return { upserts, deletes, nextHashes };
}

// ---------------------------------------------------------------------------
// Imagens: data URL <-> Storage
// ---------------------------------------------------------------------------
function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

export function dataUrlToBytes(dataUrl: string): { mimeType: string; bytes: Uint8Array<ArrayBuffer> } | null {
  const m = /^data:([^;,]*)?(;base64)?,/.exec(dataUrl);
  if (!m) return null;
  const payload = dataUrl.slice(m[0].length);
  const bytes = m[2] ? base64ToBytes(payload) : new TextEncoder().encode(decodeURIComponent(payload));
  return { mimeType: (m[1] || 'application/octet-stream').toLowerCase(), bytes };
}

async function sha256Hex(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export interface SyncContext {
  supabase: SupabaseClient;
  userId: string;
  storage: KeyValueStorage;
  /** Cache data URL -> referência storage:// (evita reenviar a mesma imagem). */
  mediaCache?: Map<string, string>;
  onProgress?: (message: string) => void;
}

export interface SyncReport {
  upserted: Record<string, number>;
  deleted: Record<string, number>;
  mediaUploaded: number;
  mediaReused: number;
  warnings: string[];
  /** Tabelas opcionais que ainda não existem no projeto (SQL por correr). */
  missingTables: MigrationTable[];
}

function emptyReport(): SyncReport {
  return { upserted: {}, deleted: {}, mediaUploaded: 0, mediaReused: 0, warnings: [], missingTables: [] };
}

/** Envia uma imagem (se ainda não existir) e devolve a referência storage://. */
async function uploadDataUrl(
  ctx: SyncContext,
  dataUrl: string,
  source: { table: MigrationTable; rowId: string; path: (string | number)[] },
  report: SyncReport
): Promise<string | null> {
  const cached = ctx.mediaCache?.get(dataUrl);
  if (cached) {
    report.mediaReused++;
    return cached;
  }
  const decoded = dataUrlToBytes(dataUrl);
  if (!decoded) return null;
  const ext = MIME_EXT[decoded.mimeType];
  if (!ext) {
    report.warnings.push(
      `${source.table}/${source.rowId}: imagem ${decoded.mimeType} não é aceite pelo bucket; fica guardada dentro do registo.`
    );
    return null;
  }
  const sha = await sha256Hex(decoded.bytes);
  const objectPath = `${ctx.userId}/media/${sha}.${ext}`;
  const { error } = await ctx.supabase.storage
    .from(MEDIA_BUCKET)
    .upload(objectPath, new Blob([decoded.bytes], { type: decoded.mimeType }), {
      contentType: decoded.mimeType,
      upsert: false,
    });
  if (error && !/exists|duplicate/i.test(error.message)) {
    throw new Error(`Falha ao enviar imagem (${source.table}/${source.rowId}): ${error.message}`);
  }
  if (error) report.mediaReused++;
  else report.mediaUploaded++;

  const { error: metaError } = await ctx.supabase.from('media_assets').upsert(
    {
      owner_id: ctx.userId,
      bucket: MEDIA_BUCKET,
      object_path: objectPath,
      mime_type: decoded.mimeType,
      size_bytes: decoded.bytes.length,
      sha256: sha,
      source_table: source.table,
      source_row_id: source.rowId,
      json_path: source.path.join('/'),
    },
    { onConflict: 'owner_id,object_path', ignoreDuplicates: true }
  );
  if (metaError) report.warnings.push(`media_assets: ${metaError.message}`);

  const ref = STORAGE_REF_PREFIX + objectPath;
  ctx.mediaCache?.set(dataUrl, ref);
  return ref;
}

/** Cópia do registo com as imagens base64 trocadas por referências do Storage. */
async function externalizeMedia(
  ctx: SyncContext,
  table: MigrationTable,
  row: PlannedRow,
  report: SyncReport
): Promise<unknown> {
  let data = row.data;
  for (const found of findDataUrls(row.data)) {
    const ref = await uploadDataUrl(ctx, found.value, { table, rowId: row.id, path: found.path }, report);
    if (ref) data = setAtPath(data, found.path, ref);
  }
  return data;
}

// ---------------------------------------------------------------------------
// Envio (dupla escrita e migração)
// ---------------------------------------------------------------------------
let positionColumnSupported: boolean | null = null;

function isMissingPositionColumn(message: string): boolean {
  return /position/i.test(message) && /(column|schema cache)/i.test(message);
}

async function upsertChunk(ctx: SyncContext, table: MigrationTable, payload: Record<string, unknown>[]): Promise<void> {
  const onConflict = table === 'workspace_state' ? 'owner_id,key' : 'owner_id,id';
  const send = (rows: Record<string, unknown>[]) => ctx.supabase.from(table).upsert(rows, { onConflict });

  if (positionColumnSupported === false || table === 'workspace_state') {
    const { error } = await send(payload.map(({ position: _p, ...rest }) => rest));
    if (error) throw new Error(`${table}: ${error.message}`);
    return;
  }
  const { error } = await send(payload);
  if (!error) {
    positionColumnSupported = true;
    return;
  }
  if (isMissingPositionColumn(error.message)) {
    positionColumnSupported = false;
    const retry = await send(payload.map(({ position: _p, ...rest }) => rest));
    if (retry.error) throw new Error(`${table}: ${retry.error.message}`);
    return;
  }
  throw new Error(`${table}: ${error.message}`);
}

/**
 * Sincroniza o estado local atual com a nuvem.
 * Envia só o que mudou desde a última sincronização deste dispositivo.
 */
export async function pushLocalToCloud(ctx: SyncContext): Promise<SyncReport> {
  const report = emptyReport();
  const snapshot = await createLocalSnapshot(ctx.storage);
  const plan = planMigration(snapshot);
  report.warnings.push(...plan.warnings, ...plan.parseErrors.map((e) => `${e.key}: ${e.error}`));

  const manifest = readManifest(ctx.storage, ctx.userId);

  for (const table of TABLE_ORDER) {
    try {
      await pushTable(ctx, table, plan, manifest, report);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (OPTIONAL_TABLES.has(table) && isMissingTableError(message)) {
        report.missingTables.push(table);
        report.warnings.push(`${table}: a tabela ainda não existe no projeto; estes dados ficam só neste dispositivo.`);
        continue;
      }
      throw err;
    }
  }
  return report;
}

async function pushTable(
  ctx: SyncContext,
  table: MigrationTable,
  plan: ReturnType<typeof planMigration>,
  manifest: SyncManifest,
  report: SyncReport
): Promise<void> {
  {
    const rows = plan.rows[table];
    // Chave ilegível: não apagar nada da nuvem com base nela.
    const sourceKeyBroken =
      table !== 'workspace_state' &&
      plan.parseErrors.some((e) => e.key === LIST_TABLE_TO_KEY[table as keyof typeof LIST_TABLE_TO_KEY]);
    const diff = diffTable(rows, manifest.tables[table]);
    if (sourceKeyBroken) diff.deletes = [];

    if (diff.upserts.length) ctx.onProgress?.(`A enviar ${diff.upserts.length} registo(s) de ${table}…`);
    const payload: Record<string, unknown>[] = [];
    for (const { row, position } of diff.upserts) {
      const data = await externalizeMedia(ctx, table, row, report);
      payload.push(
        table === 'workspace_state'
          ? { owner_id: ctx.userId, key: row.id, data }
          : { owner_id: ctx.userId, id: row.id, ...row.columns, position, data }
      );
    }
    for (let i = 0; i < payload.length; i += 25) {
      await upsertChunk(ctx, table, payload.slice(i, i + 25));
    }
    report.upserted[table] = payload.length;

    if (diff.deletes.length) {
      const column = table === 'workspace_state' ? 'key' : 'id';
      const { error } = await ctx.supabase
        .from(table)
        .delete()
        .eq('owner_id', ctx.userId)
        .in(column, diff.deletes);
      if (error) throw new Error(`${table} (apagar): ${error.message}`);
    }
    report.deleted[table] = diff.deletes.length;

    // Atualiza o manifesto tabela a tabela: se algo falhar a meio, retoma daqui.
    manifest.tables[table] = sourceKeyBroken ? { ...manifest.tables[table], ...diff.nextHashes } : diff.nextHashes;
    writeManifest(ctx.storage, manifest);
  }
}

// ---------------------------------------------------------------------------
// Restauro (nuvem -> este dispositivo)
// ---------------------------------------------------------------------------
async function fetchAll(ctx: SyncContext, table: MigrationTable): Promise<Record<string, unknown>[]> {
  const select = table === 'workspace_state' ? 'key,data' : '*';
  const out: Record<string, unknown>[] = [];
  for (let from = 0; ; from += 500) {
    const { data, error } = await ctx.supabase
      .from(table)
      .select(select)
      .eq('owner_id', ctx.userId)
      .order('created_at', { ascending: true })
      .range(from, from + 499);
    if (error) throw new Error(`${table}: ${error.message}`);
    out.push(...((data ?? []) as unknown as Record<string, unknown>[]));
    if (!data || data.length < 500) break;
  }
  return out;
}

function findStorageRefs(value: unknown, path: (string | number)[] = []): { path: (string | number)[]; ref: string }[] {
  if (typeof value === 'string') return value.startsWith(STORAGE_REF_PREFIX) ? [{ path, ref: value }] : [];
  if (Array.isArray(value)) return value.flatMap((v, i) => findStorageRefs(v, [...path, i]));
  if (value && typeof value === 'object') return Object.entries(value).flatMap(([k, v]) => findStorageRefs(v, [...path, k]));
  return [];
}

async function internalizeMedia(ctx: SyncContext, data: unknown, cache: Map<string, string>, warnings: string[]): Promise<unknown> {
  let out = data;
  for (const { path, ref } of findStorageRefs(data)) {
    let dataUrl = cache.get(ref);
    if (!dataUrl) {
      const objectPath = ref.slice(STORAGE_REF_PREFIX.length);
      const { data: blob, error } = await ctx.supabase.storage.from(MEDIA_BUCKET).download(objectPath);
      if (error || !blob) {
        warnings.push(`Imagem não encontrada no Storage: ${objectPath}`);
        continue;
      }
      const bytes = new Uint8Array(await blob.arrayBuffer());
      const ext = objectPath.split('.').pop() ?? '';
      const mime = blob.type || Object.entries(MIME_EXT).find(([, e]) => e === ext)?.[0] || 'application/octet-stream';
      dataUrl = `data:${mime};base64,${bytesToBase64(bytes)}`;
      cache.set(ref, dataUrl);
      ctx.mediaCache?.set(dataUrl, ref);
    }
    out = setAtPath(out, path, dataUrl);
  }
  return out;
}

export interface RestoreResult {
  values: Partial<Record<RadarStorageKey, string>>;
  counts: Record<string, number>;
  warnings: string[];
  /** Tabelas opcionais que ainda não existem no projeto. */
  missingTables: MigrationTable[];
}

/** Lê a conta na nuvem e devolve os valores a gravar no localStorage (não grava). */
export async function readCloudState(ctx: SyncContext): Promise<RestoreResult> {
  const warnings: string[] = [];
  const counts: Record<string, number> = {};
  const values: Partial<Record<RadarStorageKey, string>> = {};
  const cache = new Map<string, string>();
  const missingTables: MigrationTable[] = [];

  for (const table of TABLE_ORDER) {
    let rows: Record<string, unknown>[];
    try {
      rows = await fetchAll(ctx, table);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (OPTIONAL_TABLES.has(table) && isMissingTableError(message)) {
        missingTables.push(table);
        continue;
      }
      throw err;
    }
    counts[table] = rows.length;
    if (table === 'workspace_state') {
      for (const row of rows) {
        const storageKey = WORKSPACE_KEY_TO_STORAGE[String(row.key)];
        if (!storageKey) continue;
        values[storageKey] = JSON.stringify(await internalizeMedia(ctx, row.data, cache, warnings));
      }
      continue;
    }
    const ordered = [...rows].sort((a, b) => {
      const pa = typeof a.position === 'number' ? a.position : Number.MAX_SAFE_INTEGER;
      const pb = typeof b.position === 'number' ? b.position : Number.MAX_SAFE_INTEGER;
      return pa - pb;
    });
    const list: unknown[] = [];
    for (const row of ordered) list.push(await internalizeMedia(ctx, row.data, cache, warnings));
    if (rows.length > 0) values[LIST_TABLE_TO_KEY[table as keyof typeof LIST_TABLE_TO_KEY]] = JSON.stringify(list);
  }
  return { values, counts, warnings, missingTables };
}

/**
 * Restaura a conta neste dispositivo.
 * Só sobrescreve chaves que existem na nuvem; as restantes ficam como estão.
 * Depois reconstrói o manifesto para a dupla escrita continuar sem reenvios.
 */
export async function restoreCloudToLocal(ctx: SyncContext): Promise<RestoreResult> {
  const result = await readCloudState(ctx);
  for (const [key, value] of Object.entries(result.values) as [RadarStorageKey, string][]) {
    ctx.storage.setItem(key, value);
  }
  const plan = planMigration(await createLocalSnapshot(ctx.storage));
  const manifest: SyncManifest = { userId: ctx.userId, tables: {} };
  for (const table of TABLE_ORDER) {
    // Tabela inexistente na nuvem: nada foi sincronizado; o envio trata disso quando existir.
    if (result.missingTables.includes(table)) continue;
    manifest.tables[table] = diffTable(plan.rows[table], undefined).nextHashes;
  }
  writeManifest(ctx.storage, manifest);
  ctx.storage.setItem(CLOUD_OWNER_KEY, ctx.userId);
  return result;
}

// ---------------------------------------------------------------------------
// Migração inicial (com registo em migration_runs e verificação)
// ---------------------------------------------------------------------------
export function localHasRadarData(storage: KeyValueStorage): boolean {
  return ALL_RADAR_STORAGE_KEYS.some((k) => storage.getItem(k) !== null);
}

export async function getMigrationStatus(ctx: SyncContext): Promise<'completed' | 'none'> {
  const { data, error } = await ctx.supabase
    .from('migration_runs')
    .select('id')
    .eq('owner_id', ctx.userId)
    .eq('status', 'completed')
    .limit(1);
  if (error) throw new Error(`migration_runs: ${error.message}`);
  return data && data.length > 0 ? 'completed' : 'none';
}

export interface MigrationOutcome {
  report: SyncReport;
  verified: boolean;
  mismatches: string[];
}

/**
 * Migração completa: exige uma cópia de segurança já criada (snapshot).
 * Envia tudo, relê da nuvem e compara com o local antes de a dar por concluída.
 */
export async function runInitialMigration(ctx: SyncContext, backup: LocalSnapshot): Promise<MigrationOutcome> {
  const { data: run, error: runError } = await ctx.supabase
    .from('migration_runs')
    .insert({ owner_id: ctx.userId, snapshot_sha256: backup.checksum, status: 'started' })
    .select('id')
    .single();
  if (runError || !run) throw new Error(`migration_runs: ${runError?.message ?? 'sem id'}`);

  try {
    // Manifesto vazio: envia tudo, nunca apaga nada na primeira vez.
    writeManifest(ctx.storage, { userId: ctx.userId, tables: {} });
    const report = await pushLocalToCloud(ctx);

    ctx.onProgress?.('A verificar os dados na nuvem…');
    const cloud = await readCloudState(ctx);
    const mismatches: string[] = [];
    // Chaves cujas tabelas ainda não existem: ficam só locais (e na cópia de segurança).
    const notInCloud = new Set<string>(
      [...report.missingTables, ...cloud.missingTables].map((t) => LIST_TABLE_TO_KEY[t as keyof typeof LIST_TABLE_TO_KEY])
    );
    for (const key of ALL_RADAR_STORAGE_KEYS) {
      if (notInCloud.has(key)) continue;
      const local = ctx.storage.getItem(key);
      if (local === null) continue;
      let localParsed: unknown;
      try {
        localParsed = JSON.parse(local);
      } catch {
        continue; // JSON ilegível já reportado; fica na cópia de segurança
      }
      const cloudValue = cloud.values[key];
      const isEmptyList = Array.isArray(localParsed) && localParsed.length === 0;
      if (cloudValue === undefined && isEmptyList) continue;
      if (cloudValue === undefined || contentHash(localParsed) !== contentHash(JSON.parse(cloudValue))) {
        mismatches.push(key);
      }
    }
    const verified = mismatches.length === 0;
    await ctx.supabase
      .from('migration_runs')
      .update({
        status: verified ? 'completed' : 'failed',
        counts: cloud.counts,
        warnings: [...report.warnings, ...cloud.warnings],
        error: verified ? null : `Diferenças em: ${mismatches.join(', ')}`,
        finished_at: new Date().toISOString(),
      })
      .eq('id', run.id);
    if (verified) ctx.storage.setItem(CLOUD_OWNER_KEY, ctx.userId);
    return { report, verified, mismatches };
  } catch (err) {
    await ctx.supabase
      .from('migration_runs')
      .update({ status: 'failed', error: err instanceof Error ? err.message : String(err), finished_at: new Date().toISOString() })
      .eq('id', run.id);
    throw err;
  }
}
