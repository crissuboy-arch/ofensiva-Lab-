import React from 'react';
import { NAV_ITEMS } from '../data/radarData';
import { IntegrationApp, NavSectionId } from '../types/radar';

interface SidebarProps {
  activeSection: NavSectionId;
  onSelectSection: (section: NavSectionId) => void;
  isOpen: boolean;
  onClose: () => void;
  integrations: IntegrationApp[];
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelectSection,
  isOpen,
  onClose,
  integrations,
}) => {
  const connectedNames = integrations
    .filter((i) => i.connected)
    .map((i) => i.name.replace(' & Ad Library', '').replace(' Payments', '').replace(' API', ''));

  const handleNavClick = (id: NavSectionId) => {
    onSelectSection(id);
    onClose();
  };

  return (
    <>
      {/* Mobile Sidebar Backdrop */}
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 bg-surface/80 z-30 lg:hidden"
          aria-hidden="true"
        />
      )}

      {/* Left Navigation Sidebar */}
      <aside
        aria-label="Barra lateral"
        className={`fixed inset-y-0 left-0 z-40 w-64 min-h-screen bg-surface-container-low border-r border-outline-variant flex flex-col justify-between transform transition-transform duration-200 ease-surface-enter shrink-0 lg:translate-x-0 lg:static ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex flex-col gap-gutter-lg p-gutter-md">
          {/* Brand Header */}
          <div className="flex items-center justify-between px-2 pt-1">
            <button
              type="button"
              onClick={() => handleNavClick('overview')}
              className="flex items-center gap-gutter-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
            >
              <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true" className="shrink-0">
                <circle cx="14" cy="14" r="12" stroke="#2E3036" strokeWidth="1.5" />
                <circle cx="14" cy="14" r="7.5" stroke="#5D5E64" strokeWidth="1.25" />
                <line x1="14" y1="14" x2="21.5" y2="6.5" stroke="#FF5A4E" strokeWidth="1.75" strokeLinecap="round" />
                <circle cx="14" cy="14" r="2.25" fill="#F5F5F2" />
                <circle cx="21.5" cy="6.5" r="2" fill="#FF5A4E" />
              </svg>
              <div className="flex flex-col">
                <span className="font-headline text-headline-md text-on-surface tracking-tight leading-none">
                  RADAR
                </span>
                <span className="font-mono text-mono-sm text-on-surface-variant tracking-wider uppercase mt-0.5 whitespace-nowrap">
                  Fábrica de Ofertas IA
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar menu"
              className="lg:hidden inline-flex items-center justify-center w-8 h-8 rounded text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors duration-120"
            >
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                close
              </span>
            </button>
          </div>

          {/* Primary Navigation (12 items) */}
          <nav aria-label="Navegação principal" className="flex flex-col gap-gutter-xs">
            {NAV_ITEMS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full flex items-center gap-gutter-sm px-3 py-2 rounded text-left transition-colors duration-120 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                    isActive
                      ? 'bg-surface-container text-on-surface border border-outline-variant'
                      : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container border border-transparent'
                  }`}
                >
                  <span
                    className={`material-symbols-outlined text-[18px] shrink-0 ${
                      isActive ? 'text-primary' : ''
                    }`}
                    aria-hidden="true"
                  >
                    {item.icon}
                  </span>
                  <span
                    className={`whitespace-nowrap truncate ${
                      isActive ? 'font-label text-label-lg' : 'font-body text-body-md'
                    }`}
                  >
                    {item.label}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer: Integrations Readiness */}
        <div className="p-gutter-md border-t border-outline-variant">
          <button
            type="button"
            onClick={() => handleNavClick('integrations')}
            className="w-full text-left bg-surface-container border border-outline-variant hover:border-outline rounded p-3 flex flex-col gap-gutter-xs transition-colors duration-120 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <div className="flex items-center justify-between">
              <span className="font-label text-label-sm text-on-surface-variant">Integrações</span>
              <span
                className={`inline-block w-2 h-2 rounded-full ${
                  connectedNames.length > 0 ? 'bg-positive' : 'bg-outline'
                }`}
                aria-hidden="true"
              />
            </div>
            <p className="font-body text-body-md text-on-surface truncate">
              {connectedNames.length > 0 ? connectedNames.join(' · ') : 'Nenhuma ligação ativa'}
            </p>
            <span className="font-mono text-mono-sm text-on-surface-variant">Modo demonstração</span>
          </button>
        </div>
      </aside>
    </>
  );
};
