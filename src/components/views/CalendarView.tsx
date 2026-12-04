import React, { useMemo, useState } from 'react';
import { CountryName, SeasonalOpportunity } from '../../types/radar';

const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

const WEEKDAY_LABELS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

const COUNTRIES: CountryName[] = ['Portugal', 'Brasil', 'Espanha'];

/** Data de hoje no fuso horário do utilizador (AAAA-MM-DD). */
function getTodayIso(): string {
  const now = new Date();
  return formatIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
}

function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function formatIsoDate(year: number, monthIndex: number, day: number): string {
  const mm = String(monthIndex + 1).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

function computeCountdownLabel(isoDate: string): { text: string; isPositive: boolean } {
  const target = parseIsoDate(isoDate);
  const today = parseIsoDate(getTodayIso());
  const diffDays = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return { text: 'Hoje', isPositive: true };
  if (diffDays === 1) return { text: 'Falta 1 dia', isPositive: true };
  if (diffDays > 1) return { text: `Faltam ${diffDays} dias`, isPositive: diffDays <= 30 };
  if (diffDays === -1) return { text: 'Foi ontem', isPositive: false };
  return { text: `Passou há ${Math.abs(diffDays)} dias`, isPositive: false };
}

function formatLongPtDate(isoDate: string): string {
  const d = parseIsoDate(isoDate);
  return `${d.getDate()} de ${MONTH_NAMES[d.getMonth()]} de ${d.getFullYear()}`;
}

interface CalendarViewProps {
  opportunities: SeasonalOpportunity[];
  selectedCountry: CountryName;
  onChangeCountry: (country: CountryName) => void;
  onCreateIdeaFromEvent: (event: SeasonalOpportunity) => void;
  onBuildOfferFromEvent?: (event: SeasonalOpportunity) => void;
  onBackToOverview: () => void;
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  opportunities,
  selectedCountry,
  onChangeCountry,
  onCreateIdeaFromEvent,
  onBuildOfferFromEvent,
  onBackToOverview,
}) => {
  const todayIso = getTodayIso();
  const todayDate = parseIsoDate(todayIso);
  const [viewYear, setViewYear] = useState<number>(() => todayDate.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(() => todayDate.getMonth());
  // Começa no próximo evento deste mês (como antes); sem eventos, no dia de hoje.
  const [selectedIsoDate, setSelectedIsoDate] = useState<string>(() => {
    const monthPrefix = todayIso.slice(0, 7);
    const upcoming = opportunities
      .filter((o) => o.country === selectedCountry && o.isoDate >= todayIso && o.isoDate.startsWith(monthPrefix))
      .map((o) => o.isoDate)
      .sort();
    return upcoming[0] ?? todayIso;
  });

  const countryEvents = useMemo(
    () => opportunities.filter((item) => item.country === selectedCountry),
    [opportunities, selectedCountry]
  );

  const eventsByIso = useMemo(() => {
    const map = new Map<string, SeasonalOpportunity[]>();
    for (const ev of countryEvents) {
      const list = map.get(ev.isoDate) || [];
      list.push(ev);
      map.set(ev.isoDate, list);
    }
    return map;
  }, [countryEvents]);

  const monthEvents = useMemo(() => {
    const prefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`;
    return countryEvents
      .filter((ev) => ev.isoDate.startsWith(prefix))
      .sort((a, b) => a.isoDate.localeCompare(b.isoDate));
  }, [countryEvents, viewYear, viewMonth]);

  // Build calendar grid starting Monday
  const calendarDays = useMemo(() => {
    const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
    const totalDays = new Date(viewYear, viewMonth + 1, 0).getDate();
    // JS getDay(): 0 Sun, 1 Mon ... 6 Sat -> convert to Monday=0..Sunday=6
    const startOffset = (firstDayOfMonth.getDay() + 6) % 7;
    const cells: { day: number | null; iso: string | null }[] = [];

    for (let i = 0; i < startOffset; i++) {
      cells.push({ day: null, iso: null });
    }
    for (let d = 1; d <= totalDays; d++) {
      cells.push({ day: d, iso: formatIsoDate(viewYear, viewMonth, d) });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ day: null, iso: null });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const handleCountrySelect = (country: CountryName) => {
    onChangeCountry(country);
    const prefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`;
    const firstInMonth = opportunities.find(
      (ev) => ev.country === country && ev.isoDate.startsWith(prefix)
    );
    const firstAny = opportunities.find((ev) => ev.country === country);
    if (firstInMonth) {
      setSelectedIsoDate(firstInMonth.isoDate);
    } else if (firstAny) {
      setSelectedIsoDate(firstAny.isoDate);
    }
  };

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleJumpToday = () => {
    const iso = getTodayIso();
    const today = parseIsoDate(iso);
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    setSelectedIsoDate(iso);
  };

  const selectedDayEvents = eventsByIso.get(selectedIsoDate) || [];
  const activeEvent: SeasonalOpportunity | null =
    selectedDayEvents[0] || monthEvents[0] || null;
  const displayEvent = selectedDayEvents[0] || null;

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Header + Back Action + Demo Banner */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs max-w-2xl">
          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              onClick={onBackToOverview}
              className="inline-flex items-center gap-1 font-label text-label-sm text-on-surface-variant hover:text-on-surface transition-colors"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                arrow_back
              </span>
              <span>Visão Geral</span>
            </button>
            <span className="text-outline" aria-hidden="true">
              /
            </span>
            <span className="font-mono text-mono-sm text-on-surface-variant uppercase tracking-wider">
              Planeamento Sazonal · Dados demonstrativos
            </span>
          </div>

          <h1 className="font-headline text-display-lg-mobile lg:text-headline-lg text-on-surface">
            Calendário Sazonal de Oportunidades
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Explore datas comerciais por país e prepare ofertas digitais antes dos picos de procura.
          </p>
        </div>

        {/* Country Selector: Portugal, Brasil, Espanha */}
        <div
          role="group"
          aria-label="Selecionar país"
          className="inline-flex items-center bg-surface-container border border-outline-variant rounded p-1 self-start shrink-0"
        >
          {COUNTRIES.map((country) => (
            <button
              key={country}
              type="button"
              onClick={() => handleCountrySelect(country)}
              className={`px-3.5 py-1.5 rounded-sm font-label text-label-lg whitespace-nowrap transition-colors ${
                selectedCountry === country
                  ? 'bg-primary text-on-primary'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {country}
            </button>
          ))}
        </div>
      </section>

      {/* Demo Identification Strip */}
      <div className="bg-surface-container-low border border-outline-variant rounded-md px-gutter-md py-2.5 flex flex-wrap items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-2 text-on-surface-variant">
          <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
            info
          </span>
          <span className="font-body text-body-md">
            Conjunto de dados demonstrativos para <strong className="text-on-surface">{selectedCountry}</strong>. As janelas comerciais servem como referência editorial e não representam previsões ou vendas confirmadas.
          </span>
        </div>
      </div>

      {/* Main Split: Monthly Calendar (7 cols) + Side Event Detail Panel (5 cols) */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-lg items-start">
        {/* Monthly Calendar Card */}
        <article className="xl:col-span-7 bg-surface-container border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
          {/* Month / Year Navigation Controls */}
          <header className="flex flex-wrap items-center justify-between gap-gutter-md">
            <div className="flex items-center gap-gutter-sm">
              <button
                type="button"
                onClick={handlePrevMonth}
                aria-label="Mês anterior"
                className="w-9 h-9 rounded bg-surface-container-low border border-outline-variant hover:border-outline text-on-surface flex items-center justify-center transition-colors"
              >
                <span className="material-symbols-outlined text-[20px]">chevron_left</span>
              </button>

              <div className="flex items-center gap-gutter-xs">
                <select
                  aria-label="Selecionar mês"
                  value={viewMonth}
                  onChange={(e) => setViewMonth(Number(e.target.value))}
                  className="rounded bg-surface-container-low border border-outline-variant px-2.5 py-1.5 font-headline text-title-md text-on-surface focus:border-primary focus:outline-none cursor-pointer"
                >
                  {MONTH_NAMES.map((name, idx) => (
                    <option key={name} value={idx}>
                      {name}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Selecionar ano"
                  value={viewYear}
                  onChange={(e) => setViewYear(Number(e.target.value))}
                  className="rounded bg-surface-container-low border border-outline-variant px-2.5 py-1.5 font-mono text-mono-md text-on-surface focus:border-primary focus:outline-none cursor-pointer"
                >
                  {Array.from(new Set([todayDate.getFullYear(), todayDate.getFullYear() + 1, todayDate.getFullYear() + 2, viewYear]))
                    .sort((a, b) => a - b)
                    .map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={handleNextMonth}
                aria-label="Mês seguinte"
                className="w-9 h-9 rounded bg-surface-container-low border border-outline-variant hover:border-outline text-on-surface flex items-center justify-center transition-colors"
              >
                <span className="material-symbols-outlined text-[20px]">chevron_right</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleJumpToday}
              className="px-3 py-1.5 rounded bg-surface-container-low border border-outline-variant hover:border-outline font-label text-label-sm text-on-surface transition-colors whitespace-nowrap"
            >
              Hoje ({String(todayDate.getDate()).padStart(2, '0')} {MONTH_NAMES[todayDate.getMonth()].slice(0, 3)})
            </button>
          </header>

          {/* Weekday Headers */}
          <div className="grid grid-cols-7 gap-1.5 text-center">
            {WEEKDAY_LABELS.map((wd) => (
              <div
                key={wd}
                className="py-1.5 font-mono text-mono-sm text-on-surface-variant uppercase"
              >
                {wd}
              </div>
            ))}
          </div>

          {/* Calendar Grid */}
          <div className="grid grid-cols-7 gap-1.5">
            {calendarDays.map((cell, idx) => {
              if (!cell.day || !cell.iso) {
                return (
                  <div
                    key={`empty-${idx}`}
                    className="h-20 sm:h-24 rounded bg-surface-container-low/40 border border-outline-variant/40"
                    aria-hidden="true"
                  />
                );
              }

              const dayEvents = eventsByIso.get(cell.iso) || [];
              const isToday = cell.iso === todayIso;
              const isSelected = cell.iso === selectedIsoDate;
              const hasStrong = dayEvents.some((e) => e.eventType === 'strong');
              const hasNiche = dayEvents.some((e) => e.eventType === 'niche');

              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setSelectedIsoDate(cell.iso!)}
                  aria-label={`${cell.day} de ${MONTH_NAMES[viewMonth]} de ${viewYear}${
                    dayEvents.length > 0 ? `, ${dayEvents[0].title}` : ''
                  }`}
                  className={`h-20 sm:h-24 rounded p-1.5 sm:p-2 flex flex-col justify-between text-left transition-colors border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                    isSelected
                      ? 'bg-surface-container-high border-primary'
                      : isToday
                      ? 'bg-surface-container-low border-on-surface'
                      : dayEvents.length > 0
                      ? 'bg-surface-container-low border-outline hover:border-on-surface-variant'
                      : 'bg-surface-container-low border-outline-variant hover:border-outline'
                  }`}
                >
                  <div className="flex items-center justify-between w-full gap-1">
                    <span
                      className={`font-mono text-mono-sm tabular-nums ${
                        isToday
                          ? 'text-positive font-semibold'
                          : isSelected
                          ? 'text-on-surface'
                          : 'text-on-surface-variant'
                      }`}
                    >
                      {String(cell.day).padStart(2, '0')}
                    </span>

                    <div className="flex items-center gap-1">
                      {isToday && (
                        <span className="hidden sm:inline font-mono text-[10px] text-positive">
                          Hoje
                        </span>
                      )}
                      {hasStrong && (
                        <span
                          className="w-2 h-2 rounded-full bg-primary shrink-0"
                          title="Data forte"
                        />
                      )}
                      {!hasStrong && hasNiche && (
                        <span
                          className="w-2 h-2 rounded-full bg-on-surface shrink-0"
                          title="Data de nicho"
                        />
                      )}
                    </div>
                  </div>

                  {dayEvents.length > 0 && (
                    <div className="w-full">
                      <p
                        className={`font-label text-[11px] leading-tight line-clamp-2 ${
                          hasStrong ? 'text-primary' : 'text-on-surface'
                        }`}
                      >
                        {dayEvents[0].title}
                      </p>
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Visual Legend */}
          <footer className="pt-gutter-md border-t border-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
            <div className="flex flex-wrap items-center gap-gutter-md">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-primary inline-block" aria-hidden="true" />
                <span className="font-body text-body-md text-on-surface-variant">Data forte</span>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className="w-2.5 h-2.5 rounded-full bg-on-surface inline-block"
                  aria-hidden="true"
                />
                <span className="font-body text-body-md text-on-surface-variant">
                  Data de nicho
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className="w-2.5 h-2.5 rounded-sm border border-on-surface inline-block"
                  aria-hidden="true"
                />
                <span className="font-body text-body-md text-on-surface-variant">
                  Dia atual ({todayIso.split('-').reverse().join('/')})
                </span>
              </div>
            </div>

            <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
              {monthEvents.length} {monthEvents.length === 1 ? 'evento' : 'eventos'} neste mês
            </span>
          </footer>
        </article>

        {/* Side Detail Panel (5 cols) */}
        <aside
          aria-label="Detalhes da data selecionada"
          className="xl:col-span-5 bg-surface-container border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md"
        >
          {displayEvent ? (
            (() => {
              const countdown = computeCountdownLabel(displayEvent.isoDate);
              return (
                <>
                  <header className="flex flex-col gap-gutter-xs pb-gutter-md border-b border-outline-variant">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`font-label text-label-sm px-2 py-0.5 rounded-sm ${
                          displayEvent.eventType === 'strong'
                            ? 'bg-primary-container text-on-primary-container'
                            : 'bg-surface-container-high text-on-surface-variant'
                        }`}
                      >
                        {displayEvent.eventType === 'strong' ? 'Data forte' : 'Data de nicho'} ·{' '}
                        {displayEvent.country}
                      </span>

                      <span
                        className={`font-mono text-mono-sm px-2 py-0.5 rounded-sm tabular-nums ${
                          countdown.isPositive
                            ? 'bg-positive-container text-positive'
                            : 'bg-surface-container-high text-on-surface-variant'
                        }`}
                      >
                        {countdown.text}
                      </span>
                    </div>

                    <h2 className="font-headline text-headline-lg text-on-surface mt-1">
                      {displayEvent.title}
                    </h2>
                    <p className="font-mono text-mono-sm text-on-surface-variant">
                      {formatLongPtDate(displayEvent.isoDate)} · Dados demonstrativos
                    </p>
                  </header>

                  {/* Nichos relacionados */}
                  <div className="flex flex-col gap-1.5">
                    <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                      Nichos potencialmente relacionados
                    </span>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-body-md text-on-surface">
                      <span>{displayEvent.suggestedNiche}</span>
                      {displayEvent.relatedNiches.map((niche, idx) => (
                        <React.Fragment key={niche}>
                          <span className="text-outline" aria-hidden="true">
                            ·
                          </span>
                          <span>{niche}</span>
                        </React.Fragment>
                      ))}
                    </div>
                  </div>

                  {/* Ideias de produtos digitais */}
                  <div className="p-gutter-md rounded bg-surface-container-low border border-outline-variant flex flex-col gap-2">
                    <span className="font-mono text-mono-sm text-primary uppercase">
                      Ideias de produtos digitais
                    </span>
                    <ul className="flex flex-col gap-1.5">
                      {displayEvent.productIdeas.map((idea, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-2 font-body text-body-md text-on-surface"
                        >
                          <span className="font-mono text-mono-sm text-positive mt-0.5 tabular-nums">
                            0{idx + 1}
                          </span>
                          <span>{idea}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Sugestões de ângulos de oferta */}
                  <div className="p-gutter-md rounded bg-surface-container-low border border-outline-variant flex flex-col gap-2">
                    <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                      Sugestões de ângulos de oferta
                    </span>
                    <ul className="flex flex-col gap-1.5">
                      {displayEvent.offerAngles.map((angle, idx) => (
                        <li
                          key={idx}
                          className="font-body text-body-md text-on-surface-variant leading-relaxed"
                        >
                          &ldquo;{angle}&rdquo;
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => onCreateIdeaFromEvent(displayEvent)}
                      className="w-full py-2.5 px-4 rounded bg-primary text-on-primary hover:opacity-90 font-label text-label-lg inline-flex items-center justify-center gap-2 transition-opacity"
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        lightbulb
                      </span>
                      <span>Criar ideia a partir desta data</span>
                    </button>

                    {onBuildOfferFromEvent && (
                      <button
                        type="button"
                        onClick={() => onBuildOfferFromEvent(displayEvent)}
                        className="w-full py-2.5 px-4 rounded bg-surface-container-high border border-outline-variant hover:border-outline text-on-surface font-label text-label-lg inline-flex items-center justify-center gap-2 transition-colors"
                      >
                        <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
                          inventory_2
                        </span>
                        <span>Construir oferta a partir desta data</span>
                      </button>
                    )}
                  </div>
                </>
              );
            })()
          ) : (
            <div className="flex flex-col gap-gutter-md">
              <header className="pb-gutter-sm border-b border-outline-variant">
                <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                  {formatLongPtDate(selectedIsoDate)}
                </span>
                <h2 className="font-headline text-headline-md text-on-surface mt-1">
                  Sem evento comercial marcado
                </h2>
                <p className="font-body text-body-md text-on-surface-variant mt-1">
                  Selecione uma data destacada no calendário ou escolha uma das datas de{' '}
                  {selectedCountry} abaixo.
                </p>
              </header>

              <div className="flex flex-col gap-gutter-sm">
                <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                  {monthEvents.length > 0
                    ? `Datas em ${MONTH_NAMES[viewMonth]} (${selectedCountry})`
                    : `Próximas datas em ${selectedCountry}`}
                </span>

                {(monthEvents.length > 0 ? monthEvents : countryEvents.slice(0, 4)).map((ev) => {
                  const cd = computeCountdownLabel(ev.isoDate);
                  return (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => {
                        const d = parseIsoDate(ev.isoDate);
                        setViewYear(d.getFullYear());
                        setViewMonth(d.getMonth());
                        setSelectedIsoDate(ev.isoDate);
                      }}
                      className="w-full text-left p-3 rounded bg-surface-container-low border border-outline-variant hover:border-outline transition-colors flex flex-col gap-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`font-mono text-mono-sm ${
                            ev.eventType === 'strong' ? 'text-primary' : 'text-on-surface-variant'
                          }`}
                        >
                          {ev.dateLabel} · {cd.text}
                        </span>
                        <span className="font-label text-label-sm text-on-surface-variant">
                          {ev.eventType === 'strong' ? 'Data forte' : 'Nicho'}
                        </span>
                      </div>
                      <span className="font-title text-title-md text-on-surface">{ev.title}</span>
                    </button>
                  );
                })}
              </div>

              {activeEvent && (
                <button
                  type="button"
                  onClick={() => onCreateIdeaFromEvent(activeEvent)}
                  className="w-full py-2.5 px-4 rounded bg-surface-container-high border border-outline-variant hover:border-outline text-on-surface font-label text-label-lg inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <span className="material-symbols-outlined text-[18px] text-primary">
                    lightbulb
                  </span>
                  <span>Criar ideia com base em {activeEvent.title}</span>
                </button>
              )}
            </div>
          )}
        </aside>
      </section>
    </div>
  );
};
