/**
 * Cópia de segurança e recuperação das 9 chaves de localStorage do RADAR.
 *
 * É o mecanismo de recuperação exigido ANTES de qualquer migração:
 *  - createLocalSnapshot: copia o texto bruto de cada chave (sem interpretar),
 *    com checksum SHA-256 para detetar ficheiros corrompidos.
 *  - restoreLocalSnapshot: repõe as chaves; por omissão NÃO sobrescreve
 *    chaves que já tenham conteúdo.
 *
 * Nada aqui apaga dados. Ainda não está ligado a nenhum ecrã.
 */

/** Tem de coincidir com as constantes em src/App.tsx (verificado nos testes). */
export const RADAR_STORAGE_KEYS = {
  seasonalIdeaForm: 'radar_seasonal_idea_form_v1',
  builtOffers: 'radar_built_offers_v1',
  offerBuilderDraft: 'radar_offer_draft_v1',
  conceptionWorkspace: 'radar_conception_workspace_v1',
  productsHub: 'radar_products_hub_v1',
  salesPages: 'radar_sales_pages_v1',
  creativeBriefs: 'radar_creative_briefs_v1',
  creatives: 'radar_creatives_v1',
  deliverables: 'radar_deliverables_v1',
  minedOffers: 'radar_mined_offers_v1',
  miningHistory: 'radar_mining_history_v1',
} as const;

export type RadarStorageKeyName = keyof typeof RADAR_STORAGE_KEYS;
export type RadarStorageKey = (typeof RADAR_STORAGE_KEYS)[RadarStorageKeyName];

export const ALL_RADAR_STORAGE_KEYS: RadarStorageKey[] = Object.values(RADAR_STORAGE_KEYS);

export type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>;

export interface LocalSnapshot {
  format: 'radar-local-snapshot';
  version: 1;
  createdAt: string;
  /** Texto bruto de cada chave; null = chave ausente. */
  entries: Record<RadarStorageKey, string | null>;
  /** SHA-256 (hex) de JSON.stringify(entries). */
  checksum: string;
}

export interface RestoreReport {
  restored: RadarStorageKey[];
  skippedExisting: RadarStorageKey[];
  absentInSnapshot: RadarStorageKey[];
  failed: { key: RadarStorageKey; error: string }[];
}

async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function createLocalSnapshot(
  storage: KeyValueStorage,
  now: Date = new Date()
): Promise<LocalSnapshot> {
  const entries = {} as Record<RadarStorageKey, string | null>;
  for (const key of ALL_RADAR_STORAGE_KEYS) {
    entries[key] = storage.getItem(key);
  }
  return {
    format: 'radar-local-snapshot',
    version: 1,
    createdAt: now.toISOString(),
    entries,
    checksum: await sha256Hex(JSON.stringify(entries)),
  };
}

export async function verifyLocalSnapshot(snapshot: unknown): Promise<{ ok: true; snapshot: LocalSnapshot } | { ok: false; error: string }> {
  if (!snapshot || typeof snapshot !== 'object') return { ok: false, error: 'Ficheiro de cópia inválido.' };
  const s = snapshot as Partial<LocalSnapshot>;
  if (s.format !== 'radar-local-snapshot' || s.version !== 1) {
    return { ok: false, error: 'Formato de cópia desconhecido.' };
  }
  if (!s.entries || typeof s.entries !== 'object' || typeof s.checksum !== 'string') {
    return { ok: false, error: 'Cópia incompleta.' };
  }
  for (const key of Object.keys(s.entries)) {
    if (!(ALL_RADAR_STORAGE_KEYS as string[]).includes(key)) {
      return { ok: false, error: `Chave inesperada na cópia: ${key}` };
    }
  }
  const expected = await sha256Hex(JSON.stringify(s.entries));
  if (expected !== s.checksum) return { ok: false, error: 'Checksum não confere: a cópia foi alterada ou está corrompida.' };
  return { ok: true, snapshot: s as LocalSnapshot };
}

export async function restoreLocalSnapshot(
  snapshot: unknown,
  storage: KeyValueStorage,
  options: { overwrite?: boolean } = {}
): Promise<RestoreReport> {
  const verified = await verifyLocalSnapshot(snapshot);
  if (!verified.ok) throw new Error(verified.error);

  const report: RestoreReport = { restored: [], skippedExisting: [], absentInSnapshot: [], failed: [] };
  for (const key of ALL_RADAR_STORAGE_KEYS) {
    const value = verified.snapshot.entries[key];
    if (value === null || value === undefined) {
      report.absentInSnapshot.push(key);
      continue;
    }
    if (!options.overwrite && storage.getItem(key) !== null) {
      report.skippedExisting.push(key);
      continue;
    }
    try {
      storage.setItem(key, value);
      report.restored.push(key);
    } catch (err) {
      report.failed.push({ key, error: err instanceof Error ? err.message : String(err) });
    }
  }
  return report;
}

/** Só no navegador: descarrega a cópia como ficheiro .json. */
export function downloadLocalSnapshot(snapshot: LocalSnapshot): void {
  const blob = new Blob([JSON.stringify(snapshot)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `radar-backup-${snapshot.createdAt.replace(/[:.]/g, '-')}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
