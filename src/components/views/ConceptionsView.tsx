import React, { useMemo, useRef, useState } from 'react';
import { formatCurrencyByRegion } from '../../data/radarData';
import {
  ConceptionProposal,
  ConceptionWorkspaceState,
  IdeaConcept,
  OfferRecord,
  RegionCode,
  UploadedCreativeFile,
  UploadedDocumentFile,
  WatchedOffer,
} from '../../types/radar';
import {
  combineTwoConceptions,
  runConceptionReinvention,
} from '../../utils/conceptionEngine';
import { formatFileSize } from '../../utils/offerBuilderEngine';

interface ConceptionsViewProps {
  workspace: ConceptionWorkspaceState;
  onChangeWorkspace: (next: ConceptionWorkspaceState) => void;
  ideas: IdeaConcept[];
  builtOffers: OfferRecord[];
  watchedOffers: WatchedOffer[];
  region: RegionCode;
  onTransformToOffer: (conception: ConceptionProposal, nicheHint: string) => void;
  onPlanDeliverables: (conception: ConceptionProposal) => void;
  onCreatePrototype: (conception: ConceptionProposal, nicheHint: string) => void;
}

export const ConceptionsView: React.FC<ConceptionsViewProps> = ({
  workspace,
  onChangeWorkspace,
  ideas,
  builtOffers,
  watchedOffers,
  region,
  onTransformToOffer,
  onPlanDeliverables,
  onCreatePrototype,
}) => {
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [editingProposalId, setEditingProposalId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<ConceptionProposal | null>(null);

  const creativeInputRef = useRef<HTMLInputElement | null>(null);
  const documentInputRef = useRef<HTMLInputElement | null>(null);
  const fullSpecRef = useRef<HTMLDivElement | null>(null);

  const visibleProposals = useMemo(
    () => workspace.proposals.filter((p) => p.status !== 'rejeitada'),
    [workspace.proposals]
  );

  const rejectedCount = useMemo(
    () => workspace.proposals.filter((p) => p.status === 'rejeitada').length,
    [workspace.proposals]
  );

  const activeProposal = useMemo(
    () =>
      visibleProposals.find((p) => p.id === workspace.activeProposalId) ||
      visibleProposals[0] ||
      null,
    [visibleProposals, workspace.activeProposalId]
  );

  const approvedProposal = useMemo(
    () =>
      workspace.proposals.find(
        (p) => p.id === workspace.approvedConceptionId && p.status === 'aprovada'
      ) ||
      workspace.proposals.find((p) => p.status === 'aprovada') ||
      null,
    [workspace.proposals, workspace.approvedConceptionId]
  );

  const handleUploadCreatives = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const loaded: UploadedCreativeFile[] = [];
    for (const file of Array.from(files)) {
      if (!file.type.startsWith('image/')) continue;
      const previewUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
        reader.onerror = () => resolve('');
        reader.readAsDataURL(file);
      });
      loaded.push({
        id: `conc-cr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: file.name,
        sizeBytes: file.size,
        mimeType: file.type,
        previewUrl,
      });
    }
    if (loaded.length > 0) {
      onChangeWorkspace({
        ...workspace,
        creatives: [...workspace.creatives, ...loaded],
      });
    }
  };

  const handleUploadDocuments = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const loaded: UploadedDocumentFile[] = Array.from(files).map((file) => ({
      id: `conc-doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: file.name,
      fileTypeLabel: file.name.split('.').pop()?.toUpperCase() || 'DOC',
      sizeBytes: file.size,
    }));
    if (loaded.length > 0) {
      onChangeWorkspace({
        ...workspace,
        documents: [...workspace.documents, ...loaded],
      });
    }
  };

  const handleImportIdea = (ideaId: string) => {
    const found = ideas.find((i) => i.id === ideaId);
    if (!found) return;
    const text = found.seasonalIdea
      ? `${found.title} — ${found.seasonalIdea.specificProblem}\nPromessa atual: ${found.seasonalIdea.suggestedPromise}\nFormato base: ${found.format}`
      : `${found.title} — ${found.painPoint}\nFormato atual: ${found.format}`;
    onChangeWorkspace({
      ...workspace,
      ideaInput: text,
      nicheHint: found.niche,
      importedSourceLabel: `Ideia importada: ${found.title}`,
    });
  };

  const handleImportExistingOffer = (compositeId: string) => {
    if (compositeId.startsWith('built:')) {
      const id = compositeId.replace('built:', '');
      const found = builtOffers.find((o) => o.id === id);
      if (!found) return;
      onChangeWorkspace({
        ...workspace,
        ideaInput: `${found.name} — Público: ${found.targetAudience}\nPromessa atual: ${found.promise}\nMecanismo atual: ${found.mechanism}`,
        nicheHint: found.niche,
        offerUrl: found.builderState.pageUrl || workspace.offerUrl,
        importedSourceLabel: `Oferta importada: ${found.name}`,
      });
    } else if (compositeId.startsWith('watched:')) {
      const id = compositeId.replace('watched:', '');
      const found = watchedOffers.find((o) => o.id === id);
      if (!found) return;
      onChangeWorkspace({
        ...workspace,
        ideaInput: `${found.title} — ${found.promise}\nMecanismo observado: ${found.mechanism}`,
        nicheHint: found.niche,
        offerUrl: found.url || workspace.offerUrl,
        importedSourceLabel: `Oferta monitorizada: ${found.title}`,
      });
    }
  };

  const handleAnalyzeAndReinvent = (overrideIdeaText?: string, overrideNiche?: string) => {
    const effectiveInput = (overrideIdeaText ?? workspace.ideaInput).trim();
    const hasFilesOrUrl =
      workspace.offerUrl.trim() !== '' ||
      workspace.creatives.length > 0 ||
      workspace.documents.length > 0;

    if (!effectiveInput && !hasFilesOrUrl) {
      setErrorMsg(
        'Descreva o que quer transformar em algo extraordinário, importe uma ideia/oferta ou anexe um link/ficheiro.'
      );
      return;
    }

    if (workspace.offerUrl.trim()) {
      try {
        new URL(workspace.offerUrl.trim());
      } catch {
        setErrorMsg('Insira um URL válido começando por http:// ou https:// no link da oferta.');
        return;
      }
    }

    setErrorMsg(null);
    const result = runConceptionReinvention({
      ideaInput: effectiveInput || `Oferta associada a ${workspace.offerUrl || 'ficheiros anexados'}`,
      offerUrl: workspace.offerUrl,
      creativesCount: workspace.creatives.length,
      documentsCount: workspace.documents.length,
      nicheHint: overrideNiche ?? workspace.nicheHint,
    });

    onChangeWorkspace({
      ...workspace,
      ideaInput: overrideIdeaText ?? workspace.ideaInput,
      nicheHint: result.inferredNiche,
      diagnostic: result.diagnostic,
      proposals: result.proposals,
      approvedConceptionId: null,
      selectedForCompareIds: [],
      activeProposalId: result.proposals[0]?.id || null,
      lastGeneratedForInput: effectiveInput || workspace.offerUrl,
      sourceNotices: result.sourceNotices,
    });
    setEditingProposalId(null);
    setEditDraft(null);
  };

  const handleApproveProposal = (proposalId: string) => {
    const nextProposals = workspace.proposals.map((p) => {
      if (p.id === proposalId) {
        return { ...p, status: 'aprovada' as const };
      }
      return p.status === 'aprovada' ? { ...p, status: 'disponivel' as const } : p;
    });
    onChangeWorkspace({
      ...workspace,
      proposals: nextProposals,
      approvedConceptionId: proposalId,
      activeProposalId: proposalId,
    });
  };

  const handleRejectProposal = (proposalId: string) => {
    const nextProposals = workspace.proposals.map((p) =>
      p.id === proposalId ? { ...p, status: 'rejeitada' as const } : p
    );
    const remaining = nextProposals.filter((p) => p.status !== 'rejeitada');
    onChangeWorkspace({
      ...workspace,
      proposals: nextProposals,
      approvedConceptionId:
        workspace.approvedConceptionId === proposalId ? null : workspace.approvedConceptionId,
      selectedForCompareIds: workspace.selectedForCompareIds.filter((id) => id !== proposalId),
      activeProposalId:
        workspace.activeProposalId === proposalId
          ? remaining[0]?.id || null
          : workspace.activeProposalId,
    });
  };

  const handleRestoreRejected = () => {
    onChangeWorkspace({
      ...workspace,
      proposals: workspace.proposals.map((p) =>
        p.status === 'rejeitada' ? { ...p, status: 'disponivel' as const } : p
      ),
    });
  };

  const handleToggleSelectForCombine = (proposalId: string) => {
    const exists = workspace.selectedForCompareIds.includes(proposalId);
    let next = exists
      ? workspace.selectedForCompareIds.filter((id) => id !== proposalId)
      : [...workspace.selectedForCompareIds, proposalId];
    if (next.length > 2) {
      next = next.slice(next.length - 2);
    }
    onChangeWorkspace({
      ...workspace,
      selectedForCompareIds: next,
    });
  };

  const handleCombineSelected = () => {
    if (workspace.selectedForCompareIds.length !== 2) return;
    const [idA, idB] = workspace.selectedForCompareIds;
    const pA = workspace.proposals.find((p) => p.id === idA);
    const pB = workspace.proposals.find((p) => p.id === idB);
    if (!pA || !pB) return;

    const combined = combineTwoConceptions(pA, pB);
    const demoted = workspace.proposals.map((p) =>
      p.status === 'aprovada' ? { ...p, status: 'disponivel' as const } : p
    );
    onChangeWorkspace({
      ...workspace,
      proposals: [combined, ...demoted],
      approvedConceptionId: combined.id,
      activeProposalId: combined.id,
      selectedForCompareIds: [],
    });
  };

  const handleStartEdit = (proposal: ConceptionProposal) => {
    setEditingProposalId(proposal.id);
    setEditDraft({ ...proposal, exactDeliverables: [...proposal.exactDeliverables] });
  };

  const handleSaveEdit = () => {
    if (!editDraft) return;
    const updated = workspace.proposals.map((p) =>
      p.id === editDraft.id ? editDraft : p
    );
    onChangeWorkspace({
      ...workspace,
      proposals: updated,
      activeProposalId: editDraft.id,
    });
    setEditingProposalId(null);
    setEditDraft(null);
  };

  const handleInspectProposal = (proposalId: string) => {
    onChangeWorkspace({ ...workspace, activeProposalId: proposalId });
    fullSpecRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="flex flex-col gap-gutter-xl">
      {/* Header */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs max-w-3xl">
          <span className="font-mono text-mono-sm text-on-surface-variant uppercase tracking-wider">
            Estrategista de Produtos Digitais · Reinvenção Estrutural
          </span>
          <h1 className="font-headline text-display-lg-mobile lg:text-headline-lg text-on-surface">
            Motor de Concepções
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Diagnostique problemas negligenciados e transforme ideias comuns em 5 formatos digitais tangíveis, com mecanismos e experiências de uso estruturalmente distintos.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            const sample = 'Quero vender um eBook de receitas caseiras.';
            handleAnalyzeAndReinvent(sample, 'Culinária Prática & Casa');
          }}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded bg-surface-container border border-outline-variant hover:border-primary text-on-surface font-label text-label-sm transition-colors self-start shrink-0"
        >
          <span className="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">
            science
          </span>
          <span>Testar exemplo: &ldquo;eBook de receitas caseiras&rdquo;</span>
        </button>
      </section>

      {/* 1. ENTRADA DA IDEIA */}
      <section className="bg-surface-container border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-headline text-headline-md text-on-surface">
              O que você quer transformar em algo extraordinário?
            </h2>
            <p className="font-body text-body-md text-on-surface-variant">
              Escreva uma ideia simples, cole a descrição de um produto, anexe materiais ou importe de outro módulo.
            </p>
          </div>
          {workspace.importedSourceLabel && (
            <span className="font-mono text-mono-sm px-2.5 py-1 rounded-sm bg-surface-container-low border border-primary/50 text-primary">
              {workspace.importedSourceLabel}
            </span>
          )}
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="rounded bg-error-container border border-error/50 px-3 py-2.5 flex items-center justify-between gap-2 text-on-error-container"
          >
            <span className="font-body text-body-md">{errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="font-label text-label-sm px-2 py-0.5 rounded bg-surface-container text-on-surface"
            >
              Fechar
            </button>
          </div>
        )}

        <textarea
          rows={4}
          aria-label="O que você quer transformar em algo extraordinário?"
          value={workspace.ideaInput}
          onChange={(e) =>
            onChangeWorkspace({ ...workspace, ideaInput: e.target.value })
          }
          placeholder='Ex.: "Receitas caseiras para famílias com pouco tempo." ou "Quero vender um eBook de receitas caseiras."'
          className="w-full rounded bg-surface-container-low border border-outline-variant px-3.5 py-3 text-body-lg text-on-surface placeholder:text-outline focus:border-primary focus:outline-none"
        />

        {/* Secondary Inputs: Imports, Offer URL, PDF/Creative */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-on-surface-variant">
              Importar do Gerador de Ideias
            </span>
            <select
              value=""
              onChange={(e) => {
                if (e.target.value) handleImportIdea(e.target.value);
              }}
              className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
            >
              <option value="">Selecionar ideia guardada ({ideas.length})…</option>
              {ideas.map((idea) => (
                <option key={idea.id} value={idea.id}>
                  {idea.title} ({idea.niche})
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-on-surface-variant">
              Importar oferta existente
            </span>
            <select
              value=""
              onChange={(e) => {
                if (e.target.value) handleImportExistingOffer(e.target.value);
              }}
              className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
            >
              <option value="">Selecionar oferta do catálogo…</option>
              {builtOffers.map((o) => (
                <option key={`built:${o.id}`} value={`built:${o.id}`}>
                  [Ofertas] {o.name} ({o.status})
                </option>
              ))}
              {watchedOffers.map((w) => (
                <option key={`watched:${w.id}`} value={`watched:${w.id}`}>
                  [Mineração] {w.title}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-on-surface-variant">
              Link de oferta (opcional)
            </span>
            <input
              type="url"
              value={workspace.offerUrl}
              onChange={(e) =>
                onChangeWorkspace({ ...workspace, offerUrl: e.target.value })
              }
              placeholder="https://exemplo.com/oferta"
              className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 font-mono text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:outline-none"
            />
          </label>
        </div>

        {/* File Attachments + Submit Row */}
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-2 border-t border-outline-variant">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={documentInputRef}
              type="file"
              accept=".pdf,.doc,.docx,.txt,.md"
              multiple
              className="hidden"
              onChange={(e) => {
                handleUploadDocuments(e.target.files);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => documentInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-surface-container-low border border-outline-variant hover:border-outline font-label text-label-sm text-on-surface"
            >
              <span className="material-symbols-outlined text-[16px] text-primary">upload_file</span>
              <span>Anexar PDF / Doc ({workspace.documents.length})</span>
            </button>

            <input
              ref={creativeInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                void handleUploadCreatives(e.target.files);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => creativeInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-surface-container-low border border-outline-variant hover:border-outline font-label text-label-sm text-on-surface"
            >
              <span className="material-symbols-outlined text-[16px] text-primary">image</span>
              <span>Anexar Criativo ({workspace.creatives.length})</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => handleAnalyzeAndReinvent()}
            className="px-5 py-2.5 rounded bg-primary text-on-primary hover:opacity-90 font-label text-label-lg transition-opacity inline-flex items-center gap-2 ml-auto"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              psychology
            </span>
            <span>Diagnosticar e Reinventar (5 Concepções)</span>
          </button>
        </div>

        {/* Attached Files Preview Strip */}
        {(workspace.documents.length > 0 || workspace.creatives.length > 0) && (
          <div className="flex flex-wrap gap-2 pt-1">
            {workspace.documents.map((d) => (
              <div
                key={d.id}
                className="inline-flex items-center gap-2 px-2.5 py-1 rounded bg-surface-container-low border border-outline-variant text-[12px]"
              >
                <span className="font-mono text-primary">{d.fileTypeLabel}</span>
                <span className="text-on-surface">{d.name}</span>
                <span className="font-mono text-on-surface-variant">{formatFileSize(d.sizeBytes)}</span>
                <button
                  type="button"
                  aria-label={`Remover ${d.name}`}
                  onClick={() =>
                    onChangeWorkspace({
                      ...workspace,
                      documents: workspace.documents.filter((item) => item.id !== d.id),
                    })
                  }
                  className="text-on-surface-variant hover:text-error"
                >
                  ×
                </button>
              </div>
            ))}
            {workspace.creatives.map((c) => (
              <div
                key={c.id}
                className="inline-flex items-center gap-2 px-2 py-1 rounded bg-surface-container-low border border-outline-variant text-[12px]"
              >
                {c.previewUrl && (
                  <img
                    src={c.previewUrl}
                    alt={c.name}
                    className="w-6 h-6 object-cover rounded-sm"
                  />
                )}
                <span className="text-on-surface">{c.name}</span>
                <button
                  type="button"
                  aria-label={`Remover ${c.name}`}
                  onClick={() =>
                    onChangeWorkspace({
                      ...workspace,
                      creatives: workspace.creatives.filter((item) => item.id !== c.id),
                    })
                  }
                  className="text-on-surface-variant hover:text-error"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Empty State Prompt Before First Run */}
      {!workspace.diagnostic && (
        <section className="rounded-md border border-dashed border-outline bg-surface-container-low p-gutter-xl text-center flex flex-col items-center gap-3">
          <span className="material-symbols-outlined text-[28px] text-primary">psychology</span>
          <h2 className="font-headline text-headline-md text-on-surface">
            Pronto para reinventar uma ideia comum
          </h2>
          <p className="font-body text-body-md text-on-surface-variant max-w-xl">
            Escreva acima ou clique em &ldquo;Testar exemplo: eBook de receitas caseiras&rdquo; para ver o diagnóstico estratégico completo e 5 produtos digitais estruturalmente diferentes.
          </p>
        </section>
      )}

      {/* 2. DIAGNÓSTICO ESTRATÉGICO */}
      {workspace.diagnostic && (
        <section className="flex flex-col gap-gutter-md">
          <div className="rounded bg-surface-container-low border border-primary/50 p-gutter-md flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px] text-primary">science</span>
              <span className="font-label text-label-lg text-on-surface">
                Diagnóstico Estratégico · Modo demonstrativo
              </span>
            </div>
            <ul className="flex flex-col gap-0.5 pl-6">
              {workspace.sourceNotices.map((n, i) => (
                <li key={i} className="font-body text-[12px] text-on-surface-variant">
                  • {n}
                </li>
              ))}
            </ul>
          </div>

          <article className="bg-surface-container border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
            <header className="flex flex-wrap items-center justify-between gap-2 pb-gutter-sm border-b border-outline-variant">
              <div>
                <span className="font-mono text-mono-sm text-primary uppercase">
                  Etapa 2 · Leitura de Fricções &amp; Oportunidades
                </span>
                <h2 className="font-headline text-headline-md text-on-surface">
                  Diagnóstico Estratégico — {workspace.nicheHint}
                </h2>
              </div>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
              <div className="p-3 rounded bg-surface-container-low border border-outline-variant flex flex-col gap-1">
                <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                  Público e contexto de utilização
                </span>
                <p className="font-body text-body-md text-on-surface">
                  {workspace.diagnostic.audienceAndContext}
                </p>
              </div>

              <div className="p-3 rounded bg-surface-container-low border border-outline-variant flex flex-col gap-1">
                <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                  Problema aparente
                </span>
                <p className="font-body text-body-md text-on-surface">
                  {workspace.diagnostic.apparentProblem}
                </p>
              </div>

              <div className="p-3 rounded bg-surface-container-low border border-primary/50 flex flex-col gap-1">
                <span className="font-mono text-mono-sm text-primary uppercase">
                  Problema específico / negligenciado
                </span>
                <p className="font-body text-body-md text-on-surface">
                  {workspace.diagnostic.neglectedProblem}
                </p>
              </div>

              <div className="p-3 rounded bg-surface-container-low border border-outline-variant flex flex-col gap-1">
                <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                  Soluções tradicionais
                </span>
                <p className="font-body text-body-md text-on-surface-variant">
                  {workspace.diagnostic.traditionalSolutions}
                </p>
              </div>

              <div className="p-3 rounded bg-surface-container-low border border-outline-variant flex flex-col gap-1">
                <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                  Dificuldades das soluções atuais
                </span>
                <ul className="flex flex-col gap-1 font-body text-[12px] text-on-surface">
                  {workspace.diagnostic.usageFrictions.map((f, i) => (
                    <li key={i}>• {f}</li>
                  ))}
                </ul>
              </div>

              <div className="p-3 rounded bg-surface-container-low border border-outline-variant flex flex-col gap-1">
                <span className="font-mono text-mono-sm text-positive uppercase">
                  Oportunidades de simplificação
                </span>
                <ul className="flex flex-col gap-1 font-body text-[12px] text-on-surface">
                  {workspace.diagnostic.simplificationOpportunities.map((s, i) => (
                    <li key={i}>✓ {s}</li>
                  ))}
                </ul>
              </div>

              <div className="p-3 rounded bg-surface-container-low border border-outline-variant flex flex-col gap-1">
                <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                  Mecanismos de diferenciação possíveis
                </span>
                <ul className="flex flex-col gap-1 font-body text-[12px] text-on-surface">
                  {workspace.diagnostic.differentiationMechanisms.map((m, i) => (
                    <li key={i}>• {m}</li>
                  ))}
                </ul>
              </div>

              <div className="p-3 rounded bg-surface-container-low border border-outline-variant flex flex-col gap-1">
                <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                  Potencial de tangibilização
                </span>
                <p className="font-body text-body-md text-on-surface">
                  {workspace.diagnostic.tangibilizationPotential}
                </p>
              </div>

              <div className="p-3 rounded bg-surface-container-low border border-outline-variant flex flex-col gap-1">
                <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                  Viabilidade de produção digital
                </span>
                <p className="font-body text-body-md text-on-surface">
                  {workspace.diagnostic.digitalProductionViability}
                </p>
              </div>
            </div>

            {/* Market Validation Explicit Caveat */}
            <div className="rounded bg-surface-container-low border border-outline-variant p-3 flex flex-col gap-1">
              <span className="font-mono text-mono-sm text-primary uppercase">
                Hipóteses que exigem validação de mercado (não são factos comprovados)
              </span>
              <ul className="flex flex-col gap-0.5 font-body text-[12px] text-on-surface-variant">
                {workspace.diagnostic.validationNeededNotice.map((v, i) => (
                  <li key={i}>• {v}</li>
                ))}
              </ul>
            </div>
          </article>
        </section>
      )}

      {/* 3 & 6. COMPARAÇÃO DAS 5 CONCEPÇÕES */}
      {workspace.proposals.length > 0 && (
        <section className="flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div>
              <span className="font-mono text-mono-sm text-primary uppercase">
                Motor de Reinvenção · Avaliação Heurística Explicada
              </span>
              <h2 className="font-headline text-headline-md text-on-surface">
                Comparação de {visibleProposals.length} Concepções Estruturalmente Distintas
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {rejectedCount > 0 && (
                <button
                  type="button"
                  onClick={handleRestoreRejected}
                  className="px-3 py-1.5 rounded bg-surface-container border border-outline-variant text-on-surface-variant hover:text-on-surface font-label text-label-sm"
                >
                  Restaurar rejeitadas ({rejectedCount})
                </button>
              )}

              {workspace.selectedForCompareIds.length === 2 && (
                <button
                  type="button"
                  onClick={handleCombineSelected}
                  className="px-3.5 py-2 rounded bg-positive text-on-positive font-label text-label-sm hover:opacity-90"
                >
                  Combinar 2 concepções selecionadas
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-gutter-md">
            {visibleProposals.map((p) => {
              const isApproved = p.status === 'aprovada';
              const isSelectedCombine = workspace.selectedForCompareIds.includes(p.id);
              const isInspecting = activeProposal?.id === p.id;

              return (
                <article
                  key={p.id}
                  className={`bg-surface-container border rounded-md p-gutter-md flex flex-col justify-between gap-gutter-sm transition-colors ${
                    isApproved
                      ? 'border-positive/70'
                      : isInspecting
                      ? 'border-primary'
                      : 'border-outline-variant'
                  }`}
                >
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-mono-sm text-primary uppercase">
                        {p.indexLabel}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {isApproved && (
                          <span className="font-label text-[11px] px-2 py-0.5 rounded-sm bg-positive-container text-positive">
                            Aprovada
                          </span>
                        )}
                        <span className="font-mono text-[11px] px-2 py-0.5 rounded-sm bg-surface-container-low border border-outline-variant text-on-surface">
                          {formatCurrencyByRegion(p.priceEstimateNumericEur, region)} (est.)
                        </span>
                      </div>
                    </div>

                    <h3 className="font-headline text-title-md text-on-surface">
                      {p.provisionalName}
                    </h3>

                    <span className="font-mono text-[11px] text-positive">
                      Formato: {p.tangibleFormatTag}
                    </span>

                    <p className="font-body text-[12px] text-on-surface-variant">
                      <strong className="text-on-surface">Mudança estrutural:</strong>{' '}
                      {p.structuralShiftSummary}
                    </p>

                    <p className="font-body text-[12px] text-on-surface-variant">
                      <strong className="text-on-surface">Por que difere do tradicional:</strong>{' '}
                      {p.whyDifferentFromConventional}
                    </p>

                    {/* 6 Heuristic Dimensions */}
                    <div className="mt-1 p-2.5 rounded bg-surface-container-low border border-outline-variant grid grid-cols-1 gap-1.5 text-[11px]">
                      {[
                        { label: 'Originalidade', data: p.heuristics.originality },
                        { label: 'Clareza mecanismo', data: p.heuristics.mechanismClarity },
                        { label: 'Facilidade de uso', data: p.heuristics.easeOfUse },
                        { label: 'Facilidade produção', data: p.heuristics.productionEase },
                        { label: 'Demonstração visual', data: p.heuristics.visualDemoCapability },
                        { label: 'Adequação público', data: p.heuristics.audienceFit },
                      ].map((h) => (
                        <div key={h.label} className="flex flex-col">
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-on-surface-variant">{h.label}</span>
                            <span className="font-mono text-on-surface">{h.data.level}</span>
                          </div>
                          <span className="text-on-surface-variant/80">{h.data.reason}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Card Actions: Inspect, Approve, Combine Checkbox, Reject */}
                  <footer className="pt-2 border-t border-outline-variant flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleInspectProposal(p.id)}
                      className="px-2.5 py-1.5 rounded bg-surface-container-low border border-outline-variant hover:border-outline font-label text-label-sm text-on-surface"
                    >
                      Ver 14 campos
                    </button>

                    <button
                      type="button"
                      onClick={() => handleApproveProposal(p.id)}
                      className={`px-2.5 py-1.5 rounded font-label text-label-sm border ${
                        isApproved
                          ? 'bg-positive-container border-positive/50 text-positive'
                          : 'bg-primary border-primary text-on-primary hover:opacity-90'
                      }`}
                    >
                      {isApproved ? 'Aprovada' : 'Aprovar'}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleSelectForCombine(p.id)}
                      className={`px-2.5 py-1.5 rounded font-label text-label-sm border ${
                        isSelectedCombine
                          ? 'bg-surface-container-high border-primary text-primary'
                          : 'bg-surface-container-low border-outline-variant text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {isSelectedCombine ? 'Selecionada p/ combinar' : 'Combinar'}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleRejectProposal(p.id)}
                      className="ml-auto px-2.5 py-1.5 rounded bg-surface-container-low border border-outline-variant hover:border-error/60 text-on-surface-variant hover:text-error font-label text-label-sm"
                    >
                      Rejeitar
                    </button>
                  </footer>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* 4 & 5. FICHA COMPLETA DE CADA CONCEPÇÃO (14 CAMPOS OBRIGATÓRIOS + EDIÇÃO) */}
      {activeProposal && (
        <section
          ref={fullSpecRef}
          className="bg-surface-container border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md"
        >
          <header className="flex flex-wrap items-center justify-between gap-2 pb-gutter-sm border-b border-outline-variant">
            <div className="flex flex-col gap-1">
              <span className="font-mono text-mono-sm text-primary uppercase">
                Ficha Completa (14 Campos) · Tangibilização Prática
              </span>
              <h2 className="font-headline text-headline-md text-on-surface">
                {activeProposal.provisionalName}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {visibleProposals.map((vp) => (
                <button
                  key={vp.id}
                  type="button"
                  onClick={() =>
                    onChangeWorkspace({ ...workspace, activeProposalId: vp.id })
                  }
                  className={`px-2.5 py-1 rounded-sm font-mono text-mono-sm border ${
                    activeProposal.id === vp.id
                      ? 'bg-primary border-primary text-on-primary'
                      : 'bg-surface-container-low border-outline-variant text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {vp.indexLabel.replace('Concepção ', '#')}
                </button>
              ))}

              <button
                type="button"
                onClick={() => handleStartEdit(activeProposal)}
                className="ml-2 px-3 py-1.5 rounded bg-surface-container-high border border-outline-variant hover:border-outline font-label text-label-sm text-on-surface"
              >
                Editar concepção
              </button>
            </div>
          </header>

          {editingProposalId === activeProposal.id && editDraft ? (
            <div className="flex flex-col gap-gutter-md">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                <label className="flex flex-col gap-1">
                  <span className="font-mono text-mono-sm text-on-surface-variant">
                    1. Nome provisório
                  </span>
                  <input
                    type="text"
                    value={editDraft.provisionalName}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, provisionalName: e.target.value })
                    }
                    className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-mono text-mono-sm text-on-surface-variant">
                    2. Público específico
                  </span>
                  <input
                    type="text"
                    value={editDraft.specificAudience}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, specificAudience: e.target.value })
                    }
                    className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-mono text-mono-sm text-on-surface-variant">
                    3. Problema negligenciado
                  </span>
                  <textarea
                    rows={2}
                    value={editDraft.neglectedProblem}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, neglectedProblem: e.target.value })
                    }
                    className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-mono text-mono-sm text-on-surface-variant">
                    4. Insight de diferenciação
                  </span>
                  <textarea
                    rows={2}
                    value={editDraft.differentiationInsight}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, differentiationInsight: e.target.value })
                    }
                    className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-mono text-mono-sm text-on-surface-variant">
                    5. Mecanismo único proposto
                  </span>
                  <input
                    type="text"
                    value={editDraft.uniqueMechanism}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, uniqueMechanism: e.target.value })
                    }
                    className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-mono text-mono-sm text-on-surface-variant">
                    13. Preço base estimado (EUR)
                  </span>
                  <input
                    type="number"
                    min={5}
                    max={250}
                    value={editDraft.priceEstimateNumericEur}
                    onChange={(e) =>
                      setEditDraft({
                        ...editDraft,
                        priceEstimateNumericEur: Number(e.target.value) || 19,
                        priceEstimateText: `€ ${Number(e.target.value) || 19} (estimativa editada)`,
                      })
                    }
                    className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 font-mono text-body-md text-on-surface"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1">
                <span className="font-mono text-mono-sm text-on-surface-variant">
                  6. Como funciona na prática
                </span>
                <textarea
                  rows={3}
                  value={editDraft.howItWorksInPractice}
                  onChange={(e) =>
                    setEditDraft({ ...editDraft, howItWorksInPractice: e.target.value })
                  }
                  className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-mono text-mono-sm text-on-surface-variant">
                  8. Lista exata dos entregáveis (1 por linha)
                </span>
                <textarea
                  rows={3}
                  value={editDraft.exactDeliverables.join('\n')}
                  onChange={(e) =>
                    setEditDraft({
                      ...editDraft,
                      exactDeliverables: e.target.value
                        .split('\n')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                  className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface"
                />
              </label>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingProposalId(null);
                    setEditDraft(null);
                  }}
                  className="px-4 py-2 rounded bg-surface-container-low border border-outline-variant text-on-surface font-label text-label-sm"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleSaveEdit}
                  className="px-4 py-2 rounded bg-primary text-on-primary font-label text-label-sm"
                >
                  Guardar edição da concepção
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md text-body-md">
              <div className="p-3 rounded bg-surface-container-low border border-outline-variant">
                <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                  1. Nome provisório
                </span>
                <p className="text-on-surface font-title mt-0.5">{activeProposal.provisionalName}</p>
              </div>

              <div className="p-3 rounded bg-surface-container-low border border-outline-variant">
                <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                  2. Público específico
                </span>
                <p className="text-on-surface mt-0.5">{activeProposal.specificAudience}</p>
              </div>

              <div className="p-3 rounded bg-surface-container-low border border-outline-variant">
                <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                  3. Problema negligenciado
                </span>
                <p className="text-on-surface mt-0.5">{activeProposal.neglectedProblem}</p>
              </div>

              <div className="p-3 rounded bg-surface-container-low border border-outline-variant">
                <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                  4. Insight de diferenciação
                </span>
                <p className="text-on-surface mt-0.5">{activeProposal.differentiationInsight}</p>
              </div>

              <div className="p-3 rounded bg-surface-container-low border border-primary/50">
                <span className="font-mono text-mono-sm text-primary uppercase">
                  5. Mecanismo único proposto
                </span>
                <p className="text-on-surface font-title mt-0.5">{activeProposal.uniqueMechanism}</p>
              </div>

              <div className="p-3 rounded bg-surface-container-low border border-outline-variant">
                <span className="font-mono text-mono-sm text-positive uppercase">
                  7. Resultado concreto esperado
                </span>
                <p className="text-on-surface mt-0.5">{activeProposal.concreteExpectedResult}</p>
              </div>

              <div className="md:col-span-2 p-3 rounded bg-surface-container-low border border-outline-variant">
                <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                  6. Como funciona na prática
                </span>
                <p className="text-on-surface mt-0.5 whitespace-pre-line">
                  {activeProposal.howItWorksInPractice}
                </p>
              </div>

              <div className="p-3 rounded bg-surface-container-low border border-outline-variant">
                <span className="font-mono text-mono-sm text-primary uppercase">
                  8. Lista exata dos entregáveis
                </span>
                <ul className="mt-1 flex flex-col gap-1 text-on-surface">
                  {activeProposal.exactDeliverables.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="font-mono text-positive">0{idx + 1}</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="p-3 rounded bg-surface-container-low border border-outline-variant">
                <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                  9. Exemplo de utilização pelo comprador
                </span>
                <p className="text-on-surface mt-0.5">{activeProposal.buyerUsageExample}</p>
              </div>

              <div className="p-3 rounded bg-surface-container-low border border-outline-variant">
                <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                  10. Benefícios e limitações
                </span>
                <div className="mt-1 flex flex-col gap-1 text-[12px]">
                  {activeProposal.benefits.map((b, i) => (
                    <span key={`b-${i}`} className="text-on-surface">
                      + {b}
                    </span>
                  ))}
                  {activeProposal.limitations.map((l, i) => (
                    <span key={`l-${i}`} className="text-on-surface-variant">
                      − Limitação: {l}
                    </span>
                  ))}
                </div>
              </div>

              <div className="p-3 rounded bg-surface-container-low border border-outline-variant">
                <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                  11. Dificuldade de produção
                </span>
                <p className="text-on-surface mt-0.5">
                  <strong>{activeProposal.productionDifficulty}</strong> —{' '}
                  {activeProposal.productionDifficultyReason}
                </p>
              </div>

              <div className="p-3 rounded bg-surface-container-low border border-outline-variant">
                <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                  12. Hipóteses a validar
                </span>
                <ul className="mt-1 flex flex-col gap-1 text-[12px] text-on-surface-variant">
                  {activeProposal.hypothesesToValidate.map((h, i) => (
                    <li key={i}>• {h}</li>
                  ))}
                </ul>
              </div>

              <div className="p-3 rounded bg-surface-container-low border border-outline-variant flex flex-col gap-2">
                <div>
                  <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                    13. Sugestão de preço (estimativa)
                  </span>
                  <p className="font-mono text-positive mt-0.5">
                    {activeProposal.priceEstimateText}
                  </p>
                </div>
                <div>
                  <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                    14. Potencial de adaptação a outros mercados
                  </span>
                  <p className="text-on-surface text-[12px] mt-0.5">
                    {activeProposal.marketAdaptationPotential}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* 7. TRANSFORMAR EM PRODUTO */}
          <footer className="pt-gutter-md border-t border-outline-variant flex flex-col gap-gutter-sm">
            {!approvedProposal ? (
              <div className="flex flex-wrap items-center justify-between gap-2 bg-surface-container-low border border-outline-variant rounded p-3">
                <span className="font-body text-body-md text-on-surface-variant">
                  Aprove esta ou outra concepção para desbloquear o envio direto para Ofertas, Entregáveis e Protótipo.
                </span>
                <button
                  type="button"
                  onClick={() => handleApproveProposal(activeProposal.id)}
                  className="px-4 py-2 rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90"
                >
                  Aprovar esta concepção
                </button>
              </div>
            ) : (
              <div className="bg-surface-container-low border border-positive/50 rounded-md p-gutter-md flex flex-col gap-gutter-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-positive shrink-0" aria-hidden="true" />
                    <span className="font-label text-label-lg text-on-surface">
                      Concepção aprovada: {approvedProposal.provisionalName}
                    </span>
                  </div>
                  <span className="font-mono text-mono-sm text-positive">
                    Mecanismo: {approvedProposal.uniqueMechanism}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onTransformToOffer(approvedProposal, workspace.nicheHint)}
                    className="px-4 py-2.5 rounded bg-primary text-on-primary hover:opacity-90 font-label text-label-lg transition-opacity inline-flex items-center gap-2"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      inventory_2
                    </span>
                    <span>Transformar esta concepção em oferta</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onPlanDeliverables(approvedProposal)}
                    className="px-4 py-2.5 rounded bg-surface-container border border-outline-variant hover:border-outline text-on-surface font-label text-label-lg transition-colors inline-flex items-center gap-2"
                  >
                    <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
                      folder_zip
                    </span>
                    <span>Planear entregáveis</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onCreatePrototype(approvedProposal, workspace.nicheHint)}
                    className="px-4 py-2.5 rounded bg-surface-container border border-outline-variant hover:border-outline text-on-surface font-label text-label-lg transition-colors inline-flex items-center gap-2"
                  >
                    <span className="material-symbols-outlined text-[18px] text-positive" aria-hidden="true">
                      web
                    </span>
                    <span>Criar protótipo</span>
                  </button>
                </div>
              </div>
            )}
          </footer>
        </section>
      )}
    </div>
  );
};
