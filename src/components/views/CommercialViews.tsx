import React, { useState } from 'react';
import { formatCurrencyByRegion } from '../../data/radarData';
import {
  IntegrationApp,
  ProductionProject,
  RegionCode,
  SaleTransaction,
} from '../../types/radar';

interface CheckoutSalesViewProps {
  transactions: SaleTransaction[];
  projects: ProductionProject[];
  region: RegionCode;
  onSimulateSale: (projectId: string, withBump: boolean) => void;
}

export const CheckoutSalesView: React.FC<CheckoutSalesViewProps> = ({
  transactions,
  projects,
  region,
  onSimulateSale,
}) => {
  const [selectedProjId, setSelectedProjId] = useState(projects[0]?.id || 'proj-1');
  const [includeBump, setIncludeBump] = useState(true);

  const selectedProject = projects.find((p) => p.id === selectedProjId) || projects[0];
  const totalEur = transactions
    .filter((t) => t.status === 'Confirmada')
    .reduce((acc, t) => acc + t.amountEur, 0);
  const bumpRate = Math.round(
    (transactions.filter((t) => t.hasOrderBump).length / Math.max(transactions.length, 1)) * 100
  );

  return (
    <div className="flex flex-col gap-gutter-xl">
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs max-w-2xl">
          <span className="font-mono text-mono-sm text-on-surface-variant uppercase tracking-wider">
            Checkout Direto · Order Bumps & Transações
          </span>
          <h1 className="font-headline text-display-lg-mobile lg:text-headline-lg text-on-surface">
            Checkout e Vendas
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <select
            value={selectedProjId}
            onChange={(e) => setSelectedProjId(e.target.value)}
            aria-label="Produto para teste"
            className="rounded bg-surface-container border border-outline-variant px-3 py-2 font-label text-label-lg text-on-surface"
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => onSimulateSale(selectedProject.id, includeBump)}
            className="px-4 py-2 rounded bg-primary text-on-primary hover:opacity-90 font-label text-label-lg whitespace-nowrap"
          >
            + Registar venda teste
          </button>
        </div>
      </section>

      <section className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
        <article className="bg-surface-container border border-outline-variant rounded-md p-gutter-md flex flex-col gap-1">
          <span className="font-body text-body-md text-on-surface-variant">Receita recente</span>
          <p className="font-headline text-headline-lg text-positive tabular-nums">
            {formatCurrencyByRegion(totalEur, region)}
          </p>
        </article>
        <article className="bg-surface-container border border-outline-variant rounded-md p-gutter-md flex flex-col gap-1">
          <span className="font-body text-body-md text-on-surface-variant">Conversão Order Bump</span>
          <p className="font-headline text-headline-lg text-on-surface tabular-nums">{bumpRate}%</p>
        </article>
        <article className="bg-surface-container border border-outline-variant rounded-md p-gutter-md flex flex-col gap-1">
          <span className="font-body text-body-md text-on-surface-variant">Order Bump ativo</span>
          <label className="flex items-center gap-2 mt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={includeBump}
              onChange={(e) => setIncludeBump(e.target.checked)}
              className="accent-primary"
            />
            <span className="font-body text-body-md text-on-surface truncate">
              {selectedProject.orderBumpTitle}
            </span>
          </label>
        </article>
      </section>

      <section className="bg-surface-container border border-outline-variant rounded-md overflow-hidden">
        <div className="px-gutter-lg py-gutter-md border-b border-outline-variant">
          <h2 className="font-headline text-headline-md text-on-surface">Registo de transações</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-outline-variant bg-surface-container-low font-mono text-mono-sm text-on-surface-variant">
                <th className="py-3 px-4">ID</th>
                <th className="py-3 px-4">Cliente</th>
                <th className="py-3 px-4">Oferta</th>
                <th className="py-3 px-4">Gateway</th>
                <th className="py-3 px-4">Quando</th>
                <th className="py-3 px-4 text-right">Valor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant font-body text-body-md">
              {transactions.map((tx) => (
                <tr key={tx.id} className="hover:bg-surface-container-high/50 transition-colors">
                  <td className="py-3 px-4 font-mono text-mono-sm text-on-surface-variant tabular-nums">
                    {tx.id}
                  </td>
                  <td className="py-3 px-4 text-on-surface">
                    <div>{tx.customer}</div>
                    <div className="font-mono text-mono-sm text-on-surface-variant">{tx.email}</div>
                  </td>
                  <td className="py-3 px-4 text-on-surface">
                    <span>{tx.offerTitle}</span>
                    {tx.hasOrderBump && (
                      <span className="ml-2 font-mono text-mono-sm text-positive">+ Bump</span>
                    )}
                  </td>
                  <td className="py-3 px-4 font-mono text-mono-sm text-on-surface-variant">
                    {tx.gateway} · {tx.region}
                  </td>
                  <td className="py-3 px-4 font-mono text-mono-sm text-on-surface-variant">
                    {tx.timestamp}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-mono-md text-positive tabular-nums">
                    {formatCurrencyByRegion(tx.amountEur, region)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

interface AnalyticsViewProps {
  region: RegionCode;
  confirmedSalesEur: number;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({ region, confirmedSalesEur }) => {
  const [period, setPeriod] = useState<'7d' | '30d'>('30d');
  const multiplier = period === '7d' ? 0.35 : 1;

  return (
    <div className="flex flex-col gap-gutter-xl">
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs max-w-2xl">
          <span className="font-mono text-mono-sm text-on-surface-variant uppercase tracking-wider">
            Desempenho de Funis · Atribuição
          </span>
          <h1 className="font-headline text-display-lg-mobile lg:text-headline-lg text-on-surface">
            Analytics
          </h1>
        </div>

        <div className="inline-flex items-center bg-surface-container border border-outline-variant rounded p-0.5 self-start">
          <button
            type="button"
            onClick={() => setPeriod('7d')}
            className={`px-3 py-1.5 rounded-sm font-label text-label-sm ${
              period === '7d'
                ? 'bg-surface-container-high text-on-surface'
                : 'text-on-surface-variant'
            }`}
          >
            Últimos 7 dias
          </button>
          <button
            type="button"
            onClick={() => setPeriod('30d')}
            className={`px-3 py-1.5 rounded-sm font-label text-label-sm ${
              period === '30d'
                ? 'bg-surface-container-high text-on-surface'
                : 'text-on-surface-variant'
            }`}
          >
            Últimos 30 dias
          </button>
        </div>
      </section>

      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-md">
        <article className="bg-surface-container border border-outline-variant rounded-md p-gutter-md flex flex-col gap-2">
          <span className="font-body text-body-md text-on-surface-variant">Receita bruta</span>
          <p className="font-headline text-headline-lg text-on-surface tabular-nums">
            {formatCurrencyByRegion(Math.round(confirmedSalesEur * multiplier), region)}
          </p>
        </article>
        <article className="bg-surface-container border border-outline-variant rounded-md p-gutter-md flex flex-col gap-2">
          <span className="font-body text-body-md text-on-surface-variant">ROAS médio</span>
          <p className="font-headline text-headline-lg text-positive tabular-nums">
            {period === '7d' ? '2,94x' : '2,68x'}
          </p>
        </article>
        <article className="bg-surface-container border border-outline-variant rounded-md p-gutter-md flex flex-col gap-2">
          <span className="font-body text-body-md text-on-surface-variant">CPA médio</span>
          <p className="font-headline text-headline-lg text-on-surface tabular-nums">
            {formatCurrencyByRegion(period === '7d' ? 8.4 : 9.1, region, 2)}
          </p>
        </article>
        <article className="bg-surface-container border border-outline-variant rounded-md p-gutter-md flex flex-col gap-2">
          <span className="font-body text-body-md text-on-surface-variant">Conversão checkout</span>
          <p className="font-headline text-headline-lg text-positive tabular-nums">
            {period === '7d' ? '4,8%' : '4,3%'}
          </p>
        </article>
      </section>

      <section className="bg-surface-container border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
        <h2 className="font-headline text-headline-md text-on-surface">
          Funil de conversão por etapa
        </h2>
        <div className="flex flex-col gap-gutter-md">
          {[
            { label: 'Cliques em anúncios', count: Math.round(18420 * multiplier), pct: 100 },
            { label: 'Visualizações de página', count: Math.round(14290 * multiplier), pct: 77 },
            { label: 'Checkout iniciado', count: Math.round(2180 * multiplier), pct: 15 },
            { label: 'Compras confirmadas', count: Math.round(792 * multiplier), pct: 4.3 },
          ].map((step) => (
            <div key={step.label} className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between font-mono text-mono-sm">
                <span className="text-on-surface">{step.label}</span>
                <span className="text-on-surface-variant tabular-nums">
                  {step.count.toLocaleString('pt-PT')} ({step.pct}%)
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-surface-container-low overflow-hidden">
                <div
                  className="h-full bg-primary rounded-full"
                  style={{ width: `${Math.max(step.pct, 4)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

interface IntegrationsViewProps {
  integrations: IntegrationApp[];
  onToggleIntegration: (id: string) => void;
}

export const IntegrationsView: React.FC<IntegrationsViewProps> = ({
  integrations,
  onToggleIntegration,
}) => {
  return (
    <div className="flex flex-col gap-gutter-xl">
      <section className="flex flex-col gap-gutter-xs max-w-2xl">
        <span className="font-mono text-mono-sm text-on-surface-variant uppercase tracking-wider">
          Ecossistema · Gateways & Fontes de Dados
        </span>
        <h1 className="font-headline text-display-lg-mobile lg:text-headline-lg text-on-surface">
          Integrações
        </h1>
        <p className="font-body text-body-md text-on-surface-variant">
          Ligue plataformas de anúncios, pagamentos e entrega digital para sincronizar dados em tempo real.
        </p>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-gutter-md">
        {integrations.map((app) => (
          <article
            key={app.id}
            className="bg-surface-container border border-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md"
          >
            <div className="flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-mono-sm text-on-surface-variant">
                  {app.category}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 font-label text-label-sm px-2 py-0.5 rounded-sm ${
                    app.connected
                      ? 'bg-positive-container text-positive'
                      : 'bg-surface-container-high text-on-surface-variant'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      app.connected ? 'bg-positive' : 'bg-outline'
                    }`}
                  />
                  <span>{app.connected ? 'Ligado' : 'Desligado'}</span>
                </span>
              </div>

              <h2 className="font-headline text-headline-md text-on-surface">{app.name}</h2>
              <p className="font-body text-body-md text-on-surface-variant">{app.description}</p>
            </div>

            <div className="pt-gutter-sm border-t border-outline-variant flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between font-mono text-mono-sm">
                <span className="text-on-surface-variant">Conta</span>
                <span className="text-on-surface truncate max-w-[180px]">{app.accountLabel}</span>
              </div>
              <div className="flex items-center justify-between font-mono text-mono-sm">
                <span className="text-on-surface-variant">Sincronização</span>
                <span className="text-on-surface-variant">{app.lastSync}</span>
              </div>
              <button
                type="button"
                onClick={() => onToggleIntegration(app.id)}
                className={`mt-1 w-full py-2 px-3 rounded border font-label text-label-lg transition-colors ${
                  app.connected
                    ? 'bg-surface-container-low border-outline-variant text-on-surface hover:bg-surface-container-high'
                    : 'bg-primary border-primary text-on-primary hover:opacity-90'
                }`}
              >
                {app.connected ? 'Desligar integração' : 'Ligar conta'}
              </button>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
};
