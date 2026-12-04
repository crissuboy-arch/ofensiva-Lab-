/**
 * Planeamento (dry-run) da migração localStorage -> Supabase.
 *
 * Função pura: recebe uma LocalSnapshot e devolve as linhas que seriam
 * inseridas em cada tabela + a lista de imagens/ficheiros (data URLs) que
 * teriam de ir para o Storage. Não faz chamadas de rede nem altera nada.
 *
 * Garantias de "sem perda":
 *  - o registo completo vai SEMPRE em `data` (jsonb), tal como está hoje;
 *  - ids em falta ou duplicados recebem um id novo, e o original fica em `data`;
 *  - referências para registos inexistentes ficam a null na coluna relacional
 *    (para não violar FKs), mas mantêm-se dentro de `data`;
 *  - JSON ilegível é reportado em parseErrors e continua na cópia de segurança.
 */
import { LocalSnapshot, RADAR_STORAGE_KEYS, RadarStorageKey } from './localSnapshot';

export type MigrationTable =
  | 'products'
  | 'built_offers'
  | 'sales_pages'
  | 'creative_briefs'
  | 'creatives'
  | 'deliverables'
  | 'mined_offers'
  | 'mining_history'
  | 'workspace_state';

export interface PlannedRow {
  id: string;
  /** Colunas relacionais/indexadas extraídas do registo. */
  columns: Record<string, string | number | boolean | null>;
  /** Registo original completo. */
  data: unknown;
}

export interface MediaRef {
  table: MigrationTable;
  rowId: string;
  /** Caminho JSON dentro de `data` (ex.: ['visualAssets', 0, 'imageUrl']). */
  path: (string | number)[];
  mimeType: string;
  approxBytes: number;
}

export interface MigrationPlan {
  rows: Record<MigrationTable, PlannedRow[]>;
  media: MediaRef[];
  warnings: string[];
  parseErrors: { key: RadarStorageKey; error: string }[];
  totals: { rows: number; media: number; mediaBytes: number };
}

type AnyRecord = Record<string, unknown>;

const WORKSPACE_KEYS: Partial<Record<RadarStorageKey, string>> = {
  [RADAR_STORAGE_KEYS.offerBuilderDraft]: 'offer_builder_draft',
  [RADAR_STORAGE_KEYS.conceptionWorkspace]: 'conception_workspace',
  [RADAR_STORAGE_KEYS.seasonalIdeaForm]: 'seasonal_idea_form',
};

const DATA_URL_RE = /^data:([^;,]*)?(;base64)?,/;

function str(v: unknown): string | null {
  return typeof v === 'string' && v.length > 0 ? v : null;
}

/** Lê o tamanho aproximado de um data URL (base64 ou texto). */
export function describeDataUrl(value: string): { mimeType: string; approxBytes: number } | null {
  const m = DATA_URL_RE.exec(value);
  if (!m) return null;
  const payload = value.slice(m[0].length);
  const approxBytes = m[2]
    ? Math.floor((payload.length * 3) / 4) - (payload.endsWith('==') ? 2 : payload.endsWith('=') ? 1 : 0)
    : payload.length;
  return { mimeType: m[1] || 'text/plain', approxBytes };
}

/** Percorre qualquer JSON e encontra todas as strings data:... */
export function findDataUrls(value: unknown, path: (string | number)[] = []): { path: (string | number)[]; value: string }[] {
  if (typeof value === 'string') return DATA_URL_RE.test(value) ? [{ path, value }] : [];
  if (Array.isArray(value)) return value.flatMap((item, i) => findDataUrls(item, [...path, i]));
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([k, v]) => findDataUrls(v, [...path, k]));
  }
  return [];
}

/** Devolve uma cópia com o valor substituído no caminho indicado (imutável). */
export function setAtPath<T>(root: T, path: (string | number)[], newValue: unknown): T {
  if (path.length === 0) return newValue as T;
  const [head, ...rest] = path;
  if (Array.isArray(root)) {
    const copy = root.slice();
    copy[head as number] = setAtPath(copy[head as number], rest, newValue);
    return copy as T;
  }
  const obj = (root ?? {}) as AnyRecord;
  return { ...obj, [head]: setAtPath(obj[head as string], rest, newValue) } as T;
}

function emptyRows(): Record<MigrationTable, PlannedRow[]> {
  return {
    products: [],
    built_offers: [],
    sales_pages: [],
    creative_briefs: [],
    creatives: [],
    deliverables: [],
    mined_offers: [],
    mining_history: [],
    workspace_state: [],
  };
}

function parseList(
  snapshot: LocalSnapshot,
  key: RadarStorageKey,
  plan: MigrationPlan
): AnyRecord[] {
  const raw = snapshot.entries[key];
  if (raw === null || raw === undefined) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    plan.parseErrors.push({ key, error: err instanceof Error ? err.message : String(err) });
    return [];
  }
  if (!Array.isArray(parsed)) {
    plan.parseErrors.push({ key, error: 'Esperava-se uma lista (array).' });
    return [];
  }
  return parsed.filter((item, i) => {
    const ok = item && typeof item === 'object' && !Array.isArray(item);
    if (!ok) plan.warnings.push(`${key}[${i}] não é um objeto e foi ignorado (continua na cópia de segurança).`);
    return ok;
  }) as AnyRecord[];
}

function assignIds(key: RadarStorageKey, items: AnyRecord[], plan: MigrationPlan): { id: string; item: AnyRecord }[] {
  const seen = new Set<string>();
  return items.map((item, i) => {
    let id = str(item.id) ?? `legacy-${key}-${i}`;
    if (!str(item.id)) plan.warnings.push(`${key}[${i}] sem id: atribuído "${id}".`);
    if (seen.has(id)) {
      const newId = `${id}-dup-${i}`;
      plan.warnings.push(`${key}[${i}] id duplicado "${id}": atribuído "${newId}".`);
      id = newId;
    }
    seen.add(id);
    return { id, item };
  });
}

function ref(
  value: unknown,
  existing: Set<string>,
  label: string,
  plan: MigrationPlan
): string | null {
  const id = str(value);
  if (!id) return null;
  if (existing.has(id)) return id;
  plan.warnings.push(`${label} aponta para "${id}", que não existe; coluna fica a null (valor preservado em data).`);
  return null;
}

export function planMigration(snapshot: LocalSnapshot): MigrationPlan {
  const plan: MigrationPlan = {
    rows: emptyRows(),
    media: [],
    warnings: [],
    parseErrors: [],
    totals: { rows: 0, media: 0, mediaBytes: 0 },
  };
  const K = RADAR_STORAGE_KEYS;

  const products = assignIds(K.productsHub, parseList(snapshot, K.productsHub, plan), plan);
  const offers = assignIds(K.builtOffers, parseList(snapshot, K.builtOffers, plan), plan);
  const pages = assignIds(K.salesPages, parseList(snapshot, K.salesPages, plan), plan);
  const briefs = assignIds(K.creativeBriefs, parseList(snapshot, K.creativeBriefs, plan), plan);
  const creatives = assignIds(K.creatives, parseList(snapshot, K.creatives, plan), plan);
  const deliverables = assignIds(K.deliverables, parseList(snapshot, K.deliverables, plan), plan);
  const minedOffers = assignIds(K.minedOffers, parseList(snapshot, K.minedOffers, plan), plan);
  const miningHistory = assignIds(K.miningHistory, parseList(snapshot, K.miningHistory, plan), plan);

  const productIds = new Set(products.map((p) => p.id));
  const pageIds = new Set(pages.map((p) => p.id));

  plan.rows.products = products.map(({ id, item }) => ({
    id,
    columns: {
      name: str(item.name) ?? '',
      linked_offer_id: str(item.linkedOfferId),
      is_demo: item.isDemoExample === true,
    },
    data: item,
  }));

  plan.rows.built_offers = offers.map(({ id, item }) => ({
    id,
    columns: {
      name: str(item.name) ?? '',
      status: str(item.status),
      is_demo: item.isDemoExample === true,
    },
    data: item,
  }));

  plan.rows.sales_pages = pages.map(({ id, item }) => ({
    id,
    columns: {
      product_id: ref(item.productId, productIds, `sales_pages/${id}.productId`, plan),
      slug: str(item.slug),
      status: str(item.status),
    },
    data: item,
  }));

  plan.rows.creative_briefs = briefs.map(({ id, item }) => ({
    id,
    columns: {
      product_id: ref(item.productId, productIds, `creative_briefs/${id}.productId`, plan),
      sales_page_id: ref(item.salesPageId, pageIds, `creative_briefs/${id}.salesPageId`, plan),
    },
    data: item,
  }));

  plan.rows.creatives = creatives.map(({ id, item }) => ({
    id,
    columns: {
      product_id: ref(item.productId, productIds, `creatives/${id}.productId`, plan),
      sales_page_id: ref(item.salesPageId, pageIds, `creatives/${id}.salesPageId`, plan),
      project_id: str(item.projectId),
      status: str(item.status),
    },
    data: item,
  }));

  plan.rows.deliverables = deliverables.map(({ id, item }) => ({
    id,
    columns: {
      product_id: ref(item.productId, productIds, `deliverables/${id}.productId`, plan),
      project_id: str(item.projectId),
    },
    data: item,
  }));

  plan.rows.mined_offers = minedOffers.map(({ id, item }) => {
    const analysis = item.realAnalysis as AnyRecord | undefined;
    return {
      id,
      columns: {
        title: str(item.title) ?? '',
        source_url: str(item.url),
        is_fictional_demo: item.isFictionalDemo !== false,
        is_watched: item.isWatched === true,
        ai_provider: str(analysis?.aiProvider),
      },
      data: item,
    };
  });

  plan.rows.mining_history = miningHistory.map(({ id, item }) => ({
    id,
    columns: {
      entry_type: str(item.type),
      query: str(item.query),
      mode_label: str(item.modeLabel),
      offer_id: str(item.offerId),
    },
    data: item,
  }));

  for (const [storageKey, workspaceKey] of Object.entries(WORKSPACE_KEYS) as [RadarStorageKey, string][]) {
    const raw = snapshot.entries[storageKey];
    if (raw === null || raw === undefined) continue;
    try {
      plan.rows.workspace_state.push({ id: workspaceKey, columns: {}, data: JSON.parse(raw) });
    } catch (err) {
      plan.parseErrors.push({ key: storageKey, error: err instanceof Error ? err.message : String(err) });
    }
  }

  for (const [table, rows] of Object.entries(plan.rows) as [MigrationTable, PlannedRow[]][]) {
    for (const row of rows) {
      for (const found of findDataUrls(row.data)) {
        const info = describeDataUrl(found.value);
        if (!info) continue;
        plan.media.push({ table, rowId: row.id, path: found.path, ...info });
      }
    }
    plan.totals.rows += rows.length;
  }
  plan.totals.media = plan.media.length;
  plan.totals.mediaBytes = plan.media.reduce((sum, m) => sum + m.approxBytes, 0);
  return plan;
}
