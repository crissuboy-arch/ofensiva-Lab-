/**
 * Raiz com conta (só usada quando VITE_SUPABASE_ENABLED=true).
 *
 * Fluxo: login -> decisão (sincronizar / restaurar / migrar / começar) -> App.
 * A App em si não muda: continua a ler e escrever o localStorage. Este
 * componente prepara o localStorage ANTES de a montar e espelha as escritas.
 */
import type { Session } from '@supabase/supabase-js';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import App from '../../App';
import {
  createLocalSnapshot,
  downloadLocalSnapshot,
  verifyLocalSnapshot,
} from '../../lib/persistence/localSnapshot';
import { planMigration } from '../../lib/persistence/migrationPlan';
import {
  CLOUD_OWNER_KEY,
  SyncContext,
  getMigrationStatus,
  pushLocalToCloud,
  restoreCloudToLocal,
  runInitialMigration,
} from '../../lib/cloud/syncEngine';
import {
  SyncScheduler,
  SyncStatus,
  clearOtherAccountLocalData,
  decideSessionAction,
  installStorageObserver,
  isSessionLostError,
} from '../../lib/cloud/sessionFlow';
import { getSupabaseClient } from '../../lib/supabase/client';
import { CloudBadge } from './CloudBadge';
import { CloudErrorScreen, LoadingScreen, LoginScreen, MigrationScreen, MigrationSummary } from './CloudScreens';

type Phase =
  | { kind: 'loading'; message: string }
  | { kind: 'login' }
  | { kind: 'migrate'; summary: MigrationSummary }
  | { kind: 'error'; message: string }
  | { kind: 'app'; syncing: boolean };

const TABLE_LABELS: Record<string, string> = {
  products: 'Produtos',
  built_offers: 'Ofertas',
  sales_pages: 'Páginas de vendas',
  creative_briefs: 'Briefings',
  creatives: 'Criativos',
  deliverables: 'Entregáveis',
  workspace_state: 'Rascunhos',
};

async function makeBackup(): Promise<Awaited<ReturnType<typeof createLocalSnapshot>>> {
  const snap = await createLocalSnapshot(window.localStorage);
  const check = await verifyLocalSnapshot(JSON.parse(JSON.stringify(snap)));
  if (!check.ok) throw new Error(`A cópia de segurança não passou a verificação: ${check.error}`);
  downloadLocalSnapshot(snap);
  return snap;
}

async function buildSummary(): Promise<MigrationSummary> {
  const plan = planMigration(await createLocalSnapshot(window.localStorage));
  return {
    counts: Object.entries(plan.rows)
      .filter(([, rows]) => rows.length > 0)
      .map(([table, rows]) => ({ label: TABLE_LABELS[table] ?? table, value: rows.length })),
    imageCount: plan.totals.media,
    imageMb: plan.totals.mediaBytes / (1024 * 1024),
    warnings: [...plan.warnings, ...plan.parseErrors.map((e) => `${e.key}: ${e.error}`)],
  };
}

export function CloudRoot() {
  const supabase = getSupabaseClient();
  const [session, setSession] = useState<Session | null>(null);
  const [phase, setPhase] = useState<Phase>({ kind: 'loading', message: 'A verificar a sessão…' });
  const [status, setStatus] = useState<SyncStatus | null>(null);
  const [appKey, setAppKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [migrationError, setMigrationError] = useState<string | null>(null);
  const schedulerRef = useRef<SyncScheduler | null>(null);
  const decidedForUser = useRef<string | null>(null);
  const mediaCache = useRef(new Map<string, string>());

  const ctxFor = useCallback(
    (s: Session): SyncContext => ({
      supabase: supabase!,
      userId: s.user.id,
      storage: window.localStorage,
      mediaCache: mediaCache.current,
      onProgress: setProgress,
    }),
    [supabase]
  );

  const stopSync = useCallback(() => {
    schedulerRef.current?.stop();
    schedulerRef.current = null;
  }, []);

  /** A sessão deixou de existir (expirou, foi revogada ou terminada noutro separador). */
  const handleSessionLost = useCallback(() => {
    decidedForUser.current = null;
    stopSync();
    setStatus(null);
    setSession(null);
    setPhase({ kind: 'login' });
    void supabase?.auth.signOut({ scope: 'local' }).catch(() => undefined);
  }, [supabase, stopSync]);

  /** Confirma no servidor se a sessão ainda é válida; se não for, volta ao ecrã de entrada. */
  const checkSession = useCallback(async () => {
    if (!supabase || (typeof navigator !== 'undefined' && navigator.onLine === false)) return;
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      if (decidedForUser.current) handleSessionLost();
      return;
    }
    const { error } = await supabase.auth.getUser();
    if (error && (error.status === 401 || error.status === 403 || isSessionLostError(error.message))) handleSessionLost();
  }, [supabase, handleSessionLost]);

  const startSync = useCallback(
    (s: Session) => {
      stopSync();
      const scheduler = new SyncScheduler(
        async () => {
          // Sem sessão não se envia nada (e o indicador não pode dizer "guardado").
          const { data } = await supabase!.auth.getSession();
          if (!data.session) throw new Error('Auth session missing');
          return pushLocalToCloud(ctxFor(s));
        },
        (next) => {
          setStatus(next);
          if (next.state === 'error' && isSessionLostError(next.message)) void checkSession();
        }
      );
      schedulerRef.current = scheduler;
      setStatus({ state: 'idle', lastSyncedAt: null });
      void scheduler.flush(); // envia o que tiver mudado enquanto a app esteve fechada
    },
    [ctxFor, stopSync, supabase, checkSession]
  );

  /** Decide o que fazer para a conta que acabou de entrar. */
  const enterAccount = useCallback(
    async (s: Session) => {
      setPhase({ kind: 'loading', message: 'A preparar a sua conta…' });
      try {
        const ctx = ctxFor(s);
        const decision = decideSessionAction(window.localStorage, s.user.id, await getMigrationStatus(ctx));

        if (decision.action === 'offer-migration') {
          setPhase({ kind: 'migrate', summary: await buildSummary() });
          return;
        }
        if (decision.backupFirst) {
          setPhase({ kind: 'loading', message: 'A guardar uma cópia de segurança deste navegador…' });
          await makeBackup();
        }
        if (decision.action === 'restore') {
          setPhase({ kind: 'loading', message: 'A carregar os dados da sua conta…' });
          // Não misturar dados de outra conta com os desta (já estão na nuvem dela e na cópia).
          if (decision.localBelongsToOtherAccount) clearOtherAccountLocalData(window.localStorage);
          await restoreCloudToLocal(ctx);
        }
        if (decision.action === 'fresh-start') {
          if (decision.localBelongsToOtherAccount) clearOtherAccountLocalData(window.localStorage);
          const empty = await createLocalSnapshot(window.localStorage);
          await runInitialMigration(ctx, empty);
          window.localStorage.setItem(CLOUD_OWNER_KEY, s.user.id);
        }
        setAppKey((k) => k + 1);
        setPhase({ kind: 'app', syncing: true });
        startSync(s);
      } catch (err) {
        setPhase({ kind: 'error', message: err instanceof Error ? err.message : String(err) });
      }
    },
    [ctxFor, startSync]
  );

  // Sessão inicial + alterações de sessão
  useEffect(() => {
    if (!supabase) return;
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      if (!data.session) setPhase({ kind: 'login' });
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      if (!s) {
        decidedForUser.current = null;
        stopSync();
        setStatus(null);
        setPhase({ kind: 'login' });
      }
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [supabase, stopSync]);

  useEffect(() => {
    if (session && decidedForUser.current !== session.user.id) {
      decidedForUser.current = session.user.id;
      void enterAccount(session);
    }
  }, [session, enterAccount]);

  // Dupla escrita: cada escrita RADAR no localStorage agenda um envio.
  useEffect(() => {
    const uninstall = installStorageObserver(() => schedulerRef.current?.schedule());
    const flush = () => void schedulerRef.current?.flush();
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
      else void checkSession();
    };
    // Sessão terminada noutro separador: as chaves sb-* do Supabase desaparecem do localStorage.
    const onStorage = (e: StorageEvent) => {
      if (e.key === null || (e.key.startsWith('sb-') && e.newValue === null)) void checkSession();
    };
    window.addEventListener('online', flush);
    window.addEventListener('focus', checkSession);
    window.addEventListener('storage', onStorage);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      uninstall();
      window.removeEventListener('online', flush);
      window.removeEventListener('focus', checkSession);
      window.removeEventListener('storage', onStorage);
      document.removeEventListener('visibilitychange', onVisibility);
      stopSync();
    };
  }, [stopSync, checkSession]);

  if (!supabase) return <App />;

  const logout = async () => {
    await schedulerRef.current?.flush();
    // 'local': termina só esta sessão; as de outros separadores ou dispositivos continuam válidas.
    await supabase.auth.signOut({ scope: 'local' });
  };

  const migrate = async () => {
    if (!session) return;
    setBusy(true);
    setMigrationError(null);
    try {
      setProgress('A guardar a cópia de segurança…');
      const backup = await makeBackup();
      const outcome = await runInitialMigration(ctxFor(session), backup);
      if (!outcome.verified) {
        throw new Error(
          `A verificação encontrou diferenças em: ${outcome.mismatches.join(', ')}. Os seus dados locais estão intactos.`
        );
      }
      setAppKey((k) => k + 1);
      setPhase({ kind: 'app', syncing: true });
      startSync(session);
    } catch (err) {
      setMigrationError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  switch (phase.kind) {
    case 'loading':
      return <LoadingScreen message={phase.message} />;
    case 'login':
      return (
        <LoginScreen
          onLogin={async (email, password) => {
            const { error } = await supabase.auth.signInWithPassword({ email, password });
            return error?.message ?? null;
          }}
          onSignUp={async (email, password) => {
            const { data, error } = await supabase.auth.signUp({
              email,
              password,
              options: { emailRedirectTo: window.location.origin },
            });
            return { error: error?.message ?? null, needsConfirmation: !error && !data.session };
          }}
          onMagicLink={async (email) => {
            const { error } = await supabase.auth.signInWithOtp({
              email,
              options: { emailRedirectTo: window.location.origin },
            });
            return error?.message ?? null;
          }}
        />
      );
    case 'migrate':
      return (
        <MigrationScreen
          email={session?.user.email ?? ''}
          summary={phase.summary}
          busy={busy}
          progress={progress}
          error={migrationError}
          onMigrate={() => void migrate()}
          onSkip={() => {
            stopSync();
            setStatus(null);
            setPhase({ kind: 'app', syncing: false });
          }}
          onLogout={() => void logout()}
        />
      );
    case 'error':
      return (
        <CloudErrorScreen
          message={phase.message}
          onRetry={() => session && void enterAccount(session)}
          onContinueLocal={() => {
            stopSync();
            setStatus(null);
            setPhase({ kind: 'app', syncing: false });
          }}
          onLogout={() => void logout()}
        />
      );
    case 'app':
      return (
        <>
          <App key={appKey} />
          <CloudBadge
            email={session?.user.email ?? ''}
            status={phase.syncing ? status : null}
            onSyncNow={() => void schedulerRef.current?.flush()}
            onMigrate={async () => {
              if (!session) return;
              setPhase({ kind: 'migrate', summary: await buildSummary() });
            }}
            onBackup={() => void makeBackup().catch((e) => alert(e instanceof Error ? e.message : String(e)))}
            onLogout={() => void logout()}
          />
        </>
      );
  }
}
