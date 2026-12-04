/**
 * Decisões de sessão e agendamento da dupla escrita (Etapa 3).
 */
import { ALL_RADAR_STORAGE_KEYS, KeyValueStorage, RadarStorageKey } from '../persistence/localSnapshot';
import { CLOUD_OWNER_KEY, SYNC_MANIFEST_KEY, localHasRadarData } from './syncEngine';

export type SessionAction =
  /** Este dispositivo já está ligado a esta conta: só continuar a sincronizar. */
  | 'sync'
  /** A conta tem dados na nuvem e este dispositivo não: restaurar (com cópia antes). */
  | 'restore'
  /** Primeira vez desta conta e há dados locais: propor migração. */
  | 'offer-migration'
  /** Conta nova sem dados locais desta pessoa: começar do zero. */
  | 'fresh-start';

export interface SessionDecision {
  action: SessionAction;
  /** Há dados locais que devem ir para uma cópia de segurança antes de mexer. */
  backupFirst: boolean;
  /** Os dados locais pertencem a outra conta já migrada (não oferecer migrá-los). */
  localBelongsToOtherAccount: boolean;
}

export function decideSessionAction(
  storage: KeyValueStorage,
  userId: string,
  migration: 'completed' | 'none'
): SessionDecision {
  const owner = storage.getItem(CLOUD_OWNER_KEY);
  const hasLocal = localHasRadarData(storage);
  const otherAccount = owner !== null && owner !== userId;

  if (owner === userId) return { action: 'sync', backupFirst: false, localBelongsToOtherAccount: false };
  if (migration === 'completed') {
    return { action: 'restore', backupFirst: hasLocal, localBelongsToOtherAccount: otherAccount };
  }
  if (otherAccount) return { action: 'fresh-start', backupFirst: hasLocal, localBelongsToOtherAccount: true };
  if (hasLocal) return { action: 'offer-migration', backupFirst: true, localBelongsToOtherAccount: false };
  return { action: 'fresh-start', backupFirst: false, localBelongsToOtherAccount: false };
}

/**
 * Remove do dispositivo os dados RADAR de OUTRA conta que já estão na nuvem dela.
 * Só deve ser chamada depois de descarregar a cópia de segurança.
 */
export function clearOtherAccountLocalData(storage: Pick<Storage, 'removeItem'>): void {
  for (const key of ALL_RADAR_STORAGE_KEYS) storage.removeItem(key);
  storage.removeItem(SYNC_MANIFEST_KEY);
  storage.removeItem(CLOUD_OWNER_KEY);
}

// ---------------------------------------------------------------------------
// Observador de escritas no localStorage (sem alterar a App)
// ---------------------------------------------------------------------------
const RADAR_KEYS = new Set<string>(ALL_RADAR_STORAGE_KEYS);

export function installStorageObserver(onRadarWrite: (key: RadarStorageKey) => void): () => void {
  const proto = Storage.prototype;
  const original = proto.setItem;
  proto.setItem = function patchedSetItem(this: Storage, key: string, value: string) {
    original.call(this, key, value);
    if (this === window.localStorage && RADAR_KEYS.has(key)) onRadarWrite(key as RadarStorageKey);
  };
  return () => {
    proto.setItem = original;
  };
}

// ---------------------------------------------------------------------------
// Agendador: junta escritas seguidas e envia uma de cada vez
// ---------------------------------------------------------------------------
export type SyncStatus =
  | { state: 'idle'; lastSyncedAt: Date | null }
  | { state: 'pending' | 'syncing'; lastSyncedAt: Date | null }
  | { state: 'error'; lastSyncedAt: Date | null; message: string }
  | { state: 'offline'; lastSyncedAt: Date | null };

/** Erro de envio que indica sessão expirada ou revogada (e não uma falha de rede). */
export function isSessionLostError(message: string | null | undefined): boolean {
  return !!message && /jwt (expired|is expired)|invalid jwt|invalid refresh token|refresh token not found|session (not found|missing|expired)|auth session missing|401/i.test(message);
}

export class SyncScheduler {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private running = false;
  private again = false;
  private lastSyncedAt: Date | null = null;
  private stopped = false;

  constructor(
    private readonly run: () => Promise<unknown>,
    private readonly onStatus: (status: SyncStatus) => void,
    private readonly delayMs = 2000
  ) {}

  schedule(): void {
    if (this.stopped) return;
    if (this.timer) clearTimeout(this.timer);
    this.onStatus({ state: 'pending', lastSyncedAt: this.lastSyncedAt });
    this.timer = setTimeout(() => void this.flush(), this.delayMs);
  }

  async flush(): Promise<void> {
    if (this.stopped) return;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    if (this.running) {
      this.again = true;
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.onStatus({ state: 'offline', lastSyncedAt: this.lastSyncedAt });
      return;
    }
    this.running = true;
    this.onStatus({ state: 'syncing', lastSyncedAt: this.lastSyncedAt });
    try {
      await this.run();
      this.lastSyncedAt = new Date();
      this.onStatus({ state: 'idle', lastSyncedAt: this.lastSyncedAt });
    } catch (err) {
      this.onStatus({
        state: 'error',
        lastSyncedAt: this.lastSyncedAt,
        message: err instanceof Error ? err.message : String(err),
      });
    } finally {
      this.running = false;
      if (this.again && !this.stopped) {
        this.again = false;
        void this.flush();
      }
    }
  }

  stop(): void {
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
  }
}
