import {
  CreativeAsset,
  CreativeBriefFromPage,
  DeliverableItem,
  OfferRecord,
  ProductBonusItem,
  ProductHubRecord,
  ProductOrderBumpItem,
  ProductVisualAsset,
  ProductVisualIdentity,
  ProductVisualSlotKind,
  SalesPageBlock,
  SalesPageRecord,
  SalesPageTemplateId,
} from '../types/radar';

export const TEMPLATE_LIBRARY: {
  id: SalesPageTemplateId;
  code: string;
  name: string;
  subtitle: string;
  description: string;
  defaultStyle: ProductVisualIdentity;
}[] = [
  {
    id: 'template-01-visual',
    code: 'TEMPLATE 01',
    name: 'Página Visual de Infoproduto',
    subtitle: 'Fundo claro, secções verdes vibrantes, imagens grandes e botões arredondados',
    description:
      'Estrutura completa de 17 secções inspirada em páginas de alta conversão: hero com etiquetas, demonstração visual, identificação do problema, 4 cartões de benefícios, amostras do material, entregáveis, bónus, prova social, oferta, garantia e FAQ.',
    defaultStyle: {
      primaryAccent: '#1F7A4C',
      highlightSurface: '#E7F5EC',
      canvasSurface: '#F8FAF7',
      textColor: '#15171C',
      headingFont: 'Archivo',
      bodyFont: 'Commissioner',
    },
  },
  {
    id: 'template-02-premium',
    code: 'TEMPLATE 02',
    name: 'Página Premium Editorial',
    subtitle: 'Tipografia editorial sofisticada, mockups amplos e foco no mecanismo único',
    description:
      'Apresentação editorial com contraste grafite e marfim, secções alternadas, destaque rigoroso ao mecanismo único de diferenciação, entregáveis detalhados e bloco comercial limpo.',
    defaultStyle: {
      primaryAccent: '#15171C',
      highlightSurface: '#EFECE6',
      canvasSurface: '#FAF9F6',
      textColor: '#15171C',
      headingFont: 'Fraunces',
      bodyFont: 'Plus Jakarta Sans',
    },
  },
];

export function slugifyTitle(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 56) || 'pagina-produto';
}

export function formatProductPrice(
  price: number | null,
  currencySymbol: string
): string {
  if (price === null || Number.isNaN(price)) return 'Preço por definir';
  return `${currencySymbol} ${price.toLocaleString('pt-PT', {
    minimumFractionDigits: Number.isInteger(price) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function collectProductAssetsWithDeliverables(
  product: ProductHubRecord,
  deliverables: DeliverableItem[]
): ProductVisualAsset[] {
  const map = new Map<string, ProductVisualAsset>();
  if (product.coverImage) {
    map.set(product.coverImage.id, product.coverImage);
  }
  for (const asset of product.visualAssets) {
    map.set(asset.id, asset);
  }
  const linkedDeliverables = deliverables.filter(
    (d) => d.productId === product.id || d.projectId === product.id
  );
  for (const del of linkedDeliverables) {
    if (del.coverUrl) {
      const id = `del-cover-${del.id}`;
      if (!map.has(id)) {
        map.set(id, {
          id,
          slot: 'cover',
          label: `Capa do entregável · ${del.name}`,
          imageUrl: del.coverUrl,
          alt: `Capa de ${del.name}`,
          source: 'deliverable',
        });
      }
    }
    if (del.visualAssets) {
      for (const va of del.visualAssets) {
        map.set(va.id, va);
      }
    }
  }
  return Array.from(map.values());
}

function findAssetBySlot(
  assets: ProductVisualAsset[],
  preferredSlots: ProductVisualSlotKind[]
): ProductVisualAsset | undefined {
  for (const slot of preferredSlots) {
    const found = assets.find((a) => a.slot === slot && a.imageUrl);
    if (found) return found;
  }
  return assets.find((a) => a.imageUrl);
}

export function buildSalesPageFromProduct(params: {
  product: ProductHubRecord;
  templateId: SalesPageTemplateId;
  deliverables: DeliverableItem[];
  sourceMode?: 'from-product' | 'from-template';
}): SalesPageRecord {
  const { product, templateId, deliverables, sourceMode = 'from-product' } = params;
  const nowIso = new Date().toISOString();
  const assets = collectProductAssetsWithDeliverables(product, deliverables);

  const heroAsset = findAssetBySlot(assets, ['hero', 'cover', 'mockup']);
  const mockupAsset = findAssetBySlot(assets, ['mockup', 'cover', 'hero']);
  const usageAsset = findAssetBySlot(assets, ['usage', 'mockup', 'hero']);
  const kitAsset = findAssetBySlot(assets, ['kit', 'mockup', 'cover']);

  const tplDef =
    TEMPLATE_LIBRARY.find((t) => t.id === templateId) || TEMPLATE_LIBRARY[0];

  const style: ProductVisualIdentity =
    templateId === 'template-02-premium'
      ? {
          ...tplDef.defaultStyle,
          primaryAccent:
            product.visualIdentity.primaryAccent !== '#1F7A4C'
              ? product.visualIdentity.primaryAccent
              : tplDef.defaultStyle.primaryAccent,
        }
      : { ...product.visualIdentity };

  const activePrice = product.promoPrice ?? product.normalPrice;
  const priceDisplay = formatProductPrice(activePrice, product.currencySymbol);
  const ctaDefault =
    activePrice !== null
      ? `Quero aceder agora por ${priceDisplay}`
      : `Aceder a ${product.name}`;

  const blocks: SalesPageBlock[] = [
    {
      id: 'blk-hero',
      type: 'hero',
      label: '1. Hero com título forte e subtítulo',
      visible: true,
      eyebrow: `${product.niche}${product.subniche ? ` · ${product.subniche}` : ''}`,
      heading: product.name,
      subheading: product.approvedPromise || product.fullDescription,
    },
    {
      id: 'blk-benefit-tags',
      type: 'benefit-tags',
      label: '2. Etiquetas de benefícios rápidos',
      visible: true,
      items:
        product.benefits.length > 0
          ? product.benefits.slice(0, 4)
          : ['Preencher benefícios principais do produto'],
    },
    {
      id: 'blk-hero-media',
      type: 'hero-media',
      label: '3. Imagem principal em contexto de utilização',
      visible: true,
      imageUrl: heroAsset?.imageUrl || '',
      imageAlt: heroAsset?.alt || `Imagem principal de ${product.name}`,
      customNote: heroAsset
        ? heroAsset.label
        : 'Nenhuma imagem principal nos Entregáveis — carregue manualmente abaixo.',
    },
    {
      id: 'blk-primary-cta',
      type: 'primary-cta',
      label: '4. Botão de compra em destaque',
      visible: true,
      ctaLabel: ctaDefault,
      subheading: product.offerConditions || 'Acesso imediato após confirmação no checkout.',
    },
    {
      id: 'blk-product-demo',
      type: 'product-demo',
      label: '5. Demonstração visual do produto',
      visible: true,
      eyebrow: 'Mecanismo de diferenciação',
      heading: product.uniqueMechanism || `Como funciona ${product.name}`,
      body: product.fullDescription || 'Descreva como o produto funciona na prática.',
      imageUrl: mockupAsset?.imageUrl || '',
      imageAlt: mockupAsset?.alt || `Demonstração visual de ${product.name}`,
    },
    {
      id: 'blk-usage-gallery',
      type: 'usage-gallery',
      label: '6. Mockups do produto em utilização',
      visible: true,
      heading: 'Como se utiliza no dia a dia',
      subheading: product.targetAudience,
      imageUrl: usageAsset?.imageUrl || '',
      imageAlt: usageAsset?.alt || `Utilização prática de ${product.name}`,
    },
    {
      id: 'blk-problem-block',
      type: 'problem-block',
      label: '7. Bloco de identificação do problema',
      visible: true,
      eyebrow: 'O problema real',
      heading: 'Porque as abordagens comuns falham neste momento',
      body:
        product.mainProblem ||
        'Descreva aqui o problema concreto que o público enfrenta antes do produto.',
      subheading: product.audienceDesire
        ? `O que o comprador realmente procura: ${product.audienceDesire}`
        : undefined,
    },
    {
      id: 'blk-benefit-cards',
      type: 'benefit-cards',
      label: '8. Quatro cartões de benefícios',
      visible: true,
      heading: 'O que muda na prática com este material',
      items:
        product.benefits.length > 0
          ? product.benefits.slice(0, 4)
          : ['Benefício 1 por definir', 'Benefício 2 por definir'],
    },
    {
      id: 'blk-material-samples',
      type: 'material-samples',
      label: '9. Faixa de destaque com amostras do material',
      visible: true,
      eyebrow: 'Por dentro do material',
      heading: 'Veja a composição real que recebe ao garantir o seu acesso',
      imageUrl: kitAsset?.imageUrl || '',
      imageAlt: kitAsset?.alt || `Amostra do kit ${product.name}`,
    },
    {
      id: 'blk-main-product',
      type: 'main-product',
      label: '10. Apresentação do produto principal',
      visible: true,
      heading: product.name,
      body: product.fullDescription,
      imageUrl: product.coverImage?.imageUrl || mockupAsset?.imageUrl || '',
      imageAlt: product.coverImage?.alt || product.name,
    },
    {
      id: 'blk-what-you-get',
      type: 'what-you-get',
      label: '11. Lista do que o comprador recebe (Produto Principal)',
      visible: true,
      heading: 'Tudo o que está incluído na compra base',
      items:
        product.mainDeliverables.length > 0
          ? [...product.mainDeliverables]
          : ['Adicionar entregáveis principais no módulo Entregáveis ou editar aqui'],
    },
    {
      id: 'blk-bonuses',
      type: 'bonuses',
      label: '12. Secção de bónus incluídos (gratuitos)',
      visible: true,
      heading: 'Bónus incluídos sem custo adicional',
      subheading: 'Materiais complementares entregues gratuitamente junto com o produto principal.',
    },
    {
      id: 'blk-order-bumps',
      type: 'order-bumps',
      label: 'Complementos opcionais pagos no checkout (Order Bumps)',
      visible: product.orderBumps.length > 0,
      heading: 'Complemento opcional no checkout',
      subheading: 'Itens adicionais opcionais pagos à parte na finalização da compra.',
    },
    {
      id: 'blk-testimonials',
      type: 'testimonials',
      label: '13. Depoimentos reais autorizados',
      visible: true,
      heading: 'Avaliações e relatos de quem utilizou',
      subheading:
        product.authorizedTestimonials.length > 0
          ? 'Relatos autorizados associados a este produto.'
          : 'Ainda sem avaliações reais importadas — adicione depoimentos autorizados no editor.',
    },
    {
      id: 'blk-offer-price',
      type: 'offer-price',
      label: '14. Oferta e preço',
      visible: true,
      heading: 'Garanta o seu acesso hoje',
      subheading: product.offerConditions || 'Condições da oferta definidas pelo produtor.',
    },
    {
      id: 'blk-guarantee',
      type: 'guarantee',
      label: '15. Garantia e condições',
      visible: true,
      heading: product.guarantee || 'Garantia a definir',
      body:
        product.guaranteeConditions ||
        'Configure o prazo e as condições reais da garantia no painel comercial.',
    },
    {
      id: 'blk-faq',
      type: 'faq',
      label: '16. Perguntas frequentes',
      visible: true,
      heading: 'Perguntas frequentes',
    },
    {
      id: 'blk-final-cta',
      type: 'final-cta',
      label: '17. Chamada final para compra',
      visible: true,
      heading: `Pronto para começar com ${product.name}?`,
      subheading: product.approvedPromise,
      ctaLabel: ctaDefault,
    },
  ];

  const slug = slugifyTitle(product.name);
  const commercialConfig = {
    originalPrice: product.normalPrice,
    promoPrice: product.promoPrice,
    currencySymbol: product.currencySymbol,
    currencyCode: product.currencyCode,
    offerConditions: product.offerConditions,
    guaranteeTitle: product.guarantee,
    guaranteeConditions: product.guaranteeConditions,
    primaryCtaText: ctaDefault,
    checkoutUrl: product.checkoutUrl,
    associatedOrderBumpIds: product.orderBumps.map((b) => b.id),
  };

  return {
    id: `page-${Date.now()}`,
    productId: product.id,
    pageTitle: product.name,
    slug,
    templateId,
    status: 'Em edição',
    sourceMode,
    blocks,
    style,
    commercialConfig,
    bonuses: product.bonuses.map((b) => ({ ...b, benefits: [...b.benefits] })),
    orderBumps: product.orderBumps.map((ob) => ({ ...ob, benefits: [...ob.benefits] })),
    testimonials: product.authorizedTestimonials.map((t) => ({ ...t })),
    testimonialLayout: 'rating-cards',
    faqs: product.faqs.map((f) => ({ ...f })),
    visualAssets: assets,
    versions: [
      {
        id: `ver-${Date.now()}`,
        label: 'Versão inicial montada do produto',
        savedAt: nowIso,
        blocks: JSON.parse(JSON.stringify(blocks)),
        style: { ...style },
        commercialConfig: { ...commercialConfig },
      },
    ],
    syncedProductVersion: product.versionNumber,
    seoTitle: `${product.name} | ${product.niche}`,
    seoDescription: product.approvedPromise || product.fullDescription.slice(0, 155),
    publicUrlPreview: `https://preview-local.radar/${slug}`,
    infrastructureConfigured: false,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function buildBlankSalesPage(params: {
  title: string;
  templateId: SalesPageTemplateId;
}): SalesPageRecord {
  const nowIso = new Date().toISOString();
  const tpl =
    TEMPLATE_LIBRARY.find((t) => t.id === params.templateId) || TEMPLATE_LIBRARY[0];
  const slug = slugifyTitle(params.title);
  const blocks: SalesPageBlock[] = [
    {
      id: 'blk-hero',
      type: 'hero',
      label: '1. Hero principal',
      visible: true,
      eyebrow: 'Categoria ou nicho do produto',
      heading: params.title,
      subheading: 'Escreva aqui a promessa principal clara e direta do seu produto.',
    },
    {
      id: 'blk-hero-media',
      type: 'hero-media',
      label: '2. Imagem principal',
      visible: true,
      imageUrl: '',
      imageAlt: params.title,
      customNote: 'Carregue uma imagem real do produto.',
    },
    {
      id: 'blk-problem-block',
      type: 'problem-block',
      label: '3. Problema e mecanismo',
      visible: true,
      eyebrow: 'Contexto',
      heading: 'Qual problema este produto resolve?',
      body: 'Descreva a fricção real do comprador e o mecanismo que resolve essa dor.',
    },
    {
      id: 'blk-benefit-cards',
      type: 'benefit-cards',
      label: '4. Benefícios principais',
      visible: true,
      heading: 'Principais benefícios',
      items: ['Benefício prático 1', 'Benefício prático 2', 'Benefício prático 3', 'Benefício prático 4'],
    },
    {
      id: 'blk-what-you-get',
      type: 'what-you-get',
      label: '5. O que o comprador recebe',
      visible: true,
      heading: 'Entregáveis incluídos',
      items: ['Material principal (editar com os ficheiros reais)'],
    },
    {
      id: 'blk-offer-price',
      type: 'offer-price',
      label: '6. Oferta e preço',
      visible: true,
      heading: 'Oferta do produto',
      subheading: 'Configure o preço e o link de checkout no painel comercial.',
    },
    {
      id: 'blk-guarantee',
      type: 'guarantee',
      label: '7. Garantia',
      visible: true,
      heading: 'Defina a garantia real do produto',
      body: 'Não utilize garantias fictícias. Preencha apenas as condições que irá cumprir.',
    },
    {
      id: 'blk-final-cta',
      type: 'final-cta',
      label: '8. Chamada final',
      visible: true,
      heading: `Garantir acesso a ${params.title}`,
      subheading: 'Configure o link de checkout antes de publicar.',
      ctaLabel: 'Aceder agora',
    },
  ];

  const commercialConfig = {
    originalPrice: null,
    promoPrice: null,
    currencySymbol: '€',
    currencyCode: 'EUR',
    offerConditions: '',
    guaranteeTitle: '',
    guaranteeConditions: '',
    primaryCtaText: 'Aceder agora',
    checkoutUrl: '',
    associatedOrderBumpIds: [],
  };

  return {
    id: `page-${Date.now()}`,
    productId: null,
    pageTitle: params.title,
    slug,
    templateId: params.templateId,
    status: 'Rascunho',
    sourceMode: params.templateId === 'template-blank' ? 'manual' : 'from-template',
    blocks,
    style: { ...tpl.defaultStyle },
    commercialConfig,
    bonuses: [],
    orderBumps: [],
    testimonials: [],
    testimonialLayout: 'rating-cards',
    faqs: [],
    visualAssets: [],
    versions: [
      {
        id: `ver-${Date.now()}`,
        label: 'Rascunho inicial manual',
        savedAt: nowIso,
        blocks: JSON.parse(JSON.stringify(blocks)),
        style: { ...tpl.defaultStyle },
        commercialConfig: { ...commercialConfig },
      },
    ],
    syncedProductVersion: 0,
    seoTitle: params.title,
    seoDescription: 'Página criada manualmente no editor do RADAR.',
    publicUrlPreview: `https://preview-local.radar/${slug}`,
    infrastructureConfigured: false,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function parseImportedHtmlPage(params: {
  fileName: string;
  content: string;
  isZip?: boolean;
}): SalesPageRecord {
  const nowIso = new Date().toISOString();
  const baseName = params.fileName.replace(/\.(html?|zip)$/i, '') || 'Página Importada';
  const slug = slugifyTitle(baseName);

  if (params.isZip) {
    return {
      ...buildBlankSalesPage({ title: `${baseName} (Pacote ZIP)`, templateId: 'template-imported' }),
      sourceMode: 'imported-html',
      importedFileName: params.fileName,
      pendingSyncNotice:
        'Ficheiro ZIP registado. Para editar o HTML diretamente no navegador sem servidor de descompressão, carregue o ficheiro index.html extraído do pacote.',
    };
  }

  const titleMatch = params.content.match(/<title[^>]*>([^<]+)<\/title>/i);
  const h1Match = params.content.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  const stripTags = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const extractedTitle = stripTags(h1Match?.[1] || titleMatch?.[1] || baseName);

  const paragraphs = Array.from(params.content.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi))
    .map((m) => stripTags(m[1]))
    .filter((t) => t.length > 12)
    .slice(0, 6);

  const base = buildBlankSalesPage({
    title: extractedTitle || baseName,
    templateId: 'template-imported',
  });

  base.sourceMode = 'imported-html';
  base.importedFileName = params.fileName;
  base.importedHtml = params.content;
  base.blocks = base.blocks.map((b) => {
    if (b.type === 'hero') {
      return { ...b, heading: extractedTitle || baseName, subheading: paragraphs[0] || b.subheading };
    }
    if (b.type === 'problem-block' && paragraphs[1]) {
      return { ...b, body: paragraphs[1] };
    }
    return b;
  });
  base.updatedAt = nowIso;
  return base;
}

export function buildImagePlanForPage(
  page: SalesPageRecord,
  product?: ProductHubRecord
): {
  slot: ProductVisualSlotKind;
  title: string;
  purpose: string;
  currentAsset?: ProductVisualAsset;
}[] {
  const assets = page.visualAssets;
  const find = (slot: ProductVisualSlotKind) =>
    assets.find((a) => a.slot === slot) ||
    product?.visualAssets.find((a) => a.slot === slot);

  const heroBlockImg = page.blocks.find((b) => b.type === 'hero-media')?.imageUrl;
  const demoBlockImg = page.blocks.find((b) => b.type === 'product-demo')?.imageUrl;
  const usageBlockImg = page.blocks.find((b) => b.type === 'usage-gallery')?.imageUrl;
  const kitBlockImg = page.blocks.find((b) => b.type === 'material-samples')?.imageUrl;

  return [
    {
      slot: 'hero',
      title: '1. Imagem Hero',
      purpose: 'Apresentar o produto em contexto logo na primeira dobra.',
      currentAsset:
        heroBlockImg
          ? {
              id: 'slot-hero-active',
              slot: 'hero',
              label: 'Imagem atual do Hero',
              imageUrl: heroBlockImg,
              alt: page.pageTitle,
              source: 'uploaded',
            }
          : find('hero'),
    },
    {
      slot: 'mockup',
      title: '2. Mockup principal',
      purpose: 'Mostrar estrutura interna, capa ou fichas do produto.',
      currentAsset:
        demoBlockImg
          ? {
              id: 'slot-mockup-active',
              slot: 'mockup',
              label: 'Imagem atual do Mockup',
              imageUrl: demoBlockImg,
              alt: page.pageTitle,
              source: 'uploaded',
            }
          : find('mockup') || find('cover'),
    },
    {
      slot: 'usage',
      title: '3. Demonstração de utilização',
      purpose: 'Ilustrar o comprador a aplicar o produto no momento real.',
      currentAsset:
        usageBlockImg
          ? {
              id: 'slot-usage-active',
              slot: 'usage',
              label: 'Imagem atual de Utilização',
              imageUrl: usageBlockImg,
              alt: page.pageTitle,
              source: 'uploaded',
            }
          : find('usage'),
    },
    {
      slot: 'kit',
      title: '4. Composição do kit',
      purpose: 'Visualizar todas as peças incluídas na compra base.',
      currentAsset:
        kitBlockImg
          ? {
              id: 'slot-kit-active',
              slot: 'kit',
              label: 'Imagem atual do Kit',
              imageUrl: kitBlockImg,
              alt: page.pageTitle,
              source: 'uploaded',
            }
          : find('kit'),
    },
    {
      slot: 'bonus',
      title: '5. Imagens dos bónus',
      purpose: 'Capas dedicadas para cada bónus gratuito incluído.',
      currentAsset: page.bonuses.find((b) => b.coverUrl)
        ? {
            id: 'slot-bonus-active',
            slot: 'bonus',
            label: `Capa de bónus · ${page.bonuses.find((b) => b.coverUrl)?.name}`,
            imageUrl: page.bonuses.find((b) => b.coverUrl)!.coverUrl!,
            alt: 'Bónus do produto',
            source: 'deliverable',
          }
        : find('bonus'),
    },
    {
      slot: 'ad',
      title: '6. Imagens para anúncios',
      purpose: 'Ativos prontos para enviar ao Estúdio de Criativos.',
      currentAsset: find('ad') || find('hero') || find('cover'),
    },
  ];
}

export function syncPageWithProduct(
  page: SalesPageRecord,
  product: ProductHubRecord,
  deliverables: DeliverableItem[],
  applySafeSync: boolean
): SalesPageRecord {
  if (page.productId !== product.id) return page;
  if (!applySafeSync) {
    if (product.versionNumber > page.syncedProductVersion) {
      return {
        ...page,
        pendingSyncNotice: `O produto "${product.name}" foi atualizado (v${product.versionNumber}). Pode sincronizar secções não editadas manualmente sem perder as suas alterações manuais.`,
      };
    }
    return page;
  }

  const assets = collectProductAssetsWithDeliverables(product, deliverables);
  const updatedBlocks = page.blocks.map((block) => {
    if (block.manuallyEdited) return block;
    switch (block.type) {
      case 'hero':
        return {
          ...block,
          heading: product.name,
          subheading: product.approvedPromise || product.fullDescription,
        };
      case 'benefit-tags':
      case 'benefit-cards':
        return product.benefits.length > 0
          ? { ...block, items: product.benefits.slice(0, 4) }
          : block;
      case 'problem-block':
        return { ...block, body: product.mainProblem };
      case 'what-you-get':
        return product.mainDeliverables.length > 0
          ? { ...block, items: [...product.mainDeliverables] }
          : block;
      default:
        return block;
    }
  });

  return {
    ...page,
    blocks: updatedBlocks,
    visualAssets: assets,
    bonuses: product.bonuses.map((b) => ({ ...b, benefits: [...b.benefits] })),
    orderBumps: product.orderBumps.map((ob) => ({ ...ob, benefits: [...ob.benefits] })),
    faqs: product.faqs.map((f) => ({ ...f })),
    syncedProductVersion: product.versionNumber,
    pendingSyncNotice: undefined,
    updatedAt: new Date().toISOString(),
  };
}

export function buildCreativeBriefFromPage(
  page: SalesPageRecord,
  product?: ProductHubRecord
): CreativeBriefFromPage {
  const activePrice =
    page.commercialConfig.promoPrice ?? page.commercialConfig.originalPrice;
  const priceDisplay = formatProductPrice(
    activePrice,
    page.commercialConfig.currencySymbol
  );

  const heroBlock = page.blocks.find((b) => b.type === 'hero');
  const benefitBlock = page.blocks.find((b) => b.type === 'benefit-cards');
  const demoBlock = page.blocks.find((b) => b.type === 'product-demo');

  const collectedImages: ProductVisualAsset[] = [...page.visualAssets];
  for (const b of page.blocks) {
    if (b.imageUrl && !collectedImages.some((a) => a.imageUrl === b.imageUrl)) {
      collectedImages.push({
        id: `page-img-${b.id}`,
        slot: b.type === 'hero-media' ? 'hero' : 'mockup',
        label: b.label,
        imageUrl: b.imageUrl,
        alt: b.imageAlt || page.pageTitle,
        source: 'uploaded',
      });
    }
  }

  return {
    id: `brief-${Date.now()}`,
    productId: page.productId || product?.id || page.id,
    salesPageId: page.id,
    productName: heroBlock?.heading || product?.name || page.pageTitle,
    approvedPromise: heroBlock?.subheading || product?.approvedPromise || '',
    mechanism:
      product?.uniqueMechanism || demoBlock?.heading || 'Mecanismo do produto',
    targetAudience: product?.targetAudience || 'Público-alvo do produto',
    benefits:
      benefitBlock?.items && benefitBlock.items.length > 0
        ? benefitBlock.items
        : product?.benefits || [],
    priceDisplay,
    images: collectedImages,
    salesPageUrl: page.commercialConfig.checkoutUrl || page.publicUrlPreview,
    primaryAccent: page.style.primaryAccent,
    createdAt: new Date().toISOString(),
  };
}

export function generateCreativesFromBrief(brief: CreativeBriefFromPage): CreativeAsset[] {
  const primaryImage = brief.images[0]?.imageUrl;
  const secondaryImage = brief.images[1]?.imageUrl || primaryImage;
  const benefit1 = brief.benefits[0] || brief.approvedPromise;
  const benefit2 = brief.benefits[1] || brief.mechanism;

  return [
    {
      id: `cr-page-${Date.now()}-1`,
      projectId: brief.productId,
      productId: brief.productId,
      salesPageId: brief.salesPageId,
      salesPageUrl: brief.salesPageUrl,
      title: `Quadrado 1:1 — ${brief.productName}`,
      format: '1:1',
      creativeType: 'quadrado',
      angle: 'Promessa Direta + Demonstração',
      hook: brief.approvedPromise,
      primaryText: `${brief.productName} (${brief.priceDisplay}) para ${brief.targetAudience}. ${benefit1}. Mecanismo: ${brief.mechanism}.`,
      cta: `Aceder agora (${brief.priceDisplay})`,
      ctrEstimate: 'A testar',
      status: 'Pronto',
      imageUrl: primaryImage,
      accentColor: brief.primaryAccent,
      priceDisplay: brief.priceDisplay,
    },
    {
      id: `cr-page-${Date.now()}-2`,
      projectId: brief.productId,
      productId: brief.productId,
      salesPageId: brief.salesPageId,
      salesPageUrl: brief.salesPageUrl,
      title: `Stories / Vertical 9:16 — ${brief.productName}`,
      format: '9:16',
      creativeType: 'stories',
      angle: 'Uso Prático em 15 Minutos',
      hook: `Pare de improvisar: veja como ${brief.productName} funciona na prática.`,
      primaryText: `${benefit1}. ${benefit2}. Saiba mais na página oficial: ${brief.salesPageUrl}`,
      cta: 'Ver página completa',
      ctrEstimate: 'A testar',
      status: 'Pronto',
      imageUrl: secondaryImage,
      accentColor: brief.primaryAccent,
      priceDisplay: brief.priceDisplay,
    },
    {
      id: `cr-page-${Date.now()}-3`,
      projectId: brief.productId,
      productId: brief.productId,
      salesPageId: brief.salesPageId,
      salesPageUrl: brief.salesPageUrl,
      title: `Carrossel 4:5 — ${brief.productName}`,
      format: '4:5',
      creativeType: 'carrossel',
      angle: 'Quebra de Objeção + Entregáveis',
      hook: `O que realmente vem dentro de ${brief.productName}? (Deslize)`,
      primaryText: `Slide a slide mostrando o mecanismo "${brief.mechanism}" e os benefícios reais por ${brief.priceDisplay}.`,
      cta: 'Garantir acesso',
      ctrEstimate: 'A testar',
      status: 'Pronto',
      imageUrl: primaryImage,
      accentColor: brief.primaryAccent,
      priceDisplay: brief.priceDisplay,
      carouselSlides: [
        `Slide 1: ${brief.approvedPromise}`,
        `Slide 2: ${benefit1}`,
        `Slide 3: Mecanismo — ${brief.mechanism}`,
        `Slide 4: Disponível hoje por ${brief.priceDisplay}`,
      ],
    },
  ];
}

export function generateStandaloneSalesPageHtml(
  page: SalesPageRecord
): string {
  const esc = (str = '') =>
    str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const activePrice =
    page.commercialConfig.promoPrice ?? page.commercialConfig.originalPrice;
  const priceStr = formatProductPrice(
    activePrice,
    page.commercialConfig.currencySymbol
  );
  const originalStr =
    page.commercialConfig.originalPrice !== null &&
    page.commercialConfig.promoPrice !== null &&
    page.commercialConfig.originalPrice > page.commercialConfig.promoPrice
      ? formatProductPrice(
          page.commercialConfig.originalPrice,
          page.commercialConfig.currencySymbol
        )
      : '';

  const checkoutHref = page.commercialConfig.checkoutUrl || '#oferta';
  const hero = page.blocks.find((b) => b.type === 'hero');
  const tags = page.blocks.find((b) => b.type === 'benefit-tags');
  const heroMedia = page.blocks.find((b) => b.type === 'hero-media');
  const problem = page.blocks.find((b) => b.type === 'problem-block');
  const benefits = page.blocks.find((b) => b.type === 'benefit-cards');
  const whatYouGet = page.blocks.find((b) => b.type === 'what-you-get');
  const guarantee = page.blocks.find((b) => b.type === 'guarantee');
  const finalCta = page.blocks.find((b) => b.type === 'final-cta');

  const safeTestimonials = page.testimonials.filter(
    (t) => t.authorized && !t.isFictionalDemo
  );

  return `<!doctype html>
<html lang="pt">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(page.seoTitle || page.pageTitle)}</title>
  <meta name="description" content="${esc(page.seoDescription)}" />
  <meta property="og:title" content="${esc(page.seoTitle || page.pageTitle)}" />
  <meta property="og:description" content="${esc(page.seoDescription)}" />
  <style>
    :root {
      --accent: ${page.style.primaryAccent};
      --highlight: ${page.style.highlightSurface};
      --canvas: ${page.style.canvasSurface};
      --ink: ${page.style.textColor};
    }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: var(--canvas); color: var(--ink); line-height: 1.6; }
    .wrap { max-width: 980px; margin: 0 auto; padding: 32px 20px; }
    .hero { text-align: center; padding: 40px 20px; }
    .eyebrow { font-size: 12px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--accent); }
    h1 { font-size: clamp(1.9rem, 4vw, 3rem); line-height: 1.15; margin: 12px 0; }
    .sub { font-size: 1.125rem; max-width: 680px; margin: 0 auto 24px; opacity: 0.85; }
    .tags { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; margin-bottom: 24px; }
    .tag { background: var(--highlight); color: var(--accent); padding: 6px 14px; border-radius: 999px; font-size: 13px; font-weight: 600; }
    .cta { display: inline-block; background: var(--accent); color: #fff; text-decoration: none; font-weight: 700; padding: 15px 30px; border-radius: 999px; }
    .card { background: #fff; border: 1px solid rgba(0,0,0,0.08); border-radius: 16px; padding: 24px; margin-top: 24px; }
    .grid-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 16px; margin-top: 16px; }
    img { max-width: 100%; height: auto; border-radius: 14px; display: block; margin: 20px auto; }
    .price { font-size: 2.2rem; font-weight: 800; color: var(--accent); }
    .strike { text-decoration: line-through; opacity: 0.55; margin-right: 10px; }
  </style>
</head>
<body>
  <main class="wrap">
    ${hero?.visible ? `<section class="hero">
      <div class="eyebrow">${esc(hero.eyebrow || '')}</div>
      <h1>${esc(hero.heading || page.pageTitle)}</h1>
      <p class="sub">${esc(hero.subheading || '')}</p>
      ${tags?.visible && tags.items ? `<div class="tags">${tags.items.map((i) => `<span class="tag">${esc(i)}</span>`).join('')}</div>` : ''}
      <a class="cta" href="${esc(checkoutHref)}">${esc(page.commercialConfig.primaryCtaText)}</a>
      ${heroMedia?.visible && heroMedia.imageUrl ? `<img src="${esc(heroMedia.imageUrl)}" alt="${esc(heroMedia.imageAlt || page.pageTitle)}" />` : ''}
    </section>` : ''}
    ${problem?.visible ? `<section class="card"><h2>${esc(problem.heading || '')}</h2><p>${esc(problem.body || '')}</p></section>` : ''}
    ${benefits?.visible && benefits.items ? `<section class="card"><h2>${esc(benefits.heading || '')}</h2><div class="grid-2">${benefits.items.map((item) => `<div class="card" style="margin-top:0;background:var(--highlight)"><strong>${esc(item)}</strong></div>`).join('')}</div></section>` : ''}
    ${whatYouGet?.visible && whatYouGet.items ? `<section class="card"><h2>${esc(whatYouGet.heading || '')}</h2><ul>${whatYouGet.items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul></section>` : ''}
    ${page.bonuses.length > 0 ? `<section class="card"><h2>Bónus incluídos gratuitamente</h2><div class="grid-2">${page.bonuses.map((b) => `<div class="card" style="margin-top:0"><h3>${esc(b.name)}</h3><p>${esc(b.description)}</p></div>`).join('')}</div></section>` : ''}
    ${safeTestimonials.length > 0 ? `<section class="card"><h2>Avaliações autorizadas</h2><div class="grid-2">${safeTestimonials.map((t) => `<div class="card" style="margin-top:0"><p>“${esc(t.text)}”</p><strong>${esc(t.authorName)}</strong> · <span>${esc(t.context)}</span></div>`).join('')}</div></section>` : ''}
    <section id="oferta" class="card" style="text-align:center">
      <h2>${esc(page.pageTitle)}</h2>
      <div>${originalStr ? `<span class="strike">${esc(originalStr)}</span>` : ''}<span class="price">${esc(priceStr)}</span></div>
      <p>${esc(page.commercialConfig.offerConditions)}</p>
      <a class="cta" href="${esc(checkoutHref)}">${esc(page.commercialConfig.primaryCtaText)}</a>
    </section>
    ${guarantee?.visible ? `<section class="card"><h3>${esc(page.commercialConfig.guaranteeTitle || guarantee.heading || '')}</h3><p>${esc(page.commercialConfig.guaranteeConditions || guarantee.body || '')}</p></section>` : ''}
    ${page.faqs.length > 0 ? `<section class="card"><h2>Perguntas Frequentes</h2>${page.faqs.map((f) => `<p><strong>${esc(f.question)}</strong><br/>${esc(f.answer)}</p>`).join('')}</section>` : ''}
    ${finalCta?.visible ? `<section class="hero"><h2>${esc(finalCta.heading || '')}</h2><a class="cta" href="${esc(checkoutHref)}">${esc(finalCta.ctaLabel || page.commercialConfig.primaryCtaText)}</a></section>` : ''}
  </main>
</body>
</html>`;
}

export function createProductHubFromOffer(offer: OfferRecord): ProductHubRecord {
  const nowIso = new Date().toISOString();
  return {
    id: offer.id,
    name: offer.name,
    niche: offer.niche,
    subniche: '',
    targetAudience: offer.targetAudience,
    countryCode: offer.countryCode,
    countryName: offer.countryName,
    countryFlag: offer.countryFlag,
    language: offer.language,
    currencyCode: offer.currencyCode,
    currencySymbol: offer.currencySymbol,
    mainProblem: offer.builderState.promptText || offer.promise,
    audienceDesire: offer.promise,
    uniqueMechanism: offer.mechanism,
    approvedPromise: offer.promise,
    fullDescription: offer.builderState.promptText || offer.promise,
    benefits: [offer.promise, `Mecanismo: ${offer.mechanism}`],
    normalPrice: offer.priceNumeric !== null ? Math.round(offer.priceNumeric * 1.4) : null,
    promoPrice: offer.priceNumeric,
    offerConditions: `Oferta criada para ${offer.countryName} (${offer.currencyCode}).`,
    guarantee: 'Garantia a definir',
    guaranteeConditions: 'Configure o prazo e as condições no editor comercial.',
    visualAssets: offer.builderState.creatives.map((c, idx) => ({
      id: `offer-cr-${c.id}`,
      slot: idx === 0 ? 'hero' : 'ad',
      label: `Criativo importado · ${c.name}`,
      imageUrl: c.previewUrl,
      alt: c.name,
      source: 'uploaded',
    })),
    mainDeliverables: [`Entregável principal de ${offer.name}`],
    bonuses: [],
    orderBumps: [],
    authorizedTestimonials: [],
    faqs: [],
    checkoutUrl: '',
    visualIdentity: {
      primaryAccent: '#1F7A4C',
      highlightSurface: '#E7F5EC',
      canvasSurface: '#F8FAF7',
      textColor: '#15171C',
      headingFont: 'Archivo',
      bodyFont: 'Commissioner',
    },
    productionStatus: offer.status === 'Aprovadas' ? 'Aprovado' : 'Em produção',
    stageStatuses: {
      idea: 'Aprovado',
      conception: 'Aprovado',
      offer: offer.status === 'Aprovadas' ? 'Aprovado' : 'Em produção',
      deliverables: 'Pendente',
      'sales-page': 'Pendente',
      creatives: 'Pendente',
      checkout: 'Pendente',
    },
    linkedOfferId: offer.id,
    isDemoExample: offer.isDemoExample,
    updatedAt: nowIso,
    versionNumber: 1,
  };
}
