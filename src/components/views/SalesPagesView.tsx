import React, { useMemo, useRef, useState } from 'react';
import {
  DeliverableItem,
  NavSectionId,
  ProductBonusItem,
  ProductHubRecord,
  ProductOrderBumpItem,
  ProductPipelineStageKey,
  ProductTestimonial,
  RegionCode,
  SalesPageBlock,
  SalesPageRecord,
  SalesPageStatus,
  SalesPageTemplateId,
  TestimonialFormatKind,
} from '../../types/radar';
import {
  buildImagePlanForPage,
  formatProductPrice,
  generateStandaloneSalesPageHtml,
  TEMPLATE_LIBRARY,
} from '../../utils/salesPageEngine';
import { NewSalesPageModal } from '../modals/NewSalesPageModal';
import { SalesPagePreviewRenderer } from '../sales-pages/SalesPagePreviewRenderer';
import { PageClonerPanel, type ClonerProject } from '../sales-pages/PageClonerPanel';
import { checkPage, renderOrderedPageHtml } from '../../lib/pages/blueprint';

interface SalesPagesViewProps {
  products: ProductHubRecord[];
  pages: SalesPageRecord[];
  selectedPageId: string | null;
  deliverables: DeliverableItem[];
  region: RegionCode;
  onSelectPageId: (id: string | null) => void;
  onCreatePageFromProduct: (productId: string, templateId: SalesPageTemplateId) => void;
  onCreateManualPage: (title: string) => void;
  onCreatePageFromTemplate: (title: string, templateId: SalesPageTemplateId) => void;
  onImportPageHtmlOrZip: (fileName: string, content: string, isZip: boolean) => void;
  onUpdatePage: (updated: SalesPageRecord) => void;
  onSyncPageWithProduct: (pageId: string) => void;
  onGenerateCreativesFromPage: (page: SalesPageRecord) => void;
  onNavigateModule: (section: NavSectionId) => void;
  onUpdateProductFromPage?: (page: SalesPageRecord) => void;
  /** M8: clonador de estrutura e duplicação. */
  clonerProjects?: ClonerProject[];
  clonerRequest?: { url?: string; projectId?: string; nonce: number } | null;
  onCreatePageFromStructure?: (page: SalesPageRecord) => void;
  onDuplicatePage?: (page: SalesPageRecord) => void;
}

type PageStatusTab = 'Todas' | 'Rascunhos' | 'Em edição' | 'Publicadas' | 'Arquivadas';
type EditorTab = 'content' | 'visual' | 'proof' | 'commercial';

const PIPELINE_STEPS: {
  key: ProductPipelineStageKey;
  label: string;
  section: NavSectionId;
}[] = [
  { key: 'idea', label: 'Ideia', section: 'ideas' },
  { key: 'conception', label: 'Concepção', section: 'conceptions' },
  { key: 'offer', label: 'Oferta', section: 'offers' },
  { key: 'deliverables', label: 'Entregáveis', section: 'deliverables' },
  { key: 'sales-page', label: 'Página de Vendas', section: 'sales-pages' },
  { key: 'creatives', label: 'Criativos', section: 'creatives' },
  { key: 'checkout', label: 'Checkout', section: 'checkout' },
];

export const SalesPagesView: React.FC<SalesPagesViewProps> = ({
  products,
  pages,
  selectedPageId,
  deliverables,
  onSelectPageId,
  onCreatePageFromProduct,
  onCreateManualPage,
  onCreatePageFromTemplate,
  onImportPageHtmlOrZip,
  onUpdatePage,
  onSyncPageWithProduct,
  onGenerateCreativesFromPage,
  onNavigateModule,
  onUpdateProductFromPage,
  clonerProjects = [],
  clonerRequest = null,
  onCreatePageFromStructure,
  onDuplicatePage,
}) => {
  const [clonerOpen, setClonerOpen] = useState<{ url?: string; projectId?: string; nonce: number } | null>(clonerRequest);
  const [lastClonerNonce, setLastClonerNonce] = useState(clonerRequest?.nonce ?? 0);
  if (clonerRequest && clonerRequest.nonce !== lastClonerNonce) {
    setLastClonerNonce(clonerRequest.nonce);
    setClonerOpen(clonerRequest);
  }
  const [showChecks, setShowChecks] = useState(false);
  const [statusFilter, setStatusFilter] = useState<PageStatusTab>('Todas');
  const [searchQuery, setSearchQuery] = useState('');
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [viewportMode, setViewportMode] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [editorTab, setEditorTab] = useState<EditorTab>('content');
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [imagePlanNotice, setImagePlanNotice] = useState<string | null>(null);
  const [versionLabelInput, setVersionLabelInput] = useState('');
  const [newBonusName, setNewBonusName] = useState('');
  const [newBonusDesc, setNewBonusDesc] = useState('');
  const [newBumpName, setNewBumpName] = useState('');
  const [newBumpPrice, setNewBumpPrice] = useState('9');
  const [newTestAuthor, setNewTestAuthor] = useState('');
  const [newTestContext, setNewTestContext] = useState('');
  const [newTestText, setNewTestText] = useState('');
  const [newTestPhotoUrl, setNewTestPhotoUrl] = useState('');
  const [newFaqQ, setNewFaqQ] = useState('');
  const [newFaqA, setNewFaqA] = useState('');
  const [exportHtmlPreview, setExportHtmlPreview] = useState<string | null>(null);

  const blockImageFileRef = useRef<HTMLInputElement | null>(null);
  const slotImageFileRef = useRef<HTMLInputElement | null>(null);
  const testimonialPhotoRef = useRef<HTMLInputElement | null>(null);
  const [pendingUploadSlotBlockId, setPendingUploadSlotBlockId] = useState<string | null>(
    null
  );

  const activePage = useMemo(
    () => pages.find((p) => p.id === selectedPageId) || null,
    [pages, selectedPageId]
  );

  const linkedProduct = useMemo(
    () =>
      activePage?.productId
        ? products.find((pr) => pr.id === activePage.productId) || products[0]
        : products[0],
    [activePage, products]
  );

  const tabCounts = useMemo(() => {
    return {
      Todas: pages.length,
      Rascunhos: pages.filter((p) => p.status === 'Rascunho').length,
      'Em edição': pages.filter((p) => p.status === 'Em edição').length,
      Publicadas: pages.filter((p) => p.status === 'Publicada').length,
      Arquivadas: pages.filter((p) => p.status === 'Arquivada').length,
    };
  }, [pages]);

  const filteredPages = useMemo(() => {
    return pages.filter((page) => {
      if (statusFilter === 'Rascunhos' && page.status !== 'Rascunho') return false;
      if (statusFilter === 'Em edição' && page.status !== 'Em edição') return false;
      if (statusFilter === 'Publicadas' && page.status !== 'Publicada') return false;
      if (statusFilter === 'Arquivadas' && page.status !== 'Arquivada') return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const prodName =
          products.find((pr) => pr.id === page.productId)?.name.toLowerCase() || '';
        return (
          page.pageTitle.toLowerCase().includes(q) ||
          prodName.includes(q) ||
          page.seoDescription.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [pages, statusFilter, searchQuery, products]);

  const activeBlock = useMemo(() => {
    if (!activePage) return null;
    return (
      activePage.blocks.find((b) => b.id === selectedBlockId) ||
      activePage.blocks[0] ||
      null
    );
  }, [activePage, selectedBlockId]);

  const readFileAsDataUrl = (file: File): Promise<string> =>
    new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () =>
        resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => resolve('');
      reader.readAsDataURL(file);
    });

  const commitPageUpdate = (
    updater: (prev: SalesPageRecord) => SalesPageRecord,
    feedbackText?: string
  ) => {
    if (!activePage) return;
    const next = {
      ...updater(activePage),
      updatedAt: new Date().toISOString(),
    };
    onUpdatePage(next);
    if (feedbackText) {
      setSaveFeedback(feedbackText);
      setTimeout(() => setSaveFeedback(null), 2600);
    }
  };

  const updateBlock = (
    blockId: string,
    patch: Partial<SalesPageBlock>,
    markManual = true
  ) => {
    commitPageUpdate((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b) =>
        b.id === blockId
          ? {
              ...b,
              ...patch,
              manuallyEdited: markManual ? true : b.manuallyEdited,
              needsWriting: markManual ? false : b.needsWriting,
            }
          : b
      ),
    }));
  };

  const moveBlock = (blockId: string, dir: -1 | 1) => {
    if (!activePage) return;
    const idx = activePage.blocks.findIndex((b) => b.id === blockId);
    const targetIdx = idx + dir;
    if (idx < 0 || targetIdx < 0 || targetIdx >= activePage.blocks.length) return;
    const copy = [...activePage.blocks];
    const [removed] = copy.splice(idx, 1);
    copy.splice(targetIdx, 0, removed);
    commitPageUpdate((prev) => ({ ...prev, blocks: copy }));
  };

  const addCustomBlock = () => {
    const newId = `blk-custom-${Date.now()}`;
    const newBlock: SalesPageBlock = {
      id: newId,
      type: 'custom-block',
      label: 'Bloco personalizado',
      visible: true,
      heading: 'Novo bloco de conteúdo',
      body: 'Escreva aqui informações complementares, detalhes técnicos ou reforço de valor.',
      manuallyEdited: true,
    };
    commitPageUpdate((prev) => ({
      ...prev,
      blocks: [...prev.blocks, newBlock],
    }));
    setSelectedBlockId(newId);
  };

  const handleSaveSnapshot = () => {
    if (!activePage) return;
    const label =
      versionLabelInput.trim() ||
      `Versão ${activePage.versions.length + 1} (${new Date().toLocaleTimeString('pt-PT', {
        hour: '2-digit',
        minute: '2-digit',
      })})`;
    commitPageUpdate(
      (prev) => ({
        ...prev,
        versions: [
          {
            id: `ver-${Date.now()}`,
            label,
            savedAt: new Date().toISOString(),
            blocks: JSON.parse(JSON.stringify(prev.blocks)),
            style: { ...prev.style },
            commercialConfig: { ...prev.commercialConfig },
          },
          ...prev.versions,
        ],
      }),
      'Alterações e versão guardadas.'
    );
    if (onUpdateProductFromPage && activePage.productId) {
      onUpdateProductFromPage(activePage);
    }
    setVersionLabelInput('');
  };

  const handleRestoreVersion = (versionId: string) => {
    if (!activePage) return;
    const snap = activePage.versions.find((v) => v.id === versionId);
    if (!snap) return;
    commitPageUpdate(
      (prev) => ({
        ...prev,
        // M8: o estado atual fica guardado antes de voltar atrás (rollback sem perdas)
        versions: [
          {
            id: `ver-${Date.now()}`,
            label: `Antes de restaurar "${snap.label}"`,
            savedAt: new Date().toISOString(),
            blocks: JSON.parse(JSON.stringify(prev.blocks)),
            style: { ...prev.style },
            commercialConfig: { ...prev.commercialConfig },
          },
          ...prev.versions,
        ],
        blocks: JSON.parse(JSON.stringify(snap.blocks)),
        style: { ...snap.style },
        commercialConfig: { ...snap.commercialConfig },
      }),
      `Versão "${snap.label}" restaurada.`
    );
  };

  const handleExportHtml = (force = false) => {
    if (!activePage) return;
    // M8: verificação de SEO/acessibilidade antes de exportar
    if (!force && checkPage(activePage).some((i) => i.level === 'error')) {
      setShowChecks(true);
      return;
    }
    const html =
      activePage.sourceMode === 'from-structure'
        ? renderOrderedPageHtml(activePage, activePage.commercialConfig.currencyCode === 'BRL' ? 'pt-BR' : 'pt')
        : generateStandaloneSalesPageHtml(activePage);
    setExportHtmlPreview(html);
    try {
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${activePage.slug || 'pagina-vendas'}.html`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      // Fallback: modal shows copyable code
    }
  };

  const handleBlockImageUpload = async (
    blockId: string,
    files: FileList | null
  ) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    const dataUrl = await readFileAsDataUrl(file);
    if (!dataUrl) return;
    updateBlock(blockId, {
      imageUrl: dataUrl,
      imageAlt: file.name.replace(/\.[^.]+$/, ''),
      customNote: `Imagem carregada manualmente: ${file.name}`,
    });
    commitPageUpdate((prev) => ({
      ...prev,
      visualAssets: [
        {
          id: `up-${Date.now()}`,
          slot: blockId.includes('hero') ? 'hero' : 'mockup',
          label: `Upload manual · ${file.name}`,
          imageUrl: dataUrl,
          alt: file.name,
          source: 'uploaded',
        },
        ...prev.visualAssets,
      ],
    }));
  };

  const renderPipelineTracker = (product?: ProductHubRecord) => {
    if (!product) return null;
    return (
      <section className="bg-surface-container border border-outline-variant rounded-md p-gutter-md flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-mono text-mono-sm text-primary uppercase">
              Fluxo do Produto · ID {product.id}
            </span>
            <span className="font-title text-title-md text-on-surface">
              {product.name}
            </span>
          </div>
          <span className="font-mono text-mono-sm text-on-surface-variant">
            Estado geral: <strong className="text-on-surface">{product.productionStatus}</strong>
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {PIPELINE_STEPS.map((st) => {
            const stageStatus = product.stageStatuses[st.key] || 'Pendente';
            const isCurrent = st.key === 'sales-page';
            return (
              <button
                key={st.key}
                type="button"
                onClick={() => onNavigateModule(st.section)}
                className={`text-left p-2.5 rounded border transition-colors ${
                  isCurrent
                    ? 'bg-surface-container-high border-primary'
                    : 'bg-surface-container-low border-outline-variant hover:border-outline'
                }`}
              >
                <div className="font-label text-label-sm text-on-surface truncate">
                  {st.label}
                </div>
                <div
                  className={`font-mono text-[11px] mt-0.5 truncate ${
                    stageStatus === 'Pronto' || stageStatus === 'Aprovado'
                      ? 'text-positive'
                      : stageStatus === 'Precisa de revisão'
                      ? 'text-primary'
                      : 'text-on-surface-variant'
                  }`}
                >
                  {stageStatus}
                </div>
              </button>
            );
          })}
        </div>
      </section>
    );
  };

  // ==================== LIST / LIBRARY VIEW ====================
  if (!activePage) {
    return (
      <div className="flex flex-col gap-gutter-xl">
        <section className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs max-w-2xl">
            <span className="font-mono text-mono-sm text-primary uppercase tracking-wider">
              Fábrica Automática · Conectada à Base Central
            </span>
            <h1 className="font-headline text-display-lg-mobile lg:text-headline-lg text-on-surface">
              Páginas de Vendas
            </h1>
            <p className="font-body text-body-md text-on-surface-variant">
              Monte páginas completas reutilizando automaticamente os dados, entregáveis, bónus e
              imagens dos seus produtos sem reescrever nada do zero.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsNewModalOpen(true)}
            className="px-5 py-2.5 rounded bg-primary text-on-primary hover:opacity-90 font-label text-label-lg whitespace-nowrap shrink-0 self-start md:self-auto"
          >
            + Criar nova página
          </button>
          {onCreatePageFromStructure && (
            <button
              type="button"
              onClick={() => setClonerOpen((c) => (c ? null : { nonce: Date.now() }))}
              aria-expanded={clonerOpen !== null}
              className="px-5 py-2.5 rounded bg-surface-container-high border border-primary/60 text-on-surface hover:border-primary font-label text-label-lg whitespace-nowrap shrink-0 self-start md:self-auto"
            >
              Clonador de estrutura
            </button>
          )}
        </section>

        {clonerOpen && onCreatePageFromStructure && (
          <PageClonerPanel
            key={clonerOpen.nonce}
            projects={clonerProjects}
            initialUrl={clonerOpen.url}
            initialProjectId={clonerOpen.projectId}
            onClose={() => setClonerOpen(null)}
            onCreate={(page) => {
              setClonerOpen(null);
              onCreatePageFromStructure(page);
            }}
          />
        )}

        {renderPipelineTracker(linkedProduct)}

        {/* Filter bar & Search */}
        <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-md">
          <div className="flex flex-wrap items-center gap-1.5 bg-surface-container border border-outline-variant rounded p-1">
            {(
              ['Todas', 'Rascunhos', 'Em edição', 'Publicadas', 'Arquivadas'] as PageStatusTab[]
            ).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1.5 rounded-sm font-label text-label-sm whitespace-nowrap transition-colors ${
                  statusFilter === tab
                    ? 'bg-surface-container-high text-on-surface'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {tab} ({tabCounts[tab]})
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-80">
            <span className="material-symbols-outlined text-[18px] text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2">
              search
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por página ou produto..."
              className="w-full rounded bg-surface-container border border-outline-variant pl-9 pr-3 py-2 text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:outline-none"
            />
          </div>
        </section>

        {/* Pages Grid */}
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
          {/* Action Card */}
          <button
            type="button"
            onClick={() => setIsNewModalOpen(true)}
            className="text-left bg-surface-container-low border border-dashed border-outline rounded-md p-gutter-lg flex flex-col justify-between gap-4 hover:border-primary transition-colors min-h-[220px]"
          >
            <div className="flex flex-col gap-2">
              <span className="w-10 h-10 rounded bg-primary/15 text-primary flex items-center justify-center">
                <span className="material-symbols-outlined text-[22px]">add_circle</span>
              </span>
              <h2 className="font-headline text-headline-md text-on-surface">
                + Criar nova página
              </h2>
              <p className="font-body text-body-md text-on-surface-variant">
                Selecione um produto existente para montar automaticamente ou escolha um template.
              </p>
            </div>
            <span className="font-label text-label-lg text-primary">
              Abrir assistente de criação →
            </span>
          </button>

          {filteredPages.map((page) => {
            const prod = products.find((pr) => pr.id === page.productId);
            const activePrice =
              page.commercialConfig.promoPrice ?? page.commercialConfig.originalPrice;
            const tpl = TEMPLATE_LIBRARY.find((t) => t.id === page.templateId);
            return (
              <article
                key={page.id}
                className="bg-surface-container border border-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md"
              >
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2 font-mono text-mono-sm">
                    <span className="text-on-surface-variant">
                      {tpl?.code || 'MODELO'} · {page.status}
                    </span>
                    <span className="text-positive tabular-nums">
                      {formatProductPrice(
                        activePrice,
                        page.commercialConfig.currencySymbol
                      )}
                    </span>
                  </div>

                  <h2 className="font-headline text-headline-md text-on-surface leading-snug">
                    {page.pageTitle}
                  </h2>

                  <p className="font-body text-body-md text-on-surface-variant line-clamp-2">
                    {page.seoDescription || 'Página pronta para personalização no editor visual.'}
                  </p>

                  <div className="pt-2 border-t border-outline-variant flex flex-wrap gap-x-3 gap-y-1 font-mono text-mono-sm text-on-surface-variant">
                    <span>Produto: {prod ? prod.name : 'Manual'}</span>
                    <span>·</span>
                    <span>{page.blocks.filter((b) => b.visible).length} secções ativas</span>
                    {page.pendingSyncNotice && (
                      <span className="text-primary font-semibold">
                        · Produto atualizado (rever sincronização)
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectPageId(page.id);
                      setSelectedBlockId(page.blocks[0]?.id || null);
                    }}
                    className="flex-1 px-3 py-2 rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90 text-center"
                  >
                    Abrir editor visual
                  </button>
                  <button
                    type="button"
                    onClick={() => onGenerateCreativesFromPage(page)}
                    className="px-3 py-2 rounded bg-surface-container-high border border-outline-variant text-on-surface font-label text-label-sm hover:border-outline"
                    title="Enviar dados desta página para o Estúdio de Criativos"
                  >
                    Criativos
                  </button>
                </div>
              </article>
            );
          })}
        </section>

        {/* Template Library Showcase */}
        <section className="bg-surface-container border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-1">
            <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
              Biblioteca Reutilizável
            </span>
            <h2 className="font-headline text-headline-md text-on-surface">
              Templates disponíveis
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
            {TEMPLATE_LIBRARY.map((tpl) => (
              <div
                key={tpl.id}
                className="p-gutter-md rounded bg-surface-container-low border border-outline-variant flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-mono-sm text-primary">{tpl.code}</span>
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-white/20"
                        style={{ backgroundColor: tpl.defaultStyle.canvasSurface }}
                      />
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-white/20"
                        style={{ backgroundColor: tpl.defaultStyle.primaryAccent }}
                      />
                    </div>
                  </div>
                  <h3 className="font-title text-title-md text-on-surface mt-1">
                    {tpl.name}
                  </h3>
                  <p className="font-body text-body-md text-on-surface-variant mt-1">
                    {tpl.description}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsNewModalOpen(true)}
                  className="self-start px-3 py-1.5 rounded bg-surface-container-high border border-outline-variant text-on-surface font-label text-label-sm hover:border-primary"
                >
                  Usar este modelo
                </button>
              </div>
            ))}
          </div>
        </section>

        <NewSalesPageModal
          isOpen={isNewModalOpen}
          products={products}
          deliverables={deliverables}
          onClose={() => setIsNewModalOpen(false)}
          onCreateFromProduct={(pid, tid) => {
            onCreatePageFromProduct(pid, tid);
          }}
          onCreateManual={onCreateManualPage}
          onCreateFromTemplate={onCreatePageFromTemplate}
          onImportHtmlOrZip={onImportPageHtmlOrZip}
        />
      </div>
    );
  }

  // ==================== VISUAL EDITOR VIEW ====================
  const imagePlan = buildImagePlanForPage(activePage, linkedProduct);
  const hasCheckoutUrl = activePage.commercialConfig.checkoutUrl.trim().length > 0;
  const hasFictionalTestimonials = activePage.testimonials.some(
    (t) => t.isFictionalDemo
  );
  const canMarkReady = hasCheckoutUrl && !hasFictionalTestimonials;

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Top Toolbar */}
      <section className="bg-surface-container border border-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => onSelectPageId(null)}
              className="px-3 py-1.5 rounded bg-surface-container-high border border-outline-variant text-on-surface font-label text-label-sm hover:border-outline"
            >
              ← Todas as páginas
            </button>

            <input
              type="text"
              value={activePage.pageTitle}
              onChange={(e) =>
                commitPageUpdate((prev) => ({
                  ...prev,
                  pageTitle: e.target.value,
                }))
              }
              aria-label="Título da página"
              className="rounded bg-surface-container-low border border-outline-variant px-3 py-1.5 font-title text-title-md text-on-surface focus:border-primary focus:outline-none min-w-[240px]"
            />

            <span className="font-mono text-mono-sm text-on-surface-variant">
              Estado: <strong className="text-on-surface">{activePage.status}</strong>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Viewport Switch */}
            <div className="inline-flex items-center bg-surface-container-low border border-outline-variant rounded p-0.5">
              <button
                type="button"
                onClick={() => setViewportMode('desktop')}
                className={`px-3 py-1.5 rounded-sm font-label text-label-sm ${
                  viewportMode === 'desktop'
                    ? 'bg-surface-container-high text-on-surface'
                    : 'text-on-surface-variant'
                }`}
              >
                Desktop
              </button>
              <button
                type="button"
                onClick={() => setViewportMode('mobile')}
                className={`px-3 py-1.5 rounded-sm font-label text-label-sm ${
                  viewportMode === 'mobile'
                    ? 'bg-surface-container-high text-on-surface'
                    : 'text-on-surface-variant'
                }`}
              >
                Telemóvel
              </button>
            </div>
            <button
              type="button"
              onClick={() => setViewportMode('tablet')}
              aria-pressed={viewportMode === 'tablet'}
              className={`px-3 py-1.5 rounded border border-outline-variant font-label text-label-sm ${
                viewportMode === 'tablet' ? 'bg-surface-container-high text-on-surface' : 'text-on-surface-variant'
              }`}
            >
              Tablet
            </button>

            <button
              type="button"
              aria-expanded={showChecks}
              onClick={() => setShowChecks((v) => !v)}
              className="px-3.5 py-2 rounded bg-surface-container-high border border-outline-variant text-on-surface font-label text-label-lg hover:border-outline"
            >
              Verificação ({checkPage(activePage).length})
            </button>

            {onDuplicatePage && (
              <button
                type="button"
                onClick={() => onDuplicatePage(activePage)}
                className="px-3.5 py-2 rounded bg-surface-container-high border border-outline-variant text-on-surface font-label text-label-lg hover:border-outline"
              >
                Duplicar página
              </button>
            )}

            <button
              type="button"
              onClick={handleSaveSnapshot}
              className="px-3.5 py-2 rounded bg-surface-container-high border border-outline-variant text-on-surface font-label text-label-lg hover:border-primary"
            >
              {saveFeedback || 'Guardar alterações'}
            </button>

            <button
              type="button"
              onClick={() => handleExportHtml()}
              className="px-3.5 py-2 rounded bg-surface-container-high border border-outline-variant text-on-surface font-label text-label-lg hover:border-outline"
            >
              Exportar HTML/CSS
            </button>

            <button
              type="button"
              onClick={() => onGenerateCreativesFromPage(activePage)}
              className="px-4 py-2 rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90 whitespace-nowrap"
            >
              Gerar criativos deste produto
            </button>
          </div>
        </div>

        {/* Sync alert if central product updated */}
        {activePage.pendingSyncNotice && (
          <div className="p-3 rounded bg-surface-container-low border border-primary/50 flex flex-wrap items-center justify-between gap-3">
            <p className="font-body text-body-md text-on-surface">
              {activePage.pendingSyncNotice}
            </p>
            <button
              type="button"
              onClick={() => onSyncPageWithProduct(activePage.id)}
              className="px-3 py-1.5 rounded bg-primary text-on-primary font-label text-label-sm"
            >
              Sincronizar mantendo edições manuais
            </button>
          </div>
        )}
      </section>

      {showChecks && (
        <section className="bg-surface-container border border-outline-variant rounded-md p-gutter-md flex flex-col gap-2" aria-labelledby="checks-title">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="checks-title" className="font-title text-title-md text-on-surface">Verificação antes de exportar (SEO e acessibilidade)</h2>
            <button
              type="button"
              onClick={() => handleExportHtml(true)}
              className="px-3 py-1.5 rounded bg-surface-container-high border border-outline-variant text-on-surface font-label text-label-sm hover:border-outline"
            >
              Exportar mesmo assim
            </button>
          </div>
          {checkPage(activePage).length === 0 ? (
            <p className="font-body text-body-md text-positive">Sem problemas encontrados.</p>
          ) : (
            <ul className="flex flex-col gap-1">
              {checkPage(activePage).map((i, n) => (
                <li key={n} className="flex items-start gap-2 font-body text-body-md text-on-surface">
                  <span className={`font-mono text-mono-sm px-1.5 rounded border ${i.level === 'error' ? 'border-error text-error' : 'border-outline-variant text-on-surface-variant'}`}>
                    {i.level === 'error' ? 'corrigir' : 'aviso'}
                  </span>
                  {i.blockId ? (
                    <button type="button" className="text-left underline decoration-dotted" onClick={() => { setSelectedBlockId(i.blockId!); setEditorTab('content'); }}>
                      {i.text}
                    </button>
                  ) : (
                    <span>{i.text}</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {renderPipelineTracker(linkedProduct)}

      {/* Main Split Editor + Live Preview */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-lg items-start">
        {/* Left Control Panel */}
        <div className="xl:col-span-5 bg-surface-container border border-outline-variant rounded-md overflow-hidden flex flex-col">
          {/* Editor Subtabs */}
          <div className="grid grid-cols-4 border-b border-outline-variant bg-surface-container-low">
            {(
              [
                { id: 'content', label: 'Conteúdo' },
                { id: 'visual', label: 'Visual & Imagens' },
                { id: 'proof', label: 'Bónus & Prova' },
                { id: 'commercial', label: 'Comercial' },
              ] as { id: EditorTab; label: string }[]
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setEditorTab(t.id)}
                className={`py-3 px-2 font-label text-label-sm text-center border-b-2 transition-colors ${
                  editorTab === t.id
                    ? 'border-primary text-on-surface bg-surface-container'
                    : 'border-transparent text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="p-gutter-md flex flex-col gap-gutter-md max-h-[820px] overflow-y-auto">
            {/* TAB 1: CONTEÚDO & SECÇÕES */}
            {editorTab === 'content' && (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-mono-sm text-on-surface-variant uppercase">
                    Secções ({activePage.blocks.length})
                  </span>
                  <button
                    type="button"
                    onClick={addCustomBlock}
                    className="px-2.5 py-1 rounded bg-surface-container-high border border-outline-variant text-on-surface font-label text-label-sm hover:border-primary"
                  >
                    + Adicionar bloco
                  </button>
                </div>

                {/* Reorder / Toggle List */}
                <div className="flex flex-col gap-1.5 max-h-56 overflow-y-auto pr-1">
                  {activePage.blocks.map((blk, index) => {
                    const isActive = activeBlock?.id === blk.id;
                    return (
                      <div
                        key={blk.id}
                        className={`flex items-center justify-between gap-2 p-2 rounded border ${
                          isActive
                            ? 'bg-surface-container-high border-primary'
                            : 'bg-surface-container-low border-outline-variant'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedBlockId(blk.id)}
                          className="flex-1 text-left font-body text-body-md text-on-surface truncate"
                        >
                          {blk.label}
                        </button>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => moveBlock(blk.id, -1)}
                            disabled={index === 0}
                            aria-label="Mover secção para cima"
                            className="p-1 text-on-surface-variant hover:text-on-surface disabled:opacity-30"
                          >
                            <span className="material-symbols-outlined text-[16px]">
                              arrow_upward
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => moveBlock(blk.id, 1)}
                            disabled={index === activePage.blocks.length - 1}
                            aria-label="Mover secção para baixo"
                            className="p-1 text-on-surface-variant hover:text-on-surface disabled:opacity-30"
                          >
                            <span className="material-symbols-outlined text-[16px]">
                              arrow_downward
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateBlock(blk.id, { visible: !blk.visible }, false)
                            }
                            aria-label={blk.visible ? 'Ocultar bloco' : 'Mostrar bloco'}
                            className={`p-1 ${
                              blk.visible ? 'text-positive' : 'text-outline'
                            }`}
                          >
                            <span className="material-symbols-outlined text-[16px]">
                              {blk.visible ? 'visibility' : 'visibility_off'}
                            </span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Active Block Form */}
                {activeBlock && (
                  <div className="pt-gutter-md border-t border-outline-variant flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-title text-title-md text-on-surface">
                        Editar: {activeBlock.label}
                      </h3>
                      {activeBlock.manuallyEdited && (
                        <span className="font-mono text-mono-sm text-positive">
                          Editado manualmente
                        </span>
                      )}
                    </div>

                    {activeBlock.eyebrow !== undefined && (
                      <label className="flex flex-col gap-1">
                        <span className="font-label text-label-sm text-on-surface-variant">
                          Etiqueta superior
                        </span>
                        <input
                          type="text"
                          value={activeBlock.eyebrow}
                          onChange={(e) =>
                            updateBlock(activeBlock.id, { eyebrow: e.target.value })
                          }
                          className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
                        />
                      </label>
                    )}

                    {activeBlock.heading !== undefined && (
                      <label className="flex flex-col gap-1">
                        <span className="font-label text-label-sm text-on-surface-variant">
                          Título da secção
                        </span>
                        <input
                          type="text"
                          value={activeBlock.heading}
                          onChange={(e) =>
                            updateBlock(activeBlock.id, { heading: e.target.value })
                          }
                          className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
                        />
                      </label>
                    )}

                    {activeBlock.subheading !== undefined && (
                      <label className="flex flex-col gap-1">
                        <span className="font-label text-label-sm text-on-surface-variant">
                          Subtítulo / Promessa
                        </span>
                        <textarea
                          rows={2}
                          value={activeBlock.subheading}
                          onChange={(e) =>
                            updateBlock(activeBlock.id, { subheading: e.target.value })
                          }
                          className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
                        />
                      </label>
                    )}

                    {activeBlock.body !== undefined && (
                      <label className="flex flex-col gap-1">
                        <span className="font-label text-label-sm text-on-surface-variant">
                          Texto principal
                        </span>
                        <textarea
                          rows={3}
                          value={activeBlock.body}
                          onChange={(e) =>
                            updateBlock(activeBlock.id, { body: e.target.value })
                          }
                          className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
                        />
                      </label>
                    )}

                    {activeBlock.ctaLabel !== undefined && (
                      <label className="flex flex-col gap-1">
                        <span className="font-label text-label-sm text-on-surface-variant">
                          Texto do botão
                        </span>
                        <input
                          type="text"
                          value={activeBlock.ctaLabel}
                          onChange={(e) =>
                            updateBlock(activeBlock.id, { ctaLabel: e.target.value })
                          }
                          className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
                        />
                      </label>
                    )}

                    {(activeBlock.ctaLabel !== undefined || ['primary-cta', 'offer-price', 'final-cta'].includes(activeBlock.type)) && (
                      <label className="flex flex-col gap-1">
                        <span className="font-label text-label-sm text-on-surface-variant">
                          Link do botão (vazio = checkout do painel comercial)
                        </span>
                        <input
                          type="url"
                          value={activeBlock.ctaUrl ?? ''}
                          placeholder="https://… ou #oferta"
                          onChange={(e) => updateBlock(activeBlock.id, { ctaUrl: e.target.value })}
                          className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
                        />
                      </label>
                    )}

                    {activeBlock.items !== undefined && (
                      <div className="flex flex-col gap-2">
                        <span className="font-label text-label-sm text-on-surface-variant">
                          Itens desta secção
                        </span>
                        {activeBlock.items.map((it, idx) => (
                          <div key={idx} className="flex items-center gap-2">
                            <input
                              type="text"
                              value={it}
                              onChange={(e) => {
                                const next = [...(activeBlock.items || [])];
                                next[idx] = e.target.value;
                                updateBlock(activeBlock.id, { items: next });
                              }}
                              className="flex-1 rounded bg-surface-container-low border border-outline-variant px-2.5 py-1.5 text-body-md text-on-surface"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const next = (activeBlock.items || []).filter(
                                  (_, i) => i !== idx
                                );
                                updateBlock(activeBlock.id, { items: next });
                              }}
                              aria-label="Remover item"
                              className="text-on-surface-variant hover:text-error"
                            >
                              <span className="material-symbols-outlined text-[18px]">
                                delete
                              </span>
                            </button>
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            updateBlock(activeBlock.id, {
                              items: [...(activeBlock.items || []), 'Novo ponto'],
                            })
                          }
                          className="self-start text-label-sm text-primary font-semibold"
                        >
                          + Adicionar item
                        </button>
                      </div>
                    )}

                    {activeBlock.imageUrl !== undefined && (
                      <div className="flex flex-col gap-2 pt-2 border-t border-outline-variant">
                        <span className="font-label text-label-sm text-on-surface-variant">
                          Imagem do bloco (substituir ou carregar)
                        </span>
                        <input
                          ref={blockImageFileRef}
                          type="file"
                          accept="image/*"
                          onChange={(e) =>
                            handleBlockImageUpload(activeBlock.id, e.target.files)
                          }
                          className="hidden"
                        />
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => blockImageFileRef.current?.click()}
                            className="px-3 py-1.5 rounded bg-primary text-on-primary font-label text-label-sm"
                          >
                            Carregar nova imagem
                          </button>
                          {activePage.visualAssets.length > 0 && (
                            <select
                              value=""
                              onChange={(e) => {
                                const chosen = activePage.visualAssets.find(
                                  (a) => a.id === e.target.value
                                );
                                if (chosen) {
                                  updateBlock(activeBlock.id, {
                                    imageUrl: chosen.imageUrl,
                                    imageAlt: chosen.alt,
                                    customNote: chosen.label,
                                  });
                                }
                              }}
                              aria-label="Escolher imagem dos ativos do produto"
                              className="rounded bg-surface-container-low border border-outline-variant px-2.5 py-1.5 text-body-md text-on-surface"
                            >
                              <option value="">Usar imagem do produto...</option>
                              {activePage.visualAssets.map((a) => (
                                <option key={a.id} value={a.id}>
                                  {a.label}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}

            {/* TAB 2: VISUAL & IMAGENS */}
            {editorTab === 'visual' && (
              <div className="flex flex-col gap-gutter-md">
                <div>
                  <span className="block font-label text-label-lg text-on-surface mb-2">
                    Template da página
                  </span>
                  <div className="grid grid-cols-1 gap-2">
                    {TEMPLATE_LIBRARY.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() =>
                          commitPageUpdate((prev) => ({
                            ...prev,
                            templateId: tpl.id,
                            style: { ...tpl.defaultStyle },
                          }))
                        }
                        className={`text-left p-3 rounded border ${
                          activePage.templateId === tpl.id
                            ? 'bg-surface-container-high border-primary'
                            : 'bg-surface-container-low border-outline-variant'
                        }`}
                      >
                        <span className="font-mono text-mono-sm text-primary">
                          {tpl.code}
                        </span>
                        <p className="font-title text-title-md text-on-surface">
                          {tpl.name}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Colors & Fonts */}
                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-outline-variant">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-on-surface-variant">
                      Cor principal / CTA
                    </span>
                    <input
                      type="color"
                      value={activePage.style.primaryAccent}
                      onChange={(e) =>
                        commitPageUpdate((prev) => ({
                          ...prev,
                          style: { ...prev.style, primaryAccent: e.target.value },
                        }))
                      }
                      className="h-9 w-full rounded bg-surface-container-low border border-outline-variant cursor-pointer"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-on-surface-variant">
                      Faixa de destaque
                    </span>
                    <input
                      type="color"
                      value={activePage.style.highlightSurface}
                      onChange={(e) =>
                        commitPageUpdate((prev) => ({
                          ...prev,
                          style: { ...prev.style, highlightSurface: e.target.value },
                        }))
                      }
                      className="h-9 w-full rounded bg-surface-container-low border border-outline-variant cursor-pointer"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-on-surface-variant">
                      Tipografia de títulos
                    </span>
                    <select
                      value={activePage.style.headingFont}
                      onChange={(e) =>
                        commitPageUpdate((prev) => ({
                          ...prev,
                          style: {
                            ...prev.style,
                            headingFont: e.target.value as
                              | 'Archivo'
                              | 'Fraunces'
                              | 'Plus Jakarta Sans',
                          },
                        }))
                      }
                      className="rounded bg-surface-container-low border border-outline-variant px-2.5 py-2 text-body-md text-on-surface"
                    >
                      <option value="Archivo">Archivo</option>
                      <option value="Fraunces">Fraunces (Editorial)</option>
                      <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-on-surface-variant">
                      Tipografia do corpo
                    </span>
                    <select
                      value={activePage.style.bodyFont}
                      onChange={(e) =>
                        commitPageUpdate((prev) => ({
                          ...prev,
                          style: {
                            ...prev.style,
                            bodyFont: e.target.value as
                              | 'Commissioner'
                              | 'Plus Jakarta Sans',
                          },
                        }))
                      }
                      className="rounded bg-surface-container-low border border-outline-variant px-2.5 py-2 text-body-md text-on-surface"
                    >
                      <option value="Commissioner">Commissioner</option>
                      <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-on-surface-variant">
                      Espaçamento entre blocos
                    </span>
                    <select
                      value={activePage.style.spacing ?? 'normal'}
                      onChange={(e) =>
                        commitPageUpdate((prev) => ({
                          ...prev,
                          style: { ...prev.style, spacing: e.target.value as 'compact' | 'normal' | 'airy' },
                        }))
                      }
                      className="rounded bg-surface-container-low border border-outline-variant px-2.5 py-2 text-body-md text-on-surface"
                    >
                      <option value="compact">Compacto</option>
                      <option value="normal">Normal</option>
                      <option value="airy">Arejado</option>
                    </select>
                  </label>
                </div>

                {/* 6-slot Image Plan + Honest AI Image Generation Check */}
                <div className="pt-3 border-t border-outline-variant flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-title text-title-md text-on-surface">
                      Plano de imagens do produto
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setImagePlanNotice(
                          'Serviço de geração automática de imagens por IA indisponível neste ambiente sem integração configurada. Utilize o botão "Substituir / Carregar" abaixo para enviar imagens reais.'
                        )
                      }
                      className="px-2.5 py-1.5 rounded bg-surface-container-high border border-outline-variant text-on-surface font-label text-label-sm hover:border-primary"
                    >
                      Gerar imagens para esta página
                    </button>
                  </div>

                  {imagePlanNotice && (
                    <div className="p-3 rounded bg-surface-container-low border border-outline text-body-md text-on-surface-variant">
                      {imagePlanNotice}
                    </div>
                  )}

                  <input
                    ref={slotImageFileRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      if (pendingUploadSlotBlockId) {
                        handleBlockImageUpload(pendingUploadSlotBlockId, e.target.files);
                      }
                    }}
                    className="hidden"
                  />

                  <div className="flex flex-col gap-2">
                    {imagePlan.map((slot) => {
                      const targetBlockId =
                        slot.slot === 'hero'
                          ? 'blk-hero-media'
                          : slot.slot === 'mockup'
                          ? 'blk-product-demo'
                          : slot.slot === 'usage'
                          ? 'blk-usage-gallery'
                          : 'blk-material-samples';
                      return (
                        <div
                          key={slot.slot}
                          className="p-2.5 rounded bg-surface-container-low border border-outline-variant flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {slot.currentAsset?.imageUrl ? (
                              <img
                                src={slot.currentAsset.imageUrl}
                                alt={slot.title}
                                referrerPolicy="no-referrer"
                                className="w-11 h-11 rounded object-cover border border-outline-variant shrink-0 bg-white"
                              />
                            ) : (
                              <div className="w-11 h-11 rounded bg-surface-container flex items-center justify-center shrink-0 text-on-surface-variant">
                                <span className="material-symbols-outlined text-[18px]">
                                  image
                                </span>
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="font-label text-label-sm text-on-surface truncate">
                                {slot.title}
                              </p>
                              <p className="font-body text-[11px] text-on-surface-variant truncate">
                                {slot.currentAsset
                                  ? slot.currentAsset.label
                                  : slot.purpose}
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              setPendingUploadSlotBlockId(targetBlockId);
                              slotImageFileRef.current?.click();
                            }}
                            className="px-2.5 py-1 rounded bg-surface-container-high border border-outline-variant text-on-surface font-label text-label-sm shrink-0 hover:border-primary"
                          >
                            Substituir
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: BÓNUS, ORDER BUMPS, DEPOIMENTOS & FAQ */}
            {editorTab === 'proof' && (
              <div className="flex flex-col gap-gutter-md">
                {/* Free Bonuses */}
                <div className="flex flex-col gap-2">
                  <span className="font-title text-title-md text-on-surface">
                    Bónus incluídos (gratuitos)
                  </span>
                  {activePage.bonuses.map((b) => (
                    <div
                      key={b.id}
                      className="p-2.5 rounded bg-surface-container-low border border-outline-variant flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="font-label text-label-lg text-on-surface">{b.name}</p>
                        <p className="font-body text-body-md text-on-surface-variant">
                          {b.description}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          commitPageUpdate((prev) => ({
                            ...prev,
                            bonuses: prev.bonuses.filter((x) => x.id !== b.id),
                          }))
                        }
                        className="text-on-surface-variant hover:text-error shrink-0"
                        aria-label="Remover bónus"
                      >
                        <span className="material-symbols-outlined text-[18px]">delete</span>
                      </button>
                    </div>
                  ))}
                  <div className="p-2.5 rounded bg-surface-container-low border border-outline-variant flex flex-col gap-2">
                    <input
                      type="text"
                      value={newBonusName}
                      onChange={(e) => setNewBonusName(e.target.value)}
                      placeholder="Nome do bónus gratuito..."
                      className="rounded bg-surface-container border border-outline-variant px-2.5 py-1.5 text-body-md text-on-surface"
                    />
                    <input
                      type="text"
                      value={newBonusDesc}
                      onChange={(e) => setNewBonusDesc(e.target.value)}
                      placeholder="Descrição curta..."
                      className="rounded bg-surface-container border border-outline-variant px-2.5 py-1.5 text-body-md text-on-surface"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newBonusName.trim()) return;
                        const item: ProductBonusItem = {
                          id: `bon-${Date.now()}`,
                          name: newBonusName.trim(),
                          description:
                            newBonusDesc.trim() || 'Bónus complementar incluído gratuitamente.',
                          benefits: ['Incluído sem custo adicional'],
                          relatedToMain: 'Bónus gratuito ligado ao produto principal',
                        };
                        commitPageUpdate((prev) => ({
                          ...prev,
                          bonuses: [...prev.bonuses, item],
                        }));
                        setNewBonusName('');
                        setNewBonusDesc('');
                      }}
                      className="self-start px-3 py-1.5 rounded bg-surface-container-high border border-outline-variant text-on-surface font-label text-label-sm"
                    >
                      + Adicionar bónus gratuito
                    </button>
                  </div>
                </div>

                {/* Paid Order Bumps */}
                <div className="pt-3 border-t border-outline-variant flex flex-col gap-2">
                  <span className="font-title text-title-md text-on-surface">
                    Order Bumps (opcionais pagos no checkout)
                  </span>
                  {activePage.orderBumps.map((ob) => {
                    const checked =
                      activePage.commercialConfig.associatedOrderBumpIds.includes(ob.id);
                    return (
                      <div
                        key={ob.id}
                        className="p-2.5 rounded bg-surface-container-low border border-outline-variant flex items-center justify-between gap-2"
                      >
                        <label className="flex items-center gap-2 min-w-0 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              const nextIds = e.target.checked
                                ? [...activePage.commercialConfig.associatedOrderBumpIds, ob.id]
                                : activePage.commercialConfig.associatedOrderBumpIds.filter(
                                    (id) => id !== ob.id
                                  );
                              commitPageUpdate((prev) => ({
                                ...prev,
                                commercialConfig: {
                                  ...prev.commercialConfig,
                                  associatedOrderBumpIds: nextIds,
                                },
                              }));
                            }}
                            className="accent-primary"
                          />
                          <span className="font-body text-body-md text-on-surface truncate">
                            {ob.name}
                          </span>
                        </label>
                        <span className="font-mono text-mono-sm text-primary shrink-0">
                          + {activePage.commercialConfig.currencySymbol} {ob.priceNumeric}
                        </span>
                      </div>
                    );
                  })}
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newBumpName}
                      onChange={(e) => setNewBumpName(e.target.value)}
                      placeholder="Novo Order Bump pago..."
                      className="flex-1 rounded bg-surface-container-low border border-outline-variant px-2.5 py-1.5 text-body-md text-on-surface"
                    />
                    <input
                      type="number"
                      value={newBumpPrice}
                      onChange={(e) => setNewBumpPrice(e.target.value)}
                      aria-label="Preço do Order Bump"
                      className="w-20 rounded bg-surface-container-low border border-outline-variant px-2.5 py-1.5 text-body-md text-on-surface"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newBumpName.trim()) return;
                        const ob: ProductOrderBumpItem = {
                          id: `bump-${Date.now()}`,
                          name: newBumpName.trim(),
                          description: 'Complemento opcional pago no checkout.',
                          benefits: ['Adicional opcional no checkout'],
                          priceNumeric: Number(newBumpPrice) || 9,
                          relatedToMain: 'Pago separadamente no checkout',
                        };
                        commitPageUpdate((prev) => ({
                          ...prev,
                          orderBumps: [...prev.orderBumps, ob],
                          commercialConfig: {
                            ...prev.commercialConfig,
                            associatedOrderBumpIds: [
                              ...prev.commercialConfig.associatedOrderBumpIds,
                              ob.id,
                            ],
                          },
                        }));
                        setNewBumpName('');
                      }}
                      className="px-3 py-1.5 rounded bg-surface-container-high border border-outline-variant text-on-surface font-label text-label-sm"
                    >
                      + Bump
                    </button>
                  </div>
                </div>

                {/* Testimonials Library */}
                <div className="pt-3 border-t border-outline-variant flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-title text-title-md text-on-surface">
                      Depoimentos reais autorizados
                    </span>
                    <select
                      value={activePage.testimonialLayout}
                      onChange={(e) =>
                        commitPageUpdate((prev) => ({
                          ...prev,
                          testimonialLayout: e.target.value as TestimonialFormatKind,
                        }))
                      }
                      aria-label="Estilo do bloco de prova social"
                      className="rounded bg-surface-container-low border border-outline-variant px-2 py-1 text-body-md text-on-surface"
                    >
                      <option value="rating-cards">Cartões de avaliações</option>
                      <option value="photo-quotes">Depoimentos com foto</option>
                      <option value="video-cards">Depoimentos em vídeo</option>
                      <option value="message-captures">Capturas de mensagens</option>
                      <option value="review-grid">Avaliações em grelha</option>
                    </select>
                  </div>

                  {activePage.testimonials.map((t) => (
                    <div
                      key={t.id}
                      className="p-2.5 rounded bg-surface-container-low border border-outline-variant flex items-start justify-between gap-2"
                    >
                      <div>
                        <p className="font-label text-label-sm text-on-surface">
                          {t.authorName} · {t.context}
                          {t.isFictionalDemo && (
                            <span className="ml-2 text-error">(Exemplo fictício)</span>
                          )}
                        </p>
                        <p className="font-body text-body-md text-on-surface-variant">
                          &ldquo;{t.text}&rdquo;
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          commitPageUpdate((prev) => ({
                            ...prev,
                            testimonials: prev.testimonials.filter((x) => x.id !== t.id),
                          }))
                        }
                        className="text-on-surface-variant hover:text-error shrink-0"
                        aria-label="Remover depoimento"
                      >
                        <span className="material-symbols-outlined text-[18px]">delete</span>
                      </button>
                    </div>
                  ))}

                  <div className="p-2.5 rounded bg-surface-container-low border border-outline-variant flex flex-col gap-2">
                    <input
                      type="text"
                      value={newTestAuthor}
                      onChange={(e) => setNewTestAuthor(e.target.value)}
                      placeholder="Nome do comprador autorizado..."
                      className="rounded bg-surface-container border border-outline-variant px-2.5 py-1.5 text-body-md text-on-surface"
                    />
                    <input
                      type="text"
                      value={newTestContext}
                      onChange={(e) => setNewTestContext(e.target.value)}
                      placeholder="Contexto (ex.: Casal, Lisboa · Cliente real)"
                      className="rounded bg-surface-container border border-outline-variant px-2.5 py-1.5 text-body-md text-on-surface"
                    />
                    <textarea
                      rows={2}
                      value={newTestText}
                      onChange={(e) => setNewTestText(e.target.value)}
                      placeholder="Texto exato do depoimento autorizado..."
                      className="rounded bg-surface-container border border-outline-variant px-2.5 py-1.5 text-body-md text-on-surface"
                    />
                    <input
                      ref={testimonialPhotoRef}
                      type="file"
                      accept="image/*"
                      onChange={async (e) => {
                        if (e.target.files?.[0]) {
                          const dataUrl = await readFileAsDataUrl(e.target.files[0]);
                          setNewTestPhotoUrl(dataUrl);
                        }
                      }}
                      className="hidden"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => testimonialPhotoRef.current?.click()}
                        className="px-2.5 py-1 rounded bg-surface-container-high border border-outline-variant text-on-surface font-label text-label-sm"
                      >
                        {newTestPhotoUrl ? 'Foto anexada ✓' : 'Anexar foto (opcional)'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!newTestAuthor.trim() || !newTestText.trim()) return;
                          const item: ProductTestimonial = {
                            id: `test-${Date.now()}`,
                            authorName: newTestAuthor.trim(),
                            context: newTestContext.trim() || 'Comprador autorizado',
                            text: newTestText.trim(),
                            photoUrl: newTestPhotoUrl || undefined,
                            format: activePage.testimonialLayout,
                            authorized: true,
                            isFictionalDemo: false,
                            rating: 5,
                          };
                          commitPageUpdate((prev) => ({
                            ...prev,
                            testimonials: [...prev.testimonials, item],
                          }));
                          setNewTestAuthor('');
                          setNewTestContext('');
                          setNewTestText('');
                          setNewTestPhotoUrl('');
                        }}
                        className="px-3 py-1 rounded bg-primary text-on-primary font-label text-label-sm"
                      >
                        + Importar depoimento autorizado
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const demo: ProductTestimonial = {
                            id: `test-demo-${Date.now()}`,
                            authorName: 'Exemplo Visual Fictício',
                            context: 'Cartão demonstrativo (substituir antes de publicar)',
                            text: 'Bloco reservado para validar o aspeto visual da grelha de avaliações.',
                            format: activePage.testimonialLayout,
                            authorized: false,
                            isFictionalDemo: true,
                            rating: 5,
                          };
                          commitPageUpdate((prev) => ({
                            ...prev,
                            testimonials: [...prev.testimonials, demo],
                          }));
                        }}
                        className="px-2.5 py-1 rounded bg-surface-container-high border border-outline-variant text-on-surface-variant font-label text-label-sm"
                      >
                        Testar layout com exemplo fictício
                      </button>
                    </div>
                  </div>
                </div>

                {/* FAQ Editor */}
                <div className="pt-3 border-t border-outline-variant flex flex-col gap-2">
                  <span className="font-title text-title-md text-on-surface">
                    Perguntas Frequentes ({activePage.faqs.length})
                  </span>
                  <div className="flex flex-col gap-2">
                    <input
                      type="text"
                      value={newFaqQ}
                      onChange={(e) => setNewFaqQ(e.target.value)}
                      placeholder="Pergunta..."
                      className="rounded bg-surface-container-low border border-outline-variant px-2.5 py-1.5 text-body-md text-on-surface"
                    />
                    <input
                      type="text"
                      value={newFaqA}
                      onChange={(e) => setNewFaqA(e.target.value)}
                      placeholder="Resposta..."
                      className="rounded bg-surface-container-low border border-outline-variant px-2.5 py-1.5 text-body-md text-on-surface"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newFaqQ.trim() || !newFaqA.trim()) return;
                        commitPageUpdate((prev) => ({
                          ...prev,
                          faqs: [
                            ...prev.faqs,
                            {
                              id: `faq-${Date.now()}`,
                              question: newFaqQ.trim(),
                              answer: newFaqA.trim(),
                            },
                          ],
                        }));
                        setNewFaqQ('');
                        setNewFaqA('');
                      }}
                      className="self-start px-3 py-1 rounded bg-surface-container-high border border-outline-variant text-on-surface font-label text-label-sm"
                    >
                      + Adicionar FAQ
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: COMERCIAL, VERSÕES & PUBLICAÇÃO */}
            {editorTab === 'commercial' && (
              <div className="flex flex-col gap-gutter-md">
                <div className="grid grid-cols-3 gap-2">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-on-surface-variant">
                      Preço normal
                    </span>
                    <input
                      type="number"
                      value={activePage.commercialConfig.originalPrice ?? ''}
                      onChange={(e) =>
                        commitPageUpdate((prev) => ({
                          ...prev,
                          commercialConfig: {
                            ...prev.commercialConfig,
                            originalPrice:
                              e.target.value === '' ? null : Number(e.target.value),
                          },
                        }))
                      }
                      className="rounded bg-surface-container-low border border-outline-variant px-2.5 py-2 text-body-md text-on-surface"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-on-surface-variant">
                      Preço promocional
                    </span>
                    <input
                      type="number"
                      value={activePage.commercialConfig.promoPrice ?? ''}
                      onChange={(e) => {
                        const val = e.target.value === '' ? null : Number(e.target.value);
                        commitPageUpdate((prev) => ({
                          ...prev,
                          commercialConfig: {
                            ...prev.commercialConfig,
                            promoPrice: val,
                            primaryCtaText:
                              val !== null
                                ? `Quero aceder agora por ${formatProductPrice(
                                    val,
                                    prev.commercialConfig.currencySymbol
                                  )}`
                                : prev.commercialConfig.primaryCtaText,
                          },
                        }));
                      }}
                      className="rounded bg-surface-container-low border border-outline-variant px-2.5 py-2 text-body-md text-on-surface"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-on-surface-variant">
                      Moeda
                    </span>
                    <select
                      value={activePage.commercialConfig.currencyCode}
                      onChange={(e) => {
                        const code = e.target.value;
                        const sym =
                          code === 'BRL' ? 'R$' : code === 'USD' ? '$' : code === 'GBP' ? '£' : '€';
                        commitPageUpdate((prev) => ({
                          ...prev,
                          commercialConfig: {
                            ...prev.commercialConfig,
                            currencyCode: code,
                            currencySymbol: sym,
                          },
                        }));
                      }}
                      className="rounded bg-surface-container-low border border-outline-variant px-2.5 py-2 text-body-md text-on-surface"
                    >
                      <option value="EUR">EUR (€)</option>
                      <option value="BRL">BRL (R$)</option>
                      <option value="USD">USD ($)</option>
                      <option value="GBP">GBP (£)</option>
                    </select>
                  </label>
                </div>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-on-surface-variant">
                    Condições da oferta
                  </span>
                  <input
                    type="text"
                    value={activePage.commercialConfig.offerConditions}
                    onChange={(e) =>
                      commitPageUpdate((prev) => ({
                        ...prev,
                        commercialConfig: {
                          ...prev.commercialConfig,
                          offerConditions: e.target.value,
                        },
                      }))
                    }
                    className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-on-surface-variant">
                    URL de checkout (obrigatório para vender)
                  </span>
                  <input
                    type="url"
                    value={activePage.commercialConfig.checkoutUrl}
                    onChange={(e) =>
                      commitPageUpdate((prev) => ({
                        ...prev,
                        commercialConfig: {
                          ...prev.commercialConfig,
                          checkoutUrl: e.target.value,
                        },
                      }))
                    }
                    placeholder="https://pay.seucheckout.com/produto"
                    className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-on-surface-variant">
                    Texto principal dos botões
                  </span>
                  <input
                    type="text"
                    value={activePage.commercialConfig.primaryCtaText}
                    onChange={(e) =>
                      commitPageUpdate((prev) => ({
                        ...prev,
                        commercialConfig: {
                          ...prev.commercialConfig,
                          primaryCtaText: e.target.value,
                        },
                      }))
                    }
                    className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface"
                  />
                </label>

                <div className="grid grid-cols-1 gap-2">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-on-surface-variant">
                      Título da garantia
                    </span>
                    <input
                      type="text"
                      value={activePage.commercialConfig.guaranteeTitle}
                      onChange={(e) =>
                        commitPageUpdate((prev) => ({
                          ...prev,
                          commercialConfig: {
                            ...prev.commercialConfig,
                            guaranteeTitle: e.target.value,
                          },
                        }))
                      }
                      className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-sm text-on-surface-variant">
                      Condições da garantia
                    </span>
                    <textarea
                      rows={2}
                      value={activePage.commercialConfig.guaranteeConditions}
                      onChange={(e) =>
                        commitPageUpdate((prev) => ({
                          ...prev,
                          commercialConfig: {
                            ...prev.commercialConfig,
                            guaranteeConditions: e.target.value,
                          },
                        }))
                      }
                      className="rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface"
                    />
                  </label>
                </div>

                {/* Readiness & Publishing Checklist */}
                <div className="p-3 rounded bg-surface-container-low border border-outline-variant flex flex-col gap-2">
                  <span className="font-title text-title-md text-on-surface">
                    Preparação para publicação
                  </span>
                  <ul className="font-body text-body-md flex flex-col gap-1">
                    <li className={hasCheckoutUrl ? 'text-positive' : 'text-error'}>
                      {hasCheckoutUrl
                        ? '✓ Checkout configurado para o produto'
                        : '✕ Falta URL de checkout (impede marcar como pronta para vender)'}
                    </li>
                    <li className={!hasFictionalTestimonials ? 'text-positive' : 'text-error'}>
                      {!hasFictionalTestimonials
                        ? '✓ Sem depoimentos fictícios na página'
                        : '✕ Remova os exemplos visuais fictícios de depoimentos antes de publicar'}
                    </li>
                    <li className="text-on-surface-variant">
                      • Alojamento externo:{' '}
                      {activePage.infrastructureConfigured
                        ? 'Configurado'
                        : 'Não configurado neste ambiente (esta página existe apenas no preview local — use "Exportar HTML/CSS" para alojar no seu domínio).'}
                    </li>
                  </ul>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <select
                      value={activePage.status}
                      onChange={(e) => {
                        const next = e.target.value as SalesPageStatus;
                        if (next === 'Publicada' && (!canMarkReady || !activePage.infrastructureConfigured)) {
                          return;
                        }
                        commitPageUpdate((prev) => ({ ...prev, status: next }));
                      }}
                      aria-label="Estado da página"
                      className="rounded bg-surface-container border border-outline-variant px-2.5 py-1.5 text-body-md text-on-surface"
                    >
                      <option value="Rascunho">Rascunho</option>
                      <option value="Em edição">Em edição</option>
                      <option value="Arquivada">Arquivada</option>
                      <option
                        value="Publicada"
                        disabled={!canMarkReady || !activePage.infrastructureConfigured}
                      >
                        Publicada (requer alojamento configurado)
                      </option>
                    </select>
                  </div>
                </div>

                {/* Version Snapshots */}
                <div className="pt-2 border-t border-outline-variant flex flex-col gap-2">
                  <span className="font-title text-title-md text-on-surface">
                    Versões guardadas ({activePage.versions.length})
                  </span>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={versionLabelInput}
                      onChange={(e) => setVersionLabelInput(e.target.value)}
                      placeholder="Nome da versão (ex.: Antes do teste A/B)"
                      className="flex-1 rounded bg-surface-container-low border border-outline-variant px-2.5 py-1.5 text-body-md text-on-surface"
                    />
                    <button
                      type="button"
                      onClick={handleSaveSnapshot}
                      className="px-3 py-1.5 rounded bg-primary text-on-primary font-label text-label-sm"
                    >
                      Guardar versão
                    </button>
                  </div>
                  <div className="flex flex-col gap-1.5 max-h-40 overflow-y-auto">
                    {activePage.versions.map((ver) => (
                      <div
                        key={ver.id}
                        className="p-2 rounded bg-surface-container-low border border-outline-variant flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="font-label text-label-sm text-on-surface truncate">
                            {ver.label}
                          </p>
                          <p className="font-mono text-[11px] text-on-surface-variant">
                            {new Date(ver.savedAt).toLocaleString('pt-PT')}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRestoreVersion(ver.id)}
                          className="px-2.5 py-1 rounded bg-surface-container-high border border-outline-variant text-on-surface font-label text-label-sm shrink-0 hover:border-primary"
                        >
                          Restaurar
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Live Responsive Preview */}
        <div className="xl:col-span-7 bg-surface-container-low border border-outline-variant rounded-md p-gutter-md flex flex-col gap-3">
          <div className="flex items-center justify-between text-mono-sm font-mono text-on-surface-variant">
            <span>Clique em qualquer bloco abaixo para o editar diretamente</span>
            <span>
              {viewportMode === 'mobile' ? '390px · Telemóvel' : viewportMode === 'tablet' ? '768px · Tablet' : 'Desktop Responsivo'}
            </span>
          </div>

          <SalesPagePreviewRenderer
            page={activePage}
            viewportMode={viewportMode}
            selectedBlockId={activeBlock?.id}
            onSelectBlock={(blkId) => {
              setSelectedBlockId(blkId);
              setEditorTab('content');
            }}
            onRequestUploadForBlock={(blkId) => {
              setSelectedBlockId(blkId);
              setEditorTab('content');
              setTimeout(() => blockImageFileRef.current?.click(), 50);
            }}
          />
        </div>
      </section>

      {/* Exported HTML Code Inspection Modal */}
      {exportHtmlPreview && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-3xl bg-surface-container border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="font-headline text-headline-md text-on-surface">
                HTML/CSS Exportado ({activePage.slug}.html)
              </h3>
              <button
                type="button"
                onClick={() => setExportHtmlPreview(null)}
                className="text-on-surface-variant hover:text-on-surface"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            <textarea
              readOnly
              rows={12}
              value={exportHtmlPreview}
              className="w-full rounded bg-surface-container-low border border-outline-variant p-3 font-mono text-mono-sm text-on-surface"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(exportHtmlPreview);
                }}
                className="px-4 py-2 rounded bg-primary text-on-primary font-label text-label-lg"
              >
                Copiar HTML
              </button>
              <button
                type="button"
                onClick={() => setExportHtmlPreview(null)}
                className="px-4 py-2 rounded bg-surface-container-high border border-outline-variant text-on-surface font-label text-label-lg"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
