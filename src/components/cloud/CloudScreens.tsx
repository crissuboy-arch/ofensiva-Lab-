import React, { useState } from 'react';

const inputClass =
  'w-full rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none';
const primaryButton =
  'w-full px-4 py-2.5 rounded bg-primary text-on-primary hover:opacity-90 font-label text-label-lg transition-opacity disabled:opacity-60';
const secondaryButton =
  'px-4 py-2 rounded bg-surface-container border border-outline-variant text-on-surface hover:bg-surface-container-high font-label text-label-lg transition-colors disabled:opacity-60';

export function RadarLogo() {
  return (
    <div className="flex items-center gap-gutter-sm">
      <svg width="32" height="32" viewBox="0 0 28 28" fill="none" aria-hidden="true" className="shrink-0">
        <circle cx="14" cy="14" r="12" stroke="#2E3036" strokeWidth="1.5" />
        <circle cx="14" cy="14" r="7.5" stroke="#5D5E64" strokeWidth="1.25" />
        <line x1="14" y1="14" x2="21.5" y2="6.5" stroke="#FF5A4E" strokeWidth="1.75" strokeLinecap="round" />
        <circle cx="14" cy="14" r="2.25" fill="#F5F5F2" />
        <circle cx="21.5" cy="6.5" r="2" fill="#FF5A4E" />
      </svg>
      <div className="flex flex-col">
        <span className="font-headline text-headline-md text-on-surface tracking-tight leading-none">RADAR</span>
        <span className="font-mono text-mono-sm text-on-surface-variant tracking-wider uppercase mt-0.5 whitespace-nowrap">
          Fábrica de Ofertas IA
        </span>
      </div>
    </div>
  );
}

function ScreenShell({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="min-h-screen bg-surface text-on-surface flex items-center justify-center p-gutter-md">
      <div
        className={`w-full ${wide ? 'max-w-xl' : 'max-w-md'} bg-surface-container border border-outline-variant rounded-md shadow-2xl overflow-hidden`}
      >
        <div className="px-gutter-lg pt-gutter-lg pb-gutter-md border-b border-outline-variant bg-surface-container-low">
          <RadarLogo />
        </div>
        <div className="p-gutter-lg flex flex-col gap-gutter-md">{children}</div>
      </div>
    </div>
  );
}

function Notice({ tone, children }: { tone: 'error' | 'info' | 'success'; children: React.ReactNode }) {
  const styles = {
    error: 'bg-error-container text-on-error-container border-error/40',
    info: 'bg-surface-container-low text-on-surface-variant border-outline-variant',
    success: 'bg-positive-container text-on-positive-container border-positive/30',
  }[tone];
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`rounded border px-3 py-2 text-body-md ${styles}`}>
      {children}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Carregamento
// ---------------------------------------------------------------------------
export function LoadingScreen({ message }: { message: string }) {
  return (
    <ScreenShell>
      <div className="flex items-center gap-gutter-sm text-on-surface-variant text-body-md" role="status">
        <span className="material-symbols-outlined animate-spin text-[20px] text-primary">progress_activity</span>
        {message}
      </div>
    </ScreenShell>
  );
}

// ---------------------------------------------------------------------------
// Login / registo / link mágico
// ---------------------------------------------------------------------------
type LoginMode = 'login' | 'signup' | 'magic';

export interface LoginScreenProps {
  onLogin: (email: string, password: string) => Promise<string | null>;
  onSignUp: (email: string, password: string) => Promise<{ error: string | null; needsConfirmation: boolean }>;
  onMagicLink: (email: string) => Promise<string | null>;
  initialError?: string | null;
}

export function LoginScreen({ onLogin, onSignUp, onMagicLink, initialError = null }: LoginScreenProps) {
  const [mode, setMode] = useState<LoginMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [info, setInfo] = useState<string | null>(null);

  const titles: Record<LoginMode, string> = {
    login: 'Entrar na sua conta',
    signup: 'Criar conta',
    magic: 'Entrar com link por e-mail',
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    if (!email.trim()) return setError('Indique o seu e-mail.');
    if (mode !== 'magic' && password.length < 8) return setError('A palavra-passe tem de ter pelo menos 8 caracteres.');
    setBusy(true);
    try {
      if (mode === 'login') {
        const err = await onLogin(email.trim(), password);
        if (err) setError(translateAuthError(err));
      } else if (mode === 'signup') {
        const res = await onSignUp(email.trim(), password);
        if (res.error) setError(translateAuthError(res.error));
        else if (res.needsConfirmation) {
          setInfo('Conta criada. Abra o e-mail de confirmação que enviámos e depois entre aqui.');
          setMode('login');
        }
      } else {
        const err = await onMagicLink(email.trim());
        if (err) setError(translateAuthError(err));
        else setInfo('Enviámos um link de acesso para o seu e-mail.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScreenShell>
      <div className="flex flex-col gap-1">
        <h1 className="font-headline text-headline-lg text-on-surface">{titles[mode]}</h1>
        <p className="text-body-md text-on-surface-variant">
          Os seus produtos, ofertas, páginas e criativos ficam guardados na sua conta e disponíveis em qualquer dispositivo.
        </p>
      </div>

      {error && <Notice tone="error">{error}</Notice>}
      {info && <Notice tone="success">{info}</Notice>}

      <form className="flex flex-col gap-gutter-md" onSubmit={submit} noValidate>
        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-lg text-on-surface">E-mail</span>
          <input
            type="email"
            autoComplete="email"
            className={inputClass}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
        {mode !== 'magic' && (
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-lg text-on-surface">Palavra-passe</span>
            <input
              type="password"
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              className={inputClass}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={8}
              required
            />
          </label>
        )}
        <button type="submit" className={primaryButton} disabled={busy}>
          {busy ? 'Aguarde…' : mode === 'login' ? 'Entrar' : mode === 'signup' ? 'Criar conta' : 'Enviar link'}
        </button>
      </form>

      <div className="flex flex-wrap gap-x-gutter-md gap-y-1 text-body-md">
        {mode !== 'login' && (
          <button type="button" className="text-primary hover:underline" onClick={() => setMode('login')}>
            Já tenho conta
          </button>
        )}
        {mode !== 'signup' && (
          <button type="button" className="text-primary hover:underline" onClick={() => setMode('signup')}>
            Criar conta
          </button>
        )}
        {mode !== 'magic' && (
          <button type="button" className="text-primary hover:underline" onClick={() => setMode('magic')}>
            Entrar com link por e-mail
          </button>
        )}
      </div>
    </ScreenShell>
  );
}

function translateAuthError(message: string): string {
  if (/invalid login credentials/i.test(message)) return 'E-mail ou palavra-passe incorretos.';
  if (/email not confirmed/i.test(message)) return 'Confirme primeiro o seu e-mail com o link que enviámos.';
  if (/already registered|already exists/i.test(message)) return 'Já existe uma conta com este e-mail.';
  if (/rate limit|too many/i.test(message)) return 'Demasiadas tentativas. Aguarde alguns minutos e tente de novo.';
  if (/password/i.test(message) && /(weak|short|least)/i.test(message)) return 'Palavra-passe demasiado fraca.';
  return message;
}

// ---------------------------------------------------------------------------
// Migração dos dados deste navegador para a conta
// ---------------------------------------------------------------------------
export interface MigrationSummary {
  counts: { label: string; value: number }[];
  imageCount: number;
  imageMb: number;
  warnings: string[];
}

export interface MigrationScreenProps {
  email: string;
  summary: MigrationSummary;
  busy: boolean;
  progress: string | null;
  error: string | null;
  onMigrate: () => void;
  onSkip: () => void;
  onLogout: () => void;
}

export function MigrationScreen({ email, summary, busy, progress, error, onMigrate, onSkip, onLogout }: MigrationScreenProps) {
  const total = summary.counts.reduce((s, c) => s + c.value, 0);
  return (
    <ScreenShell wide>
      <div className="flex flex-col gap-1">
        <h1 className="font-headline text-headline-lg text-on-surface">Guardar os seus dados na conta</h1>
        <p className="text-body-md text-on-surface-variant">
          Sessão iniciada como <strong className="text-on-surface">{email}</strong>. Encontrámos dados criados neste navegador.
          Podemos copiá-los para a sua conta.
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-gutter-sm">
        {summary.counts.map((c) => (
          <div key={c.label} className="rounded border border-outline-variant bg-surface-container-low px-3 py-2">
            <div className="font-mono text-title-md text-on-surface">{c.value}</div>
            <div className="text-body-md text-on-surface-variant">{c.label}</div>
          </div>
        ))}
        <div className="rounded border border-outline-variant bg-surface-container-low px-3 py-2">
          <div className="font-mono text-title-md text-on-surface">{summary.imageCount}</div>
          <div className="text-body-md text-on-surface-variant">Imagens ({summary.imageMb.toFixed(1)} MB)</div>
        </div>
      </div>

      <Notice tone="info">
        Antes de copiar, é descarregado um ficheiro de cópia de segurança (.json) com tudo o que está neste navegador.
        Os dados locais não são apagados.
      </Notice>

      {summary.warnings.length > 0 && (
        <details className="text-body-md text-on-surface-variant">
          <summary className="cursor-pointer">{summary.warnings.length} aviso(s) — os dados são preservados</summary>
          <ul className="mt-2 list-disc pl-5 space-y-1">
            {summary.warnings.slice(0, 20).map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </details>
      )}

      {error && <Notice tone="error">{error}</Notice>}
      {busy && progress && (
        <div className="flex items-center gap-gutter-sm text-body-md text-on-surface-variant" role="status">
          <span className="material-symbols-outlined animate-spin text-[18px] text-primary">progress_activity</span>
          {progress}
        </div>
      )}

      <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-gutter-sm pt-1">
        <button type="button" className="text-body-md text-on-surface-variant hover:text-on-surface" onClick={onLogout} disabled={busy}>
          Terminar sessão
        </button>
        <div className="flex flex-col sm:flex-row gap-gutter-sm">
          <button type="button" className={secondaryButton} onClick={onSkip} disabled={busy}>
            Agora não
          </button>
          <button
            type="button"
            className="px-4 py-2 rounded bg-primary text-on-primary hover:opacity-90 font-label text-label-lg transition-opacity disabled:opacity-60"
            onClick={onMigrate}
            disabled={busy}
          >
            {busy ? 'A copiar…' : `Copiar ${total} registo(s) para a conta`}
          </button>
        </div>
      </div>
    </ScreenShell>
  );
}

// ---------------------------------------------------------------------------
// Erro bloqueante (com saída segura para o modo local)
// ---------------------------------------------------------------------------
export function CloudErrorScreen({ message, onRetry, onContinueLocal, onLogout }: {
  message: string;
  onRetry: () => void;
  onContinueLocal: () => void;
  onLogout: () => void;
}) {
  return (
    <ScreenShell>
      <h1 className="font-headline text-headline-lg text-on-surface">Não foi possível ligar à sua conta</h1>
      <Notice tone="error">{message}</Notice>
      <p className="text-body-md text-on-surface-variant">
        Os dados deste navegador continuam intactos. Pode continuar a trabalhar só neste dispositivo.
      </p>
      <div className="flex flex-col sm:flex-row gap-gutter-sm">
        <button type="button" className={secondaryButton} onClick={onLogout}>Terminar sessão</button>
        <button type="button" className={secondaryButton} onClick={onContinueLocal}>Continuar só neste dispositivo</button>
        <button type="button" className="px-4 py-2 rounded bg-primary text-on-primary hover:opacity-90 font-label text-label-lg" onClick={onRetry}>
          Tentar de novo
        </button>
      </div>
    </ScreenShell>
  );
}
