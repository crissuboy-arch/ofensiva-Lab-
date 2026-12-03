import React, { useRef, useState } from 'react';
import {
  CreativeAsset,
  CreativeBriefFromPage,
  DeliverableItem,
  ProductHubRecord,
  ProductionProject,
} from '../../types/radar';

interface CreativesStudioViewProps {
  creatives: CreativeAsset[];
  projects: ProductionProject[];
  productsHub: ProductHubRecord[];
  creativeBriefs: CreativeBriefFromPage[];
  onAddCreative: (asset: CreativeAsset) => void;
  onNavigateToSalesPages: () => void;
}

export const CreativesStudioView: React.FC<CreativesStudioViewProps> = ({
  creatives,
  projects,
  productsHub,
  creativeBriefs,
  onAddCreative,
  onNavigateToSalesPages,
}) => {
  const [formatFilter, setFormatFilter] = useState<'ALL' | '1:1' | '9:16' | '4:5'>('ALL');
  const [typeFilter, setTypeFilter] = useState<
    'all' | 'quadrado' | 'vertical' | 'stories' | 'carrossel' | 'copy'
  >('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [selectedSourceId, setSelectedSourceId] = useState<string>(
    creativeBriefs[0]?.productId || productsHub[0]?.id || projects[0]?.id || 'proj-1'
  );
  const [newAngle, setNewAngle] = useState('Benefício Prático');
  const [newCreativeType, setNewCreativeType] = useState<
    'quadrado' | 'vertical' | 'stories' | 'carrossel' | 'copy'
  >('quadrado');
  const [newHook, setNewHook] = useState('');

  const visibleCreatives = creatives.filter((c) => {
    if (formatFilter !== 'ALL' && c.format !== formatFilter) return false;
    if (typeFilter !== 'all' && c.creativeType !== typeFilter) return false;
    return true;
  });

  const handleCopy = (asset: CreativeAsset) => {
    const slides =
      asset.carouselSlides && asset.carouselSlides.length > 0
        ? `\n\nSlides:\n${asset.carouselSlides.join('\n')}`
        : '';
    const fullText = `${asset.hook}\n\n${asset.primaryText}${slides}\nCTA: ${asset.cta}${
      asset.salesPageUrl ? `\nLink: ${asset.salesPageUrl}` : ''
    }`;
    navigator.clipboard?.writeText(fullText);
    setCopiedId(asset.id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHook.trim()) return;
    const brief = creativeBriefs.find((b) => b.productId === selectedSourceId);
    const hub = productsHub.find((p) => p.id === selectedSourceId);
    const proj = projects.find((p) => p.id === selectedSourceId);

    const titleName = brief?.productName || hub?.name || proj?.title || 'Produto';
    const promise =
      brief?.approvedPromise || hub?.approvedPromise || proj?.promise || '';
    const price =
      brief?.priceDisplay ||
      (hub?.promoPrice ? `${hub.currencySymbol} ${hub.promoPrice}` : undefined);
    const img = brief?.images[0]?.imageUrl || hub?.visualAssets[0]?.imageUrl;
    const accent = brief?.primaryAccent || hub?.visualIdentity.primaryAccent;
    const url = brief?.salesPageUrl || hub?.checkoutUrl;

    const format =
      newCreativeType === 'vertical' || newCreativeType === 'stories'
        ? '9:16'
        : newCreativeType === 'carrossel'
        ? '4:5'
        : '1:1';

    onAddCreative({
      id: `cr-${Date.now()}`,
      projectId: selectedSourceId,
      productId: hub?.id || brief?.productId,
      salesPageId: brief?.salesPageId,
      salesPageUrl: url,
      title: `${newCreativeType.toUpperCase()} — ${titleName}`,
      format,
      creativeType: newCreativeType,
      angle: newAngle,
      hook: newHook.trim(),
      primaryText: promise,
      cta: price ? `Aceder agora (${price})` : 'Ver página oficial',
      ctrEstimate: 'A testar',
      status: 'Em teste',
      imageUrl: img,
      accentColor: accent,
      priceDisplay: price,
      carouselSlides:
        newCreativeType === 'carrossel'
          ? [
              `Slide 1: ${newHook.trim()}`,
              `Slide 2: ${hub?.benefits[0] || promise}`,
              `Slide 3: Mecanismo — ${brief?.mechanism || hub?.uniqueMechanism || ''}`,
            ]
          : undefined,
    });
    setNewHook('');
  };

  return (
    <div className="flex flex-col gap-gutter-xl">
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs max-w-2xl">
          <span className="font-mono text-mono-sm text-primary uppercase tracking-wider">
            Meta & TikTok Ads · Conectado às Páginas de Vendas
          </span>
          <h1 className="font-headline text-display-lg-mobile lg:text-headline-lg text-on-surface">
            Estúdio de Criativos
          </h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Prepare anúncios quadrados, verticais, stories, carrosséis e copies reutilizando a
            promessa, preço, URL e imagens reais dos produtos.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          <div className="inline-flex items-center bg-surface-container border border-outline-variant rounded p-0.5">
            {(['ALL', '1:1', '4:5', '9:16'] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setFormatFilter(fmt)}
                className={`px-3 py-1.5 rounded-sm font-mono text-mono-sm ${
                  formatFilter === fmt
                    ? 'bg-surface-container-high text-on-surface'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {fmt === 'ALL' ? 'Todos' : fmt}
              </button>
            ))}
          </div>

          <select
            value={typeFilter}
            onChange={(e) =>
              setTypeFilter(
                e.target.value as
                  | 'all'
                  | 'quadrado'
                  | 'vertical'
                  | 'stories'
                  | 'carrossel'
                  | 'copy'
              )
            }
            aria-label="Filtrar por tipo de criativo"
            className="rounded bg-surface-container border border-outline-variant px-2.5 py-1.5 font-label text-label-sm text-on-surface"
          >
            <option value="all">Todos os formatos</option>
            <option value="quadrado">Quadrado</option>
            <option value="vertical">Vertical</option>
            <option value="stories">Stories</option>
            <option value="carrossel">Carrossel</option>
            <option value="copy">Copy de anúncio</option>
          </select>
        </div>
      </section>

      {/* Briefs transported from Sales Pages */}
      {creativeBriefs.length > 0 && (
        <section className="bg-surface-container border border-primary/50 rounded-md p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-mono text-mono-sm text-primary uppercase">
                Dados Recebidos da Página de Vendas
              </span>
              <h2 className="font-headline text-headline-md text-on-surface">
                Produtos prontos para anúncios ({creativeBriefs.length})
              </h2>
            </div>
            <button
              type="button"
              onClick={onNavigateToSalesPages}
              className="px-3 py-1.5 rounded bg-surface-container-high border border-outline-variant text-on-surface font-label text-label-sm"
            >
              Voltar às Páginas de Vendas
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md">
            {creativeBriefs.map((brief) => (
              <article
                key={brief.id}
                className="p-gutter-md rounded bg-surface-container-low border border-outline-variant flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-title text-title-md text-on-surface">
                      {brief.productName}
                    </h3>
                    <p className="font-body text-body-md text-on-surface-variant mt-1">
                      {brief.approvedPromise}
                    </p>
                  </div>
                  <span className="font-mono text-mono-md text-positive shrink-0 tabular-nums">
                    {brief.priceDisplay}
                  </span>
                </div>

                <div className="text-body-md text-on-surface-variant flex flex-col gap-1">
                  <span>
                    <strong className="text-on-surface">Mecanismo:</strong> {brief.mechanism}
                  </span>
                  <span>
                    <strong className="text-on-surface">Público:</strong> {brief.targetAudience}
                  </span>
                  <span className="truncate">
                    <strong className="text-on-surface">URL:</strong> {brief.salesPageUrl}
                  </span>
                </div>

                {brief.images.length > 0 && (
                  <div className="flex items-center gap-2 overflow-x-auto pt-1">
                    {brief.images.slice(0, 5).map((img) => (
                      <img
                        key={img.id}
                        src={img.imageUrl}
                        alt={img.alt}
                        referrerPolicy="no-referrer"
                        className="w-16 h-16 rounded object-cover border border-outline-variant bg-white shrink-0"
                      />
                    ))}
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Create New Creative Variation */}
      <form
        onSubmit={handleCreate}
        className="bg-surface-container border border-outline-variant rounded-md p-gutter-md grid grid-cols-1 md:grid-cols-12 gap-gutter-sm items-center"
      >
        <select
          value={selectedSourceId}
          onChange={(e) => setSelectedSourceId(e.target.value)}
          aria-label="Produto do criativo"
          className="md:col-span-3 rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface focus:border-primary focus:outline-none"
        >
          {productsHub.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>

        <select
          value={newCreativeType}
          onChange={(e) =>
            setNewCreativeType(
              e.target.value as 'quadrado' | 'vertical' | 'stories' | 'carrossel' | 'copy'
            )
          }
          aria-label="Formato criativo"
          className="md:col-span-2 rounded bg-surface-container-low border border-outline-variant px-2.5 py-2 text-body-md text-on-surface"
        >
          <option value="quadrado">Quadrado (1:1)</option>
          <option value="vertical">Vertical (9:16)</option>
          <option value="stories">Stories (9:16)</option>
          <option value="carrossel">Carrossel (4:5)</option>
          <option value="copy">Copy de anúncio</option>
        </select>

        <input
          type="text"
          value={newAngle}
          onChange={(e) => setNewAngle(e.target.value)}
          placeholder="Ângulo comercial..."
          className="md:col-span-2 rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface"
        />

        <input
          type="text"
          value={newHook}
          onChange={(e) => setNewHook(e.target.value)}
          placeholder="Escreva o gancho inicial (3s)..."
          className="md:col-span-3 rounded bg-surface-container-low border border-outline-variant px-3 py-2 text-body-md text-on-surface placeholder:text-outline focus:border-primary focus:outline-none"
        />

        <button
          type="submit"
          className="md:col-span-2 px-4 py-2 rounded bg-primary text-on-primary hover:opacity-90 font-label text-label-lg whitespace-nowrap"
        >
          + Criar variação
        </button>
      </form>

      {/* Creatives Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
        {visibleCreatives.map((asset) => {
          const hub = productsHub.find(
            (p) => p.id === asset.productId || p.id === asset.projectId
          );
          const proj = projects.find((p) => p.id === asset.projectId);
          const displayTitle = hub?.name || proj?.title || 'Produto';
          return (
            <article
              key={asset.id}
              className="bg-surface-container border border-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md"
            >
              <div className="flex flex-col gap-gutter-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-mono-sm text-on-surface-variant truncate">
                    {displayTitle} · {asset.format}
                    {asset.creativeType ? ` · ${asset.creativeType}` : ''}
                  </span>
                  <span
                    className={`font-label text-label-sm px-2 py-0.5 rounded-sm shrink-0 ${
                      asset.status === 'Vencedor'
                        ? 'bg-positive-container text-positive'
                        : 'bg-surface-container-high text-on-surface-variant'
                    }`}
                  >
                    {asset.status}
                  </span>
                </div>

                <h2 className="font-title text-title-md text-on-surface">{asset.title}</h2>

                {asset.imageUrl && (
                  <div className="rounded overflow-hidden border border-outline-variant bg-white relative">
                    <img
                      src={asset.imageUrl}
                      alt={asset.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-44 object-cover"
                    />
                    {asset.priceDisplay && (
                      <span
                        className="absolute bottom-2 right-2 px-2.5 py-1 rounded text-xs font-bold text-white"
                        style={{ backgroundColor: asset.accentColor || '#15171C' }}
                      >
                        {asset.priceDisplay}
                      </span>
                    )}
                  </div>
                )}

                <div className="p-3 rounded bg-surface-container-low border border-outline-variant">
                  <span className="font-mono text-mono-sm text-primary uppercase">
                    Gancho · {asset.angle}
                  </span>
                  <p className="font-body text-body-md text-on-surface mt-1">
                    &ldquo;{asset.hook}&rdquo;
                  </p>
                </div>

                <p className="font-body text-body-md text-on-surface-variant">
                  {asset.primaryText}
                </p>

                {asset.carouselSlides && asset.carouselSlides.length > 0 && (
                  <div className="p-2.5 rounded bg-surface-container-low border border-outline-variant flex flex-col gap-1">
                    <span className="font-mono text-[11px] text-on-surface-variant uppercase">
                      Estrutura do carrossel
                    </span>
                    {asset.carouselSlides.map((sl, i) => (
                      <p key={i} className="font-body text-body-md text-on-surface">
                        {sl}
                      </p>
                    ))}
                  </div>
                )}

                {asset.salesPageUrl && (
                  <p className="font-mono text-[11px] text-on-surface-variant truncate">
                    Destino: {asset.salesPageUrl}
                  </p>
                )}
              </div>

              <div className="pt-gutter-sm border-t border-outline-variant flex items-center justify-between">
                <span className="font-mono text-mono-sm text-on-surface-variant tabular-nums">
                  CTR ref.: <span className="text-positive">{asset.ctrEstimate}</span>
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(asset)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-surface-container-high border border-outline-variant text-on-surface font-label text-label-sm hover:border-outline"
                >
                  <span className="material-symbols-outlined text-[16px]">content_copy</span>
                  <span>{copiedId === asset.id ? 'Copiado!' : 'Copiar copy'}</span>
                </button>
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
};

interface DeliverablesViewProps {
  deliverables: DeliverableItem[];
  productsHub: ProductHubRecord[];
  onToggleStatus: (id: string) => void;
  onAttachCoverToDeliverable: (deliverableId: string, imageUrl: string, fileName: string) => void;
}

export const DeliverablesView: React.FC<DeliverablesViewProps> = ({
  deliverables,
  productsHub,
  onToggleStatus,
  onAttachCoverToDeliverable,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [targetDeliverableId, setTargetDeliverableId] = useState<string | null>(null);

  const handleFileChange = (files: FileList | null) => {
    if (!files || files.length === 0 || !targetDeliverableId) return;
    const file = files[0];
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onAttachCoverToDeliverable(targetDeliverableId, reader.result, file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="flex flex-col gap-gutter-xl">
      <section className="flex flex-col gap-gutter-xs max-w-2xl">
        <span className="font-mono text-mono-sm text-on-surface-variant uppercase tracking-wider">
          Empacotamento Digital · Ligado às Páginas de Vendas
        </span>
        <h1 className="font-headline text-display-lg-mobile lg:text-headline-lg text-on-surface">
          Entregáveis
        </h1>
        <p className="font-body text-body-md text-on-surface-variant">
          Gerencie ficheiros finais, capas e mockups. Qualquer imagem associada aqui é reutilizada
          automaticamente nas Páginas de Vendas do produto.
        </p>
      </section>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => handleFileChange(e.target.files)}
        className="hidden"
      />

      <section className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-md">
        {deliverables.map((item) => {
          const linkedProduct = productsHub.find(
            (p) => p.id === item.productId || p.id === item.projectId
          );
          return (
            <article
              key={item.id}
              className="bg-surface-container border border-outline-variant rounded-md p-gutter-lg flex flex-col justify-between gap-gutter-md"
            >
              <div className="flex flex-col gap-gutter-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-mono-sm text-on-surface-variant">
                    {item.format}
                  </span>
                  <span
                    className={`font-label text-label-sm px-2 py-0.5 rounded-sm ${
                      item.status === 'Empacotado'
                        ? 'bg-positive-container text-positive'
                        : 'bg-surface-container-high text-on-surface-variant'
                    }`}
                  >
                    {item.status}
                  </span>
                </div>

                {item.coverUrl && (
                  <img
                    src={item.coverUrl}
                    alt={item.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-36 object-cover rounded border border-outline-variant bg-white"
                  />
                )}

                <h2 className="font-headline text-headline-md text-on-surface">
                  {item.name}
                </h2>

                {linkedProduct && (
                  <p className="font-mono text-[11px] text-primary">
                    Produto ligado: {linkedProduct.name}
                  </p>
                )}

                <div className="flex items-center gap-gutter-md font-mono text-mono-sm text-on-surface-variant tabular-nums">
                  <span>{item.modulesCount} ficheiros</span>
                  <span>·</span>
                  <span>{item.size}</span>
                </div>

                <div className="mt-2 p-3 rounded bg-surface-container-low border border-outline-variant flex flex-col gap-1.5">
                  {item.contents.map((file, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-2 font-mono text-mono-sm text-on-surface"
                    >
                      <span className="material-symbols-outlined text-[16px] text-primary">
                        description
                      </span>
                      <span className="truncate">{file}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setTargetDeliverableId(item.id);
                    fileInputRef.current?.click();
                  }}
                  className="w-full py-2 px-3 rounded bg-surface-container-low border border-outline-variant hover:border-primary text-on-surface font-label text-label-sm transition-colors"
                >
                  {item.coverUrl ? 'Substituir capa / mockup' : '+ Anexar capa / mockup'}
                </button>
                <button
                  type="button"
                  onClick={() => onToggleStatus(item.id)}
                  className="w-full py-2 px-3 rounded bg-surface-container-high border border-outline-variant hover:border-outline text-on-surface font-label text-label-lg transition-colors"
                >
                  {item.status === 'Empacotado' ? 'Marcar para revisão' : 'Finalizar pacote'}
                </button>
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
};
