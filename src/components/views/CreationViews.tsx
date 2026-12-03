import React, { useState } from 'react';
import { formatCurrencyByRegion } from '../../data/radarData';
import {
  IdeaConcept,
  NavSectionId,
  ProductionProject,
  RegionCode,
} from '../../types/radar';

export interface IdeaDraftState {
  niche: string;
  format: string;
  pain: string;
  ticketEur: number;
  sourceEventTitle?: string;
}

interface IdeasViewProps {
  ideas: IdeaConcept[];
  region: RegionCode;
  draft: IdeaDraftState;
  onChangeDraft: (next: IdeaDraftState) => void;
  onAddIdea: (idea: IdeaConcept) => void;
  onPromoteToConception: (idea: IdeaConcept) => void;
  onOpenSeasonalGenerator: () => void;
  onCreateOfferFromIdeaConcept?: (idea: IdeaConcept) => void;
}

export const IdeasView: React.FC<IdeasViewProps> = ({
  ideas,
  region,
  draft,
  onChangeDraft,
  onAddIdea,
  onPromoteToConception,
  onOpenSeasonalGenerator,
  onCreateOfferFromIdeaConcept,
}) => {
  const { niche, format, pain, ticketEur, sourceEventTitle } = draft;

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPain = pain.trim() || 'Falta de sistema prático de execução diária';
    const newIdea: IdeaConcept = {
      id: `idea-${Date.now()}`,
      title: sourceEventTitle
        ? `${sourceEventTitle} · Produto Express`
        : niche === 'Finanças pessoais'
        ? 'Sistema Caixa Blindado 15m'
        : niche === 'Produtividade'
        ? 'Matriz Foco Sem Atrito'
        : niche === 'Saúde & Bem-estar'
        ? 'Protocolo Energia Constante 7D'
        : 'Acelerador Comercial IA 2.0',
      niche,
      format,
      painPoint: cleanPain,
      uniqueMechanism: `Método Modular ${niche.split(' ')[0]} em 3 Passos`,
      suggestedPriceEur: ticketEur,
      estimatedCpaEur: Number((ticketEur * 0.34).toFixed(1)),
    };
    onAddIdea(newIdea);
  };

  return (
    <div className="flex flex-col gap-gutter-xl">
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs max-w-2xl">
          <span className="font-mono text-mono-sm text-on-surface-variant uppercase tracking-wider">
            Ideação Low Ticket · Ângulos Validados
          </span>
          <h1 className="font-headline text-display-lg-mobile lg:text-headline-lg text-on-surface">
            Gerador de Ideias
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Combine uma dor específica, formato de entrega rápida e ticket de entrada ou abra o Gerador de Ideias Sazonais completo.
          </p>
          {sourceEventTitle && (
            <div className="mt-1 inline-flex items-center gap-2 px-3 py-1.5 rounded bg-surface-container border border-primary/50 font-mono text-mono-sm text-on-surface self-start">
              <span className="w-2 h-2 rounded-full bg-primary" aria-hidden="true" />
              <span>Preenchido a partir do evento: {sourceEventTitle}</span>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenSeasonalGenerator}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded bg-primary text-on-primary hover:opacity-90 font-label text-label-lg transition-opacity self-start shrink-0 whitespace-nowrap"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            auto_awesome
          </span>
          <span>Gerar Ideias Sazonais</span>
        </button>
      </section>

      <section className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-lg items-start">
        <form
          onSubmit={handleGenerate}
          className="xl:col-span-5 bg-surface-container border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md"
        >
          <h2 className="font-headline text-headline-md text-on-surface">Parâmetros rápidos</h2>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-lg text-on-surface">Nicho alvo</span>
            <select
              value={niche}
              onChange={(e) => onChangeDraft({ ...draft, niche: e.target.value })}
              className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
            >
              <option value="IA & Automação">IA &amp; Automação</option>
              <option value="Finanças pessoais">Finanças pessoais</option>
              <option value="Produtividade">Produtividade</option>
              <option value="Saúde & Bem-estar">Saúde &amp; Bem-estar</option>
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-lg text-on-surface">Formato do entregável</span>
            <select
              value={format}
              onChange={(e) => onChangeDraft({ ...draft, format: e.target.value })}
              className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
            >
              <option value="Templates Notion + Prompts">Templates Notion + Prompts</option>
              <option value="Planilha + Guia Rápido">Planilha + Guia Rápido</option>
              <option value="Guia Digital + Checklists">Guia Digital + Checklists</option>
              <option value="Playbook PDF + Áudios">Playbook PDF + Áudios</option>
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-lg text-on-surface">Dor principal do público</span>
            <textarea
              rows={3}
              value={pain}
              onChange={(e) => onChangeDraft({ ...draft, pain: e.target.value })}
              className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-lg text-on-surface">Ticket base</span>
              <span className="font-mono text-mono-md text-positive tabular-nums">
                {formatCurrencyByRegion(ticketEur, region)}
              </span>
            </div>
            <input
              type="range"
              min={9}
              max={47}
              value={ticketEur}
              onChange={(e) => onChangeDraft({ ...draft, ticketEur: Number(e.target.value) })}
              className="accent-primary"
            />
          </label>

          <button
            type="submit"
            className="w-full py-2.5 px-4 rounded bg-surface-container-high border border-outline-variant hover:border-outline text-on-surface font-label text-label-lg transition-colors"
          >
            Gerar ideia rápida
          </button>
        </form>

        <div className="xl:col-span-7 flex flex-col gap-gutter-md">
          {ideas.map((idea) => (
            <article
              key={idea.id}
              className="bg-surface-container border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <span className="font-mono text-mono-sm text-primary">
                  {idea.niche}
                  {idea.subniche ? ` · ${idea.subniche}` : ''} · {idea.format}
                </span>
                <span className="font-mono text-mono-sm text-positive bg-positive-container px-2 py-0.5 rounded-sm tabular-nums">
                  {idea.seasonalIdea
                    ? idea.seasonalIdea.priceRange
                    : `Ticket ${formatCurrencyByRegion(idea.suggestedPriceEur, region)}`}
                </span>
              </div>
              <h3 className="font-headline text-headline-md text-on-surface">{idea.title}</h3>
              <p className="font-body text-body-md text-on-surface-variant">{idea.painPoint}</p>
              {idea.seasonalIdea && (
                <p className="font-body text-body-md text-on-surface">
                  {idea.seasonalIdea.suggestedPromise}
                </p>
              )}
              <div className="pt-gutter-sm border-t border-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
                <span className="font-mono text-mono-sm text-on-surface-variant truncate max-w-md">
                  Mecanismo: {idea.uniqueMechanism}
                </span>
                <div className="flex items-center gap-3">
                  {onCreateOfferFromIdeaConcept && (
                    <button
                      type="button"
                      onClick={() => onCreateOfferFromIdeaConcept(idea)}
                      className="font-label text-label-sm text-on-surface hover:text-primary whitespace-nowrap"
                    >
                      Criar Oferta
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onPromoteToConception(idea)}
                    className="font-label text-label-lg text-primary hover:underline whitespace-nowrap"
                  >
                    Estruturar no Motor →
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
};

interface ConceptionsViewProps {
  draftTitle: string;
  draftNiche: string;
  draftPromise: string;
  draftMechanism: string;
  draftTicketEur: number;
  draftSourceLabel?: string;
  region: RegionCode;
  onCreateProject: (project: ProductionProject) => void;
  onBuildOfferFromConception?: (data: {
    title: string;
    niche: string;
    promise: string;
    mechanism: string;
    ticketEur: number;
    orderBumpTitle: string;
  }) => void;
}

export const ConceptionsView: React.FC<ConceptionsViewProps> = ({
  draftTitle,
  draftNiche,
  draftPromise,
  draftMechanism,
  draftTicketEur,
  draftSourceLabel,
  region,
  onCreateProject,
  onBuildOfferFromConception,
}) => {
  const [title, setTitle] = useState(draftTitle);
  const [niche, setNiche] = useState(draftNiche);
  const [promise, setPromise] = useState(draftPromise);
  const [mechanism, setMechanism] = useState(draftMechanism);
  const [ticketEur, setTicketEur] = useState(draftTicketEur);
  const [orderBumpTitle, setOrderBumpTitle] = useState('Pack Checklists de Implementação Rápida');
  const [orderBumpPriceEur] = useState(9);

  const handleSaveProject = (e: React.FormEvent) => {
    e.preventDefault();
    const newProject: ProductionProject = {
      id: `proj-${Date.now()}`,
      title: title.trim() || 'Nova Oferta Estruturada',
      niche,
      stageLabel: 'Etapa: Página de Vendas',
      targetSection: 'sales-pages',
      progress: 40,
      stepsSummary: 'Concepção · Página',
      actionLabel: 'Continuar',
      ticketEur,
      mechanism,
      promise,
      headline: promise,
      subheadline: `Construído sobre o mecanismo ${mechanism}, pronto para execução imediata sem curva de aprendizagem.`,
      bullets: [
        'Sistema principal pronto a duplicar em 10 minutos',
        'Guia passo-a-passo orientado a resultados práticos',
        'Suporte estrutural e atualizações incluídas',
      ],
      guarantee: 'Garantia incondicional de 14 dias.',
      ctaText: `Aceder agora por ${formatCurrencyByRegion(ticketEur, region)}`,
      orderBumpTitle,
      orderBumpPriceEur,
    };
    onCreateProject(newProject);
  };

  return (
    <div className="flex flex-col gap-gutter-xl">
      <section className="flex flex-col gap-gutter-xs max-w-2xl">
        <span className="font-mono text-mono-sm text-on-surface-variant uppercase tracking-wider">
          Motor de Concepções · Diferenciação de Mecanismo
        </span>
        <h1 className="font-headline text-display-lg-mobile lg:text-headline-lg text-on-surface">
          Motor de Concepções
        </h1>
        <p className="font-body text-body-md text-on-surface-variant">
          Defina a promessa central, o mecanismo único proprietário e a escada de valor antes de gerar a página de vendas.
        </p>
        {draftSourceLabel && (
          <div className="mt-1 inline-flex items-center gap-2 px-3 py-1.5 rounded bg-surface-container border border-primary/50 font-mono text-mono-sm text-on-surface self-start">
            <span className="w-2 h-2 rounded-full bg-positive shrink-0" aria-hidden="true" />
            <span>{draftSourceLabel}</span>
          </div>
        )}
      </section>

      <form
        onSubmit={handleSaveProject}
        className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-lg items-start"
      >
        <div className="xl:col-span-7 bg-surface-container border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-lg text-on-surface">Nome do produto</span>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-lg text-on-surface">Nicho</span>
              <input
                type="text"
                required
                value={niche}
                onChange={(e) => setNiche(e.target.value)}
                className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-lg text-on-surface">Promessa principal</span>
            <textarea
              rows={2}
              required
              value={promise}
              onChange={(e) => setPromise(e.target.value)}
              className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-lg text-on-surface">
              Mecanismo único de diferenciação
            </span>
            <input
              type="text"
              required
              value={mechanism}
              onChange={(e) => setMechanism(e.target.value)}
              className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-lg text-on-surface">Ticket (EUR base)</span>
              <input
                type="number"
                min={5}
                max={97}
                value={ticketEur}
                onChange={(e) => setTicketEur(Number(e.target.value))}
                className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 font-mono text-body-md text-on-surface focus:border-primary focus:outline-none"
              />
            </label>

            <label className="sm:col-span-2 flex flex-col gap-1.5">
              <span className="font-label text-label-lg text-on-surface">Order Bump</span>
              <input
                type="text"
                value={orderBumpTitle}
                onChange={(e) => setOrderBumpTitle(e.target.value)}
                className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
              />
            </label>
          </div>

          <div className="pt-gutter-sm flex flex-wrap items-center justify-end gap-2">
            {onBuildOfferFromConception && (
              <button
                type="button"
                onClick={() =>
                  onBuildOfferFromConception({
                    title,
                    niche,
                    promise,
                    mechanism,
                    ticketEur,
                    orderBumpTitle,
                  })
                }
                className="px-4 py-2.5 rounded bg-surface-container-low border border-outline-variant hover:border-outline text-on-surface font-label text-label-lg transition-colors"
              >
                Construir oferta desta concepção
              </button>
            )}
            <button
              type="submit"
              className="px-5 py-2.5 rounded bg-primary text-on-primary hover:opacity-90 font-label text-label-lg transition-opacity"
            >
              Guardar concepção e avançar para Página →
            </button>
          </div>
        </div>

        {/* Live Blueprint Preview */}
        <aside className="xl:col-span-5 bg-surface-container border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between">
            <span className="font-mono text-mono-sm text-positive uppercase">
              Pré-visualização do Blueprint
            </span>
            <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
              AOV est. {formatCurrencyByRegion(ticketEur + orderBumpPriceEur * 0.4, region, 2)}
            </span>
          </div>

          <div className="p-gutter-md rounded bg-surface-container-low border border-outline-variant flex flex-col gap-gutter-sm">
            <span className="font-label text-label-sm text-primary">{niche}</span>
            <h2 className="font-headline text-headline-md text-on-surface">{title}</h2>
            <p className="font-body text-body-md text-on-surface">{promise}</p>
            <div className="pt-2 border-t border-outline-variant flex flex-col gap-1">
              <span className="font-mono text-mono-sm text-on-surface-variant">
                Mecanismo: <span className="text-on-surface">{mechanism}</span>
              </span>
              <span className="font-mono text-mono-sm text-on-surface-variant">
                Front-end: <span className="text-positive">{formatCurrencyByRegion(ticketEur, region)}</span> ·
                Bump: <span className="text-on-surface">{formatCurrencyByRegion(orderBumpPriceEur, region)}</span>
              </span>
            </div>
          </div>
        </aside>
      </form>
    </div>
  );
};

interface MyOffersViewProps {
  projects: ProductionProject[];
  region: RegionCode;
  onSelectProjectSection: (project: ProductionProject, section: NavSectionId) => void;
  onNavigate: (section: NavSectionId) => void;
}

export const MyOffersView: React.FC<MyOffersViewProps> = ({
  projects,
  region,
  onSelectProjectSection,
  onNavigate,
}) => {
  return (
    <div className="flex flex-col gap-gutter-xl">
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs max-w-2xl">
          <span className="font-mono text-mono-sm text-on-surface-variant uppercase tracking-wider">
            Portefólio Ativo · Esteira de Produção
          </span>
          <h1 className="font-headline text-display-lg-mobile lg:text-headline-lg text-on-surface">
            Minhas Ofertas
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Acompanhe cada produto desde a concepção do mecanismo até ao checkout publicado.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('conceptions')}
          className="inline-flex items-center gap-gutter-xs px-4 py-2.5 rounded bg-primary text-on-primary hover:opacity-90 font-label text-label-lg transition-opacity self-start"
        >
          <span>+ Nova oferta</span>
        </button>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md">
        {projects.map((proj) => (
          <article
            key={proj.id}
            className="bg-surface-container border border-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md"
          >
            <div className="flex flex-col gap-gutter-sm">
              <div className="flex items-start justify-between gap-gutter-sm">
                <div>
                  <span className="font-mono text-mono-sm text-primary">{proj.niche}</span>
                  <h2 className="font-headline text-headline-md text-on-surface">{proj.title}</h2>
                </div>
                <span className="font-mono text-mono-md text-positive tabular-nums">
                  {formatCurrencyByRegion(proj.ticketEur, region)}
                </span>
              </div>

              <p className="font-body text-body-md text-on-surface-variant">{proj.promise}</p>

              <div className="flex flex-col gap-1.5 pt-1">
                <div className="flex items-center justify-between font-mono text-mono-sm">
                  <span className="text-on-surface-variant">{proj.stageLabel}</span>
                  <span className="text-on-surface tabular-nums">{proj.progress}%</span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-surface-container-high overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      proj.progress >= 85 ? 'bg-positive' : 'bg-primary'
                    }`}
                    style={{ width: `${proj.progress}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="pt-gutter-md border-t border-outline-variant flex flex-wrap items-center gap-gutter-sm">
              <button
                type="button"
                onClick={() => onSelectProjectSection(proj, 'sales-pages')}
                className="px-3 py-1.5 rounded bg-surface-container-low border border-outline-variant hover:border-outline text-on-surface font-label text-label-sm transition-colors"
              >
                Página de vendas
              </button>
              <button
                type="button"
                onClick={() => onSelectProjectSection(proj, 'creatives')}
                className="px-3 py-1.5 rounded bg-surface-container-low border border-outline-variant hover:border-outline text-on-surface font-label text-label-sm transition-colors"
              >
                Criativos
              </button>
              <button
                type="button"
                onClick={() => onSelectProjectSection(proj, 'deliverables')}
                className="px-3 py-1.5 rounded bg-surface-container-low border border-outline-variant hover:border-outline text-on-surface font-label text-label-sm transition-colors"
              >
                Entregável
              </button>
              <button
                type="button"
                onClick={() => onSelectProjectSection(proj, 'checkout')}
                className="ml-auto px-3 py-1.5 rounded bg-primary text-on-primary hover:opacity-90 font-label text-label-sm transition-opacity"
              >
                Checkout
              </button>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
};
