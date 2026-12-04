import React, { useEffect, useRef, useState } from 'react';
import type { SyncStatus } from '../../lib/cloud/sessionFlow';

export interface CloudBadgeProps {
  email: string;
  /** null = sessão iniciada mas sem sincronização (o utilizador escolheu "Agora não"). */
  status: SyncStatus | null;
  onSyncNow: () => void;
  onMigrate: () => void;
  onBackup: () => void;
  onLogout: () => void;
}

/** Texto do indicador. Só diz "Guardado na conta" depois de um envio que correu bem. */
export function describeSyncStatus(status: SyncStatus | null): { icon: string; label: string; tone: string } {
  if (!status) return { icon: 'cloud_off', label: 'Só neste dispositivo', tone: 'text-on-surface-variant' };
  switch (status.state) {
    case 'syncing':
    case 'pending':
      return { icon: 'cloud_sync', label: 'A guardar…', tone: 'text-on-surface-variant' };
    case 'error':
      return { icon: 'cloud_alert', label: 'Erro ao guardar', tone: 'text-error' };
    case 'offline':
      return { icon: 'cloud_off', label: 'Sem ligação', tone: 'text-on-surface-variant' };
    default:
      if (!status.lastSyncedAt) return { icon: 'cloud', label: 'Ligado à conta', tone: 'text-on-surface-variant' };
      return { icon: 'cloud_done', label: 'Guardado na conta', tone: 'text-positive' };
  }
}

export function CloudBadge({ email, status, onSyncNow, onMigrate, onBackup, onLogout }: CloudBadgeProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { icon, label, tone } = describeSyncStatus(status);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  const item =
    'w-full text-left px-3 py-2 text-body-md text-on-surface hover:bg-surface-container-high flex items-center gap-gutter-sm';

  return (
    // À direita da barra lateral (w-64) em ecrãs grandes; em ecrãs pequenos a barra está escondida.
    <div ref={ref} className="fixed bottom-4 left-4 lg:left-[272px] z-40">
      {open && (
        <div
          role="menu"
          className="absolute bottom-full left-0 mb-2 w-72 bg-surface-container border border-outline-variant rounded-md shadow-2xl overflow-hidden"
        >
          <div className="px-3 py-2 border-b border-outline-variant">
            <div className="text-body-md text-on-surface truncate">{email}</div>
            {status?.state === 'error' && <div className="text-body-md text-error mt-1 break-words">{status.message}</div>}
            {status?.lastSyncedAt && (
              <div className="text-body-md text-on-surface-variant">
                Última gravação: {status.lastSyncedAt.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })}
              </div>
            )}
          </div>
          {status ? (
            <button role="menuitem" type="button" className={item} onClick={() => { setOpen(false); onSyncNow(); }}>
              <span className="material-symbols-outlined text-[18px]">sync</span> Guardar agora
            </button>
          ) : (
            <button role="menuitem" type="button" className={item} onClick={() => { setOpen(false); onMigrate(); }}>
              <span className="material-symbols-outlined text-[18px]">cloud_upload</span> Copiar dados para a conta
            </button>
          )}
          <button role="menuitem" type="button" className={item} onClick={() => { setOpen(false); onBackup(); }}>
            <span className="material-symbols-outlined text-[18px]">download</span> Descarregar cópia de segurança
          </button>
          <button role="menuitem" type="button" className={item} onClick={() => { setOpen(false); onLogout(); }}>
            <span className="material-symbols-outlined text-[18px]">logout</span> Terminar sessão
          </button>
        </div>
      )}
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1.5 rounded-full bg-surface-container border border-outline-variant px-3 py-1.5 shadow-lg hover:bg-surface-container-high transition-colors"
        title={email}
      >
        <span className={`material-symbols-outlined text-[18px] ${tone}`}>{icon}</span>
        <span className="text-body-md text-on-surface">{label}</span>
      </button>
    </div>
  );
}
