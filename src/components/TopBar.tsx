import React, { useMemo, useRef, useState, useEffect } from 'react';
import { NAV_ITEMS, OPERATOR_AVATAR_URL, REGION_CONFIG } from '../data/radarData';
import {
  AppNotification,
  NavSectionId,
  ProductionProject,
  RegionCode,
  WatchedOffer,
} from '../types/radar';
import { ResilientImage } from './ResilientImage';

interface TopBarProps {
  onOpenSidebar: () => void;
  region: RegionCode;
  onChangeRegion: (region: RegionCode) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  offers: WatchedOffer[];
  projects: ProductionProject[];
  notifications: AppNotification[];
  onMarkAllRead: () => void;
  onSelectNotification: (notif: AppNotification) => void;
  onSelectOffer: (offer: WatchedOffer) => void;
  onNavigate: (section: NavSectionId) => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  onOpenSidebar,
  region,
  onChangeRegion,
  searchQuery,
  onSearchChange,
  offers,
  projects,
  notifications,
  onMarkAllRead,
  onSelectNotification,
  onSelectOffer,
  onNavigate,
}) => {
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  const searchRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowSearchDropdown(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setShowNotifications(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setShowProfileMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const unreadCount = notifications.filter((n) => n.unread).length;

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { offers: [], projects: [], modules: [] };
    return {
      offers: offers.filter(
        (o) =>
          o.title.toLowerCase().includes(q) ||
          o.niche.toLowerCase().includes(q) ||
          o.url.toLowerCase().includes(q)
      ),
      projects: projects.filter(
        (p) => p.title.toLowerCase().includes(q) || p.niche.toLowerCase().includes(q)
      ),
      modules: NAV_ITEMS.filter((m) => m.label.toLowerCase().includes(q)),
    };
  }, [searchQuery, offers, projects]);

  const hasResults =
    searchResults.offers.length > 0 ||
    searchResults.projects.length > 0 ||
    searchResults.modules.length > 0;

  return (
    <header className="sticky top-0 z-20 h-16 bg-surface-container-low border-b border-outline-variant px-gutter-md lg:px-page-margin flex items-center justify-between gap-gutter-md">
      <div className="flex items-center gap-gutter-sm flex-1 max-w-xl">
        <button
          type="button"
          onClick={onOpenSidebar}
          aria-label="Abrir menu"
          className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded bg-surface-container border border-outline-variant text-on-surface hover:bg-surface-container-high transition-colors duration-120 shrink-0"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            menu
          </span>
        </button>

        {/* Global Search */}
        <div ref={searchRef} className="relative w-full">
          <label className="relative flex items-center w-full">
            <span className="sr-only">Pesquisa global</span>
            <span
              aria-hidden="true"
              className="material-symbols-outlined text-[18px] text-on-surface-variant absolute left-3 pointer-events-none"
            >
              search
            </span>
            <input
              type="search"
              value={searchQuery}
              onFocus={() => setShowSearchDropdown(true)}
              onChange={(e) => {
                onSearchChange(e.target.value);
                setShowSearchDropdown(true);
              }}
              placeholder="Pesquisar ofertas, nichos ou URLs..."
              className="w-full rounded bg-surface-container border border-outline-variant pl-9 pr-3 py-1.5 text-body-md font-body text-on-surface placeholder:text-outline focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
            />
          </label>

          {showSearchDropdown && searchQuery.trim().length > 0 && (
            <div className="absolute left-0 right-0 mt-2 rounded-md bg-surface-container border border-outline-variant shadow-xl z-50 max-h-80 overflow-y-auto p-2 flex flex-col gap-2">
              {!hasResults ? (
                <div className="px-3 py-4 text-center">
                  <p className="font-body text-body-md text-on-surface-variant">
                    Nenhum resultado para &ldquo;{searchQuery}&rdquo;
                  </p>
                </div>
              ) : (
                <>
                  {searchResults.offers.length > 0 && (
                    <div>
                      <p className="px-2 py-1 font-mono text-mono-sm text-on-surface-variant uppercase">
                        Ofertas
                      </p>
                      {searchResults.offers.map((offer) => (
                        <button
                          key={offer.id}
                          type="button"
                          onClick={() => {
                            onSelectOffer(offer);
                            setShowSearchDropdown(false);
                          }}
                          className="w-full flex items-center justify-between gap-2 px-2 py-2 rounded hover:bg-surface-container-high text-left transition-colors"
                        >
                          <div className="min-w-0">
                            <p className="font-title text-title-md text-on-surface truncate">
                              {offer.title}
                            </p>
                            <p className="font-body text-body-md text-on-surface-variant truncate">
                              {offer.niche} · {offer.activeAds} anúncios
                            </p>
                          </div>
                          <span className="font-mono text-mono-sm text-primary shrink-0">
                            {offer.priceDisplay}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {searchResults.projects.length > 0 && (
                    <div>
                      <p className="px-2 py-1 font-mono text-mono-sm text-on-surface-variant uppercase">
                        Projetos em Produção
                      </p>
                      {searchResults.projects.map((proj) => (
                        <button
                          key={proj.id}
                          type="button"
                          onClick={() => {
                            onNavigate(proj.targetSection);
                            setShowSearchDropdown(false);
                          }}
                          className="w-full flex items-center justify-between gap-2 px-2 py-2 rounded hover:bg-surface-container-high text-left transition-colors"
                        >
                          <div className="min-w-0">
                            <p className="font-title text-title-md text-on-surface truncate">
                              {proj.title}
                            </p>
                            <p className="font-body text-body-md text-on-surface-variant truncate">
                              {proj.stageLabel}
                            </p>
                          </div>
                          <span className="font-mono text-mono-sm text-positive shrink-0">
                            {proj.progress}%
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {searchResults.modules.length > 0 && (
                    <div>
                      <p className="px-2 py-1 font-mono text-mono-sm text-on-surface-variant uppercase">
                        Módulos
                      </p>
                      {searchResults.modules.map((mod) => (
                        <button
                          key={mod.id}
                          type="button"
                          onClick={() => {
                            onNavigate(mod.id);
                            setShowSearchDropdown(false);
                          }}
                          className="w-full flex items-center gap-2 px-2 py-2 rounded hover:bg-surface-container-high text-left transition-colors"
                        >
                          <span className="material-symbols-outlined text-[16px] text-primary">
                            {mod.icon}
                          </span>
                          <span className="font-body text-body-md text-on-surface">{mod.label}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right Controls: Demo Badge, Country/Currency, Notifications, Profile */}
      <div className="flex items-center gap-gutter-sm shrink-0">
        {/* Demo Data Identification */}
        <span
          role="status"
          className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm bg-surface-container border border-outline-variant text-on-surface-variant whitespace-nowrap"
        >
          <span className="font-label text-label-sm">Dados de exemplo</span>
        </span>

        {/* Country & Currency Selector */}
        <div className="relative">
          <label htmlFor="region-select" className="sr-only">
            País e moeda
          </label>
          <select
            id="region-select"
            value={region}
            onChange={(e) => onChangeRegion(e.target.value as RegionCode)}
            className="rounded bg-surface-container border border-outline-variant pl-2.5 pr-7 py-1.5 text-label-lg font-label text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none cursor-pointer"
          >
            {(Object.keys(REGION_CONFIG) as RegionCode[]).map((code) => (
              <option key={code} value={code}>
                {REGION_CONFIG[code].label}
              </option>
            ))}
          </select>
        </div>

        {/* Notifications */}
        <div ref={notifRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setShowNotifications((prev) => !prev);
              setShowProfileMenu(false);
            }}
            aria-label={`Notificações (${unreadCount} novas)`}
            className="relative inline-flex items-center justify-center w-9 h-9 rounded bg-surface-container border border-outline-variant text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors duration-120 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              notifications
            </span>
            {unreadCount > 0 && (
              <span
                aria-hidden="true"
                className="absolute -top-1 -right-1 inline-flex items-center justify-center min-w-4 h-4 px-1 rounded-full bg-primary text-on-primary"
              >
                <span className="font-label text-label-sm tabular-nums leading-none">
                  {unreadCount}
                </span>
              </span>
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-80 rounded-md bg-surface-container border border-outline-variant shadow-xl z-50 overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-outline-variant">
                <span className="font-title text-title-md text-on-surface">Alertas do Radar</span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={onMarkAllRead}
                    className="font-label text-label-sm text-primary hover:underline"
                  >
                    Marcar como lidas
                  </button>
                )}
              </div>
              <div className="divide-y divide-outline-variant max-h-72 overflow-y-auto">
                {notifications.map((notif) => (
                  <button
                    key={notif.id}
                    type="button"
                    onClick={() => {
                      onSelectNotification(notif);
                      setShowNotifications(false);
                    }}
                    className="w-full text-left px-4 py-3 hover:bg-surface-container-high transition-colors flex items-start gap-2.5"
                  >
                    <span
                      className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                        notif.unread ? 'bg-primary' : 'bg-outline'
                      }`}
                    />
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span className="font-label text-label-lg text-on-surface">
                        {notif.title}
                      </span>
                      <span className="font-body text-body-md text-on-surface-variant">
                        {notif.detail}
                      </span>
                      <span className="font-mono text-mono-sm text-outline mt-0.5">{notif.time}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* User Profile */}
        <div ref={profileRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setShowProfileMenu((prev) => !prev);
              setShowNotifications(false);
            }}
            className="flex items-center gap-gutter-sm pl-1 pr-2 py-1 rounded hover:bg-surface-container transition-colors duration-120 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <ResilientImage
              src={OPERATOR_AVATAR_URL}
              alt="Tiago Mendes"
              fallbackIcon="person"
              className="w-8 h-8 rounded-full object-cover border border-outline-variant shrink-0"
            />
            <span className="hidden md:inline font-label text-label-lg text-on-surface whitespace-nowrap">
              Tiago Mendes
            </span>
          </button>

          {showProfileMenu && (
            <div className="absolute right-0 mt-2 w-60 rounded-md bg-surface-container border border-outline-variant shadow-xl z-50 p-2 flex flex-col gap-1">
              <div className="px-3 py-2 border-b border-outline-variant">
                <p className="font-title text-title-md text-on-surface">Tiago Mendes</p>
                <p className="font-mono text-mono-sm text-on-surface-variant">Operador · Plano Pro</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onNavigate('offers');
                  setShowProfileMenu(false);
                }}
                className="flex items-center gap-2 px-3 py-2 rounded text-left font-body text-body-md text-on-surface hover:bg-surface-container-high transition-colors"
              >
                <span className="material-symbols-outlined text-[18px] text-on-surface-variant">
                  inventory_2
                </span>
                <span>Ofertas</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onNavigate('integrations');
                  setShowProfileMenu(false);
                }}
                className="flex items-center gap-2 px-3 py-2 rounded text-left font-body text-body-md text-on-surface hover:bg-surface-container-high transition-colors"
              >
                <span className="material-symbols-outlined text-[18px] text-on-surface-variant">
                  hub
                </span>
                <span>Gerir Integrações</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
