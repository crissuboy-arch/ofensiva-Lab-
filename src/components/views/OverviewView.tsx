import React, { useState } from 'react';
import { formatCurrencyByRegion, RADAR_CHART_DATA } from '../../data/radarData';
import {
  ChartRange,
  NavSectionId,
  ProductionProject,
  RegionCode,
  SeasonalOpportunity,
  WatchedOffer,
} from '../../types/radar';
import { ResilientImage } from '../ResilientImage';

interface OverviewViewProps {
  region: RegionCode;
  offers: WatchedOffer[];
  projects: ProductionProject[];
  seasonalOpportunities: SeasonalOpportunity[];
  confirmedSalesEur: number;
  onOpenNewMining: () => void;
  onOpenUrlAnalyzer: () => void;
  onNavigate: (section: NavSectionId) => void;
  onSelectOffer: (offer: WatchedOffer) => void;
  onOpenProjectSection: (project: ProductionProject) => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  region,
  offers,
  projects,
  seasonalOpportunities,
  confirmedSalesEur,
  onOpenNewMining,
  onOpenUrlAnalyzer,
  onNavigate,
  onSelectOffer,
  onOpenProjectSection,
}) => {
  const [chartRange, setChartRange] = useState<ChartRange>('7d');
  const [offersTab, setOffersTab] = useState<'active' | 'empty'>('active');
  const [hoveredPointIdx, setHoveredPointIdx] = useState<number | null>(null);

  const watchedOffers = offers.filter((o) => o.isWatched);
  const currentChart = RADAR_CHART_DATA[chartRange];
  const topSeasonal = seasonalOpportunities.slice(0, 3);

  const barXPositions = [74, 174, 274, 374, 474, 574, 664];
  const labelXPositions = [68, 168, 268, 368, 468, 568, 658];

  return (
    <div className="flex flex-col gap-gutter-xl">
      {/* Hero Heading + Primary Action */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs max-w-2xl">
          <span className="font-mono text-mono-sm text-on-surface-variant uppercase tracking-wider">
            Central de inteligência · Exemplo visual
          </span>
          <h1 className="font-headline text-display-lg-mobile lg:text-display-lg text-on-surface text-balance">
            Encontre oportunidades. Construa ofertas. Venda.
          </h1>
        </div>

        <div className="flex items-center gap-gutter-sm shrink-0">
          <button
            type="button"
            onClick={onOpenNewMining}
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2.5 rounded bg-primary text-on-primary hover:opacity-90 active:scale-[0.99] transition-opacity duration-120 ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary whitespace-nowrap"
          >
            <span className="font-label text-label-lg">+ Nova mineração</span>
          </button>
        </div>
      </section>

      {/* 4 Metric Cards */}
      <section
        aria-label="Métricas principais"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-md items-stretch"
      >
        {/* Metric 1 */}
        <article className="h-full bg-surface-container border border-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-gutter-md">
          <header className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-body text-body-md text-on-surface-variant whitespace-nowrap">
              Ofertas monitorizadas
            </h2>
            <span
              className="material-symbols-outlined text-[18px] text-on-surface-variant shrink-0"
              aria-hidden="true"
            >
              radar
            </span>
          </header>
          <div className="flex items-baseline justify-between gap-gutter-sm">
            <p className="font-headline text-headline-lg text-on-surface tabular-nums">
              {(1280 + watchedOffers.length).toLocaleString('pt-PT')}
            </p>
            <span className="font-mono text-mono-sm text-positive bg-positive-container px-2 py-0.5 rounded-sm tabular-nums whitespace-nowrap">
              +14,2%
            </span>
          </div>
        </article>

        {/* Metric 2 */}
        <article className="h-full bg-surface-container border border-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-gutter-md">
          <header className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-body text-body-md text-on-surface-variant whitespace-nowrap">
              Oportunidades identificadas
            </h2>
            <span
              className="material-symbols-outlined text-[18px] text-primary shrink-0"
              aria-hidden="true"
            >
              trending_up
            </span>
          </header>
          <div className="flex items-baseline justify-between gap-gutter-sm">
            <p className="font-headline text-headline-lg text-on-surface tabular-nums">38</p>
            <span className="font-mono text-mono-sm text-positive bg-positive-container px-2 py-0.5 rounded-sm tabular-nums whitespace-nowrap">
              +6 hoje
            </span>
          </div>
        </article>

        {/* Metric 3 */}
        <article className="h-full bg-surface-container border border-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-gutter-md">
          <header className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-body text-body-md text-on-surface-variant whitespace-nowrap">
              Produtos criados
            </h2>
            <span
              className="material-symbols-outlined text-[18px] text-on-surface-variant shrink-0"
              aria-hidden="true"
            >
              inventory_2
            </span>
          </header>
          <div className="flex items-baseline justify-between gap-gutter-sm">
            <p className="font-headline text-headline-lg text-on-surface tabular-nums">
              {9 + projects.length}
            </p>
            <span className="font-mono text-mono-sm text-on-surface-variant bg-surface-container-high px-2 py-0.5 rounded-sm tabular-nums whitespace-nowrap">
              {projects.length} em funil
            </span>
          </div>
        </article>

        {/* Metric 4 */}
        <article className="h-full bg-surface-container border border-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-gutter-md">
          <header className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-body text-body-md text-on-surface-variant whitespace-nowrap">
              Vendas confirmadas
            </h2>
            <span
              className="material-symbols-outlined text-[18px] text-positive shrink-0"
              aria-hidden="true"
            >
              shopping_cart
            </span>
          </header>
          <div className="flex items-baseline justify-between gap-gutter-sm">
            <p className="font-headline text-headline-lg text-on-surface tabular-nums">
              {formatCurrencyByRegion(confirmedSalesEur, region)}
            </p>
            <span className="font-mono text-mono-sm text-positive bg-positive-container px-2 py-0.5 rounded-sm tabular-nums whitespace-nowrap">
              +22,6%
            </span>
          </div>
        </article>
      </section>

      {/* Quick Actions Strip */}
      <section aria-label="Ações rápidas" className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md items-stretch">
        <button
          type="button"
          onClick={onOpenUrlAnalyzer}
          className="h-full text-left bg-surface-container border border-outline-variant rounded-md p-gutter-md flex items-center justify-between gap-gutter-md hover:bg-surface-container-high hover:border-outline transition-colors duration-120 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <div className="flex items-center gap-gutter-md">
            <div className="w-10 h-10 rounded bg-surface-container-high border border-outline-variant flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
                link
              </span>
            </div>
            <div className="flex flex-col">
              <h3 className="font-title text-title-md text-on-surface">Analisar URL</h3>
              <p className="font-body text-body-md text-on-surface-variant">
                Extrair promessa e funil concorrente
              </p>
            </div>
          </div>
          <span
            className="material-symbols-outlined text-[18px] text-on-surface-variant shrink-0"
            aria-hidden="true"
          >
            arrow_forward
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('conceptions')}
          className="h-full text-left bg-surface-container border border-outline-variant rounded-md p-gutter-md flex items-center justify-between gap-gutter-md hover:bg-surface-container-high hover:border-outline transition-colors duration-120 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <div className="flex items-center gap-gutter-md">
            <div className="w-10 h-10 rounded bg-surface-container-high border border-outline-variant flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
                psychology
              </span>
            </div>
            <div className="flex flex-col">
              <h3 className="font-title text-title-md text-on-surface">Gerar concepção</h3>
              <p className="font-body text-body-md text-on-surface-variant">
                Criar mecanismo único de diferenciação
              </p>
            </div>
          </div>
          <span
            className="material-symbols-outlined text-[18px] text-on-surface-variant shrink-0"
            aria-hidden="true"
          >
            arrow_forward
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('ideas')}
          className="h-full text-left bg-surface-container border border-outline-variant rounded-md p-gutter-md flex items-center justify-between gap-gutter-md hover:bg-surface-container-high hover:border-outline transition-colors duration-120 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <div className="flex items-center gap-gutter-md">
            <div className="w-10 h-10 rounded bg-surface-container-high border border-outline-variant flex items-center justify-center shrink-0">
              <span
                className="material-symbols-outlined text-[20px] text-positive"
                aria-hidden="true"
              >
                rocket_launch
              </span>
            </div>
            <div className="flex flex-col">
              <h3 className="font-title text-title-md text-on-surface">Criar oferta</h3>
              <p className="font-body text-body-md text-on-surface-variant">
                Estruturar Low Ticket e entregável
              </p>
            </div>
          </div>
          <span
            className="material-symbols-outlined text-[18px] text-on-surface-variant shrink-0"
            aria-hidden="true"
          >
            arrow_forward
          </span>
        </button>
      </section>

      {/* Main Intelligence Grid: Radar Chart + Seasonal Calendar */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-lg items-stretch">
        {/* Radar de Oportunidades (7 cols) */}
        <article className="xl:col-span-7 bg-surface-container border border-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-lg">
          <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <div className="flex items-center gap-gutter-sm">
                <h2 className="font-headline text-headline-md text-on-surface">
                  Radar de Oportunidades
                </h2>
                <span className="inline-block w-2 h-2 rounded-full bg-positive shrink-0" aria-hidden="true" />
              </div>
              <p className="font-body text-body-md text-on-surface-variant">
                Velocidade de escala publicitária por nicho (exemplo)
              </p>
            </div>

            {/* Timeframe Switcher */}
            <div className="inline-flex items-center bg-surface-container-low border border-outline-variant rounded p-0.5 self-start shrink-0">
              {(
                [
                  { id: '7d', label: '7 dias' },
                  { id: '30d', label: '30 dias' },
                  { id: '90d', label: '90 dias' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setChartRange(item.id);
                    setHoveredPointIdx(null);
                  }}
                  className={`px-3 py-1 rounded-sm font-label text-label-sm whitespace-nowrap transition-colors duration-120 ${
                    chartRange === item.id
                      ? 'bg-surface-container-high text-on-surface'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </header>

          {/* Editorial SVG Chart */}
          <div className="w-full overflow-x-auto relative">
            <svg
              viewBox="0 0 720 240"
              className="w-full h-56 min-w-[460px]"
              role="img"
              aria-label="Gráfico de tendência de oportunidades por nicho"
            >
              {/* Horizontal Gridlines */}
              <line x1="40" y1="30" x2="700" y2="30" stroke="#2E3036" strokeWidth="1" />
              <line x1="40" y1="80" x2="700" y2="80" stroke="#2E3036" strokeWidth="1" />
              <line x1="40" y1="130" x2="700" y2="130" stroke="#2E3036" strokeWidth="1" />
              <line x1="40" y1="180" x2="700" y2="180" stroke="#2E3036" strokeWidth="1" />

              {/* Y Axis Labels */}
              <text x="8" y="34" fill="#AAABB1" fontFamily="Source Code Pro, monospace" fontSize="11">
                160
              </text>
              <text x="8" y="84" fill="#AAABB1" fontFamily="Source Code Pro, monospace" fontSize="11">
                120
              </text>
              <text x="14" y="134" fill="#AAABB1" fontFamily="Source Code Pro, monospace" fontSize="11">
                80
              </text>
              <text x="14" y="184" fill="#AAABB1" fontFamily="Source Code Pro, monospace" fontSize="11">
                40
              </text>

              {/* Subtle Volume Bars */}
              {currentChart.bars.map((height, idx) => (
                <rect
                  key={idx}
                  x={barXPositions[idx]}
                  y={180 - height}
                  width="14"
                  height={height}
                  rx="3"
                  fill={hoveredPointIdx === idx ? '#3A3D45' : '#2E3036'}
                />
              ))}

              {/* Secondary Baseline Curve */}
              <path
                d={currentChart.baselinePath}
                fill="none"
                stroke="#5D5E64"
                strokeWidth="1.5"
                strokeDasharray="4 4"
              />

              {/* Primary Coral Intelligence Curve */}
              <path
                d={currentChart.primaryPath}
                fill="none"
                stroke="#FF5A4E"
                strokeWidth="2.5"
                strokeLinecap="round"
              />

              {/* Data Nodes */}
              {currentChart.points.map((pt, idx) => {
                const isHovered = hoveredPointIdx === idx;
                return (
                  <g
                    key={idx}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredPointIdx(idx)}
                    onMouseLeave={() => setHoveredPointIdx(null)}
                  >
                    <circle cx={pt.x} cy={pt.y} r="14" fill="transparent" />
                    {pt.isPeak ? (
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isHovered ? 6 : 4}
                        fill="#B8FF65"
                      />
                    ) : pt.isEnd ? (
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isHovered ? 6.5 : 4.5}
                        fill="#FF5A4E"
                      />
                    ) : (
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isHovered ? 5.5 : 3.5}
                        fill="#15171C"
                        stroke="#FF5A4E"
                        strokeWidth="2"
                      />
                    )}
                  </g>
                );
              })}

              {/* Tooltip inside SVG when hovered */}
              {hoveredPointIdx !== null && currentChart.points[hoveredPointIdx] && (
                <g>
                  {(() => {
                    const pt = currentChart.points[hoveredPointIdx];
                    const boxX = Math.min(Math.max(pt.x - 62, 46), 570);
                    const boxY = Math.max(pt.y - 46, 6);
                    return (
                      <>
                        <rect
                          x={boxX}
                          y={boxY}
                          width="126"
                          height="34"
                          rx="6"
                          fill="#1C1E25"
                          stroke="#5D5E64"
                          strokeWidth="1"
                        />
                        <text
                          x={boxX + 10}
                          y={boxY + 14}
                          fill="#F5F5F2"
                          fontFamily="Source Code Pro, monospace"
                          fontSize="11"
                        >
                          {pt.niche}
                        </text>
                        <text
                          x={boxX + 10}
                          y={boxY + 28}
                          fill="#B8FF65"
                          fontFamily="Source Code Pro, monospace"
                          fontSize="11"
                        >
                          Índice {pt.value} anúncios
                        </text>
                      </>
                    );
                  })()}
                </g>
              )}

              {/* X Axis Labels */}
              {currentChart.xLabels.map((lbl, idx) => (
                <text
                  key={idx}
                  x={labelXPositions[idx]}
                  y="212"
                  fill={idx === currentChart.xLabels.length - 1 ? '#F5F5F2' : '#AAABB1'}
                  fontFamily="Source Code Pro, monospace"
                  fontSize="11"
                >
                  {lbl}
                </text>
              ))}
            </svg>
          </div>

          {/* Legend & Emerging Velocity */}
          <footer className="pt-gutter-md border-t border-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
            <div className="flex flex-wrap items-center gap-gutter-md">
              <div className="flex items-center gap-gutter-xs">
                <span className="w-3 h-0.5 bg-primary inline-block" aria-hidden="true" />
                <span className="font-body text-body-md text-on-surface-variant">
                  Ofertas em escala
                </span>
              </div>
              <div className="flex items-center gap-gutter-xs">
                <span className="w-2 h-2 rounded-full bg-positive inline-block" aria-hidden="true" />
                <span className="font-body text-body-md text-on-surface-variant">
                  Pico de oportunidade
                </span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-gutter-md">
              <span className="font-mono text-mono-sm text-on-surface">
                IA Aplicada <span className="text-positive">+34%</span>
              </span>
              <span className="font-mono text-mono-sm text-on-surface">
                Finanças <span className="text-positive">+21%</span>
              </span>
              <span className="font-mono text-mono-sm text-on-surface">
                Produtividade <span className="text-positive">+18%</span>
              </span>
            </div>
          </footer>
        </article>

        {/* Calendário de Oportunidades (5 cols) */}
        <article className="xl:col-span-5 bg-surface-container border border-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md">
          <header className="flex items-start justify-between gap-gutter-sm">
            <div className="flex flex-col gap-gutter-xs">
              <h2 className="font-headline text-headline-md text-on-surface">
                Calendário de Oportunidades
              </h2>
              <p className="font-body text-body-md text-on-surface-variant">
                Janelas sazonais e nichos sugeridos
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('calendar')}
              className="font-label text-label-lg text-primary hover:underline shrink-0 whitespace-nowrap"
            >
              Ver tudo
            </button>
          </header>

          <div className="flex flex-col gap-gutter-sm">
            {topSeasonal.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate('calendar')}
                className="w-full text-left p-3 rounded bg-surface-container-low border border-outline-variant hover:border-outline flex flex-col gap-1 transition-colors duration-120"
              >
                <div className="flex items-center justify-between gap-gutter-sm w-full">
                  <span
                    className={`font-mono text-mono-sm ${
                      item.badgeTone === 'positive' ? 'text-primary' : 'text-on-surface-variant'
                    }`}
                  >
                    {item.dateLabel} · {item.countdownLabel}
                  </span>
                  <span
                    className={`font-label text-label-sm px-2 py-0.5 rounded-sm whitespace-nowrap ${
                      item.badgeTone === 'positive'
                        ? 'text-positive bg-positive-container'
                        : 'text-on-surface-variant bg-surface-container-high'
                    }`}
                  >
                    {item.badgeLabel}
                  </span>
                </div>
                <h3 className="font-title text-title-md text-on-surface">{item.title}</h3>
                <p className="font-body text-body-md text-on-surface-variant text-balance">
                  Nicho sugerido: {item.suggestedNiche}
                </p>
              </button>
            ))}
          </div>
        </article>
      </section>

      {/* Ofertas em Observação + Continuar Produção */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-lg items-start">
        {/* Ofertas em Observação (7 cols) */}
        <article className="xl:col-span-7 bg-surface-container border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
          <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
            <div className="flex flex-col gap-gutter-xs">
              <h2 className="font-headline text-headline-md text-on-surface">
                Ofertas em Observação
              </h2>
              <p className="font-body text-body-md text-on-surface-variant">
                Concorrentes Low Ticket com atividade ativa (exemplo)
              </p>
            </div>

            {/* Empty State Demo Toggle */}
            <div className="inline-flex items-center bg-surface-container-low border border-outline-variant rounded p-0.5 self-start shrink-0">
              <button
                type="button"
                onClick={() => setOffersTab('active')}
                className={`px-2.5 py-1 rounded-sm font-label text-label-sm whitespace-nowrap transition-colors duration-120 ${
                  offersTab === 'active'
                    ? 'bg-surface-container-high text-on-surface'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Monitorizadas ({watchedOffers.length})
              </button>
              <button
                type="button"
                onClick={() => setOffersTab('empty')}
                className={`px-2.5 py-1 rounded-sm font-label text-label-sm whitespace-nowrap transition-colors duration-120 ${
                  offersTab === 'empty'
                    ? 'bg-surface-container-high text-on-surface'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Estado vazio
              </button>
            </div>
          </header>

          {offersTab === 'active' && watchedOffers.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md items-stretch">
              {watchedOffers.slice(0, 4).map((offer) => (
                <button
                  key={offer.id}
                  type="button"
                  onClick={() => onSelectOffer(offer)}
                  className="h-full text-left bg-surface-container-low border border-outline-variant rounded-md p-3 flex flex-col gap-gutter-sm hover:border-outline transition-colors duration-120 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <div className="relative overflow-hidden rounded border border-outline-variant w-full">
                    <ResilientImage
                      src={offer.imageUrl}
                      alt={offer.imageAlt}
                      fallbackIcon="analytics"
                      fallbackLabel={offer.niche}
                      className="w-full h-32 object-cover"
                    />
                    <span className="absolute top-2 left-2 font-mono text-mono-sm bg-surface/90 text-on-surface px-2 py-0.5 rounded-sm border border-outline-variant">
                      {offer.priceDisplay}
                    </span>
                  </div>
                  <div className="flex flex-col gap-1 flex-1 justify-between w-full">
                    <div>
                      <span className="font-label text-label-sm text-on-surface-variant">
                        {offer.niche}
                      </span>
                      <h3 className="font-title text-title-md text-on-surface">{offer.title}</h3>
                    </div>
                    <div className="pt-2 border-t border-outline-variant flex items-center justify-between gap-gutter-sm">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            offer.isHot ? 'bg-positive' : 'bg-outline'
                          }`}
                          aria-hidden="true"
                        />
                        <span
                          className={`font-mono text-mono-sm tabular-nums ${
                            offer.isHot ? 'text-on-surface' : 'text-on-surface-variant'
                          }`}
                        >
                          {offer.activeAds} anúncios ativos
                        </span>
                      </div>
                      <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                        {offer.daysRunning}d no ar
                      </span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="rounded-md border border-dashed border-outline bg-surface-container-low p-gutter-xl flex flex-col items-center text-center gap-gutter-md">
              <div className="w-11 h-11 rounded-full bg-surface-container-high border border-outline-variant flex items-center justify-center">
                <span
                  className="material-symbols-outlined text-[22px] text-on-surface-variant"
                  aria-hidden="true"
                >
                  manage_search
                </span>
              </div>
              <div className="flex flex-col gap-gutter-xs max-w-md">
                <h3 className="font-headline text-headline-md text-on-surface">
                  Nenhuma oferta em observação
                </h3>
                <p className="font-body text-body-md text-on-surface-variant">
                  Inicie uma nova mineração ou ligue a sua conta Meta Ad Library em Integrações para
                  acompanhar anúncios ativos em tempo real.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenNewMining}
                className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2 rounded bg-primary text-on-primary hover:opacity-90 transition-opacity duration-120"
              >
                <span className="font-label text-label-lg">+ Nova mineração</span>
              </button>
            </div>
          )}
        </article>

        {/* Continuar Produção (5 cols) */}
        <article className="xl:col-span-5 bg-surface-container border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
          <header className="flex items-center justify-between gap-gutter-sm">
            <div className="flex flex-col gap-gutter-xs">
              <h2 className="font-headline text-headline-md text-on-surface">Continuar Produção</h2>
              <p className="font-body text-body-md text-on-surface-variant">
                Projetos ativos e progresso do funil
              </p>
            </div>
          </header>

          <div className="flex flex-col gap-gutter-md">
            {projects.slice(0, 3).map((proj) => (
              <div
                key={proj.id}
                className="p-gutter-md rounded bg-surface-container-low border border-outline-variant flex flex-col gap-gutter-sm"
              >
                <div className="flex items-start justify-between gap-gutter-sm">
                  <div>
                    <h3 className="font-title text-title-md text-on-surface">{proj.title}</h3>
                    <span className="font-body text-body-md text-on-surface-variant">
                      {proj.stageLabel}
                    </span>
                  </div>
                  <span
                    className={`font-mono text-mono-sm tabular-nums ${
                      proj.progress >= 70 ? 'text-positive' : 'text-on-surface'
                    }`}
                  >
                    {proj.progress}%
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-surface-container-high overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      proj.progress >= 85 ? 'bg-positive' : 'bg-primary'
                    }`}
                    style={{ width: `${proj.progress}%` }}
                  />
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="font-mono text-mono-sm text-on-surface-variant">
                    {proj.stepsSummary}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenProjectSection(proj)}
                    className="font-label text-label-lg text-primary hover:underline"
                  >
                    {proj.actionLabel}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </article>
      </section>
    </div>
  );
};
