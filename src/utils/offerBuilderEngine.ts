import {
  MarketCountry,
  OfferBuilderState,
  OfferSmartQuestion,
  OfferSourceKind,
  OfferVariation,
} from '../types/radar';

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function createDefaultOfferBuilderState(
  overrides?: Partial<OfferBuilderState>
): OfferBuilderState {
  return {
    activeSourceTab: 'prompt',
    enabledSources: ['prompt'],
    promptText: '',
    pageUrl: '',
    pageNotes: '',
    creatives: [],
    documents: [],
    countryCode: 'PT',
    language: 'Português',
    currencyCode: 'EUR',
    currencySymbol: '€',
    priceInput: '',
    improvementsText: '',
    continuationMode: 'questions',
    variationCount: 3,
    step: 'input',
    understoodSummary: [],
    sourceModeNotices: [],
    smartQuestions: [],
    variations: [],
    selectedVariationId: null,
    origin: { type: 'manual', label: 'Criação manual' },
    suggestedNiche: '',
    suggestedTitle: '',
    ...overrides,
  };
}

export function detectActiveSources(state: OfferBuilderState): OfferSourceKind[] {
  const active: OfferSourceKind[] = [];
  if (state.promptText.trim()) active.push('prompt');
  if (state.pageUrl.trim()) active.push('link');
  if (state.creatives.length > 0) active.push('creatives');
  if (state.documents.length > 0) active.push('documents');
  return active;
}

function inferSubjectAndNiche(state: OfferBuilderState): {
  subject: string;
  niche: string;
} {
  const combined = `${state.suggestedTitle} ${state.suggestedNiche} ${state.promptText} ${state.pageNotes} ${state.improvementsText}`.toLowerCase();

  let niche = state.suggestedNiche.trim();
  if (!niche) {
    if (
      combined.includes('finan') ||
      combined.includes('dívida') ||
      combined.includes('salário') ||
      combined.includes('orçamento') ||
      combined.includes('imposto') ||
      combined.includes('irs')
    ) {
      niche = 'Finanças pessoais';
    } else if (
      combined.includes('ia ') ||
      combined.includes('prompt') ||
      combined.includes('automa') ||
      combined.includes('chatgpt') ||
      combined.includes('notion')
    ) {
      niche = 'IA & Automação';
    } else if (
      combined.includes('sono') ||
      combined.includes('saúde') ||
      combined.includes('energia') ||
      combined.includes('treino') ||
      combined.includes('ansiedade')
    ) {
      niche = 'Saúde & Bem-estar';
    } else if (
      combined.includes('venda') ||
      combined.includes('b2b') ||
      combined.includes('cliente') ||
      combined.includes('negócio') ||
      combined.includes('agência')
    ) {
      niche = 'Marketing & Vendas B2B';
    } else if (
      combined.includes('produtiv') ||
      combined.includes('rotina') ||
      combined.includes('foco') ||
      combined.includes('estudo') ||
      combined.includes('hábito')
    ) {
      niche = 'Produtividade';
    } else {
      niche = 'Produtos Digitais';
    }
  }

  let subject = state.suggestedTitle.trim();
  if (!subject && state.promptText.trim()) {
    const firstSentence = state.promptText.trim().split(/[.!?\n]/)[0].trim();
    subject =
      firstSentence.length > 52
        ? `${firstSentence.slice(0, 49).trim()}...`
        : firstSentence;
  }
  if (!subject && state.pageUrl.trim()) {
    try {
      const host = new URL(state.pageUrl.trim()).hostname.replace(/^www\./, '');
      subject = `Oferta baseada em ${host}`;
    } catch {
      subject = 'Oferta com URL de referência';
    }
  }
  if (!subject && state.creatives.length > 0) {
    subject = `Oferta a partir de ${state.creatives.length} criativo(s)`;
  }
  if (!subject && state.documents.length > 0) {
    subject = state.documents[0].name.replace(/\.[^/.]+$/, '');
  }
  if (!subject) {
    subject = `Solução Prática em ${niche}`;
  }

  return { subject, niche };
}

export function analyzeOfferSourcesAndBuildQuestions(
  state: OfferBuilderState,
  market: MarketCountry
): {
  understoodSummary: string[];
  sourceModeNotices: string[];
  smartQuestions: OfferSmartQuestion[];
  inferredNiche: string;
  inferredTitle: string;
} {
  const { subject, niche } = inferSubjectAndNiche(state);
  const sources = detectActiveSources(state);
  const combinedLower = `${state.promptText} ${state.pageNotes} ${state.improvementsText}`.toLowerCase();

  const understoodSummary: string[] = [
    `Mercado-alvo: ${market.flag} ${market.name} (${state.language} · ${state.currencyCode} ${state.currencySymbol}).`,
    `Nicho identificado: ${niche} · Tema base: "${subject}".`,
  ];

  if (state.origin.type !== 'manual') {
    understoodSummary.push(`Origem preservada: ${state.origin.label}.`);
  }

  if (state.promptText.trim()) {
    understoodSummary.push(
      `Descrição escrita recebida (${state.promptText.trim().length} caracteres) como contexto principal.`
    );
  }

  const parsedPrice = Number(String(state.priceInput).replace(',', '.'));
  const hasExplicitPrice = state.priceInput.trim() !== '' && Number.isFinite(parsedPrice) && parsedPrice > 0;
  if (hasExplicitPrice) {
    understoodSummary.push(
      `Preço definido pelo utilizador: ${state.currencySymbol} ${parsedPrice} (${state.currencyCode}).`
    );
  } else {
    understoodSummary.push(
      `Preço em aberto: o sistema irá sugerir uma faixa adequada para ${market.name} (${state.currencySymbol} ${market.defaultMinPrice}–${market.defaultMaxPrice}).`
    );
  }

  if (state.improvementsText.trim()) {
    understoodSummary.push(`Diretriz de melhoria registada: "${state.improvementsText.trim()}".`);
  }

  const sourceModeNotices: string[] = [
    'Modo demonstrativo ativo: nenhuma API de IA paga está ligada nesta etapa.',
  ];

  if (sources.includes('link')) {
    understoodSummary.push(`Link de referência registado: ${state.pageUrl.trim()}.`);
    sourceModeNotices.push(
      'Link de Página registado apenas em estrutura local — não foi realizada leitura ou análise automática real do HTML externo.'
    );
  }
  if (sources.includes('creatives')) {
    understoodSummary.push(
      `${state.creatives.length} imagem(ns) de criativos anexadas (${state.creatives
        .map((c) => c.name)
        .slice(0, 2)
        .join(', ')}${state.creatives.length > 2 ? '…' : ''}).`
    );
    sourceModeNotices.push(
      'Criativos carregados localmente com pré-visualização — a leitura visual por IA será ativada quando a integração estiver configurada.'
    );
  }
  if (sources.includes('documents')) {
    understoodSummary.push(
      `${state.documents.length} documento(s) anexado(s): ${state.documents
        .map((d) => `${d.name} (${d.fileTypeLabel}, ${formatFileSize(d.sizeBytes)})`)
        .join('; ')}.`
    );
    sourceModeNotices.push(
      'PDFs/Docs registados com metadados locais — sem extração real de texto enquanto não houver parser/IA ligado.'
    );
  }

  // Generate only genuinely relevant contextual questions where ambiguity exists
  const previousAnswers = new Map(state.smartQuestions.map((q) => [q.id, q.answer]));
  const questions: OfferSmartQuestion[] = [];

  const mentionsAudience =
    combinedLower.includes('b2b') ||
    combinedLower.includes('b2c') ||
    combinedLower.includes('empresa') ||
    combinedLower.includes('casal') ||
    combinedLower.includes('freelancer') ||
    combinedLower.includes('autónomo') ||
    combinedLower.includes('iniciante') ||
    combinedLower.includes('público') ||
    combinedLower.includes('profission');

  if (!mentionsAudience) {
    questions.push({
      id: 'q-audience',
      dimension: 'Público comprador',
      question: `Para "${subject}", quem toma a decisão de compra em ${market.name} e qual o seu maior bloqueio hoje?`,
      reason: 'A descrição ainda não especifica exatamente o perfil comprador nem o nível de experiência.',
      placeholder:
        niche === 'Finanças pessoais'
          ? 'Ex.: Profissionais assalariados com dívidas no cartão que já tentaram apps sem sucesso'
          : 'Ex.: Freelancers e pequenos prestadores de serviço sem tempo para configurar sistemas',
      suggestedOptions: [
        'Iniciantes à procura do primeiro resultado rápido',
        'Profissionais independentes / B2B com pouco tempo',
        'Público geral (B2C) que já tentou soluções gratuitas',
      ],
      answer: previousAnswers.get('q-audience') || '',
    });
  }

  const mentionsFormat =
    combinedLower.includes('planilha') ||
    combinedLower.includes('sheets') ||
    combinedLower.includes('notion') ||
    combinedLower.includes('ebook') ||
    combinedLower.includes('guia') ||
    combinedLower.includes('curso') ||
    combinedLower.includes('checklist') ||
    combinedLower.includes('template') ||
    combinedLower.includes('kit') ||
    combinedLower.includes('cartas');

  if (!mentionsFormat) {
    questions.push({
      id: 'q-format',
      dimension: 'Formato e entrega',
      question: `Como prefere entregar a solução de ${niche.toLowerCase()} para reduzir atrito na primeira utilização?`,
      reason: 'Definir o formato concreto ajuda a separar o mecanismo das variações.',
      placeholder: 'Ex.: Planilha pronta + guia de 15 minutos em PDF',
      suggestedOptions: [
        'Planilha ou painel Notion pronto a duplicar',
        'Guia prático PDF + checklists acionáveis',
        'Kit digital modular (templates + áudio ou vídeo curto)',
      ],
      answer: previousAnswers.get('q-format') || '',
    });
  }

  if (!hasExplicitPrice) {
    questions.push({
      id: 'q-ticket',
      dimension: 'Estratégia de preço',
      question: `Deixou o valor em aberto — que faixa prefere testar em ${market.name} (${state.currencyCode})?`,
      reason: `Ajuda a calibrar a profundidade do entregável entre ${state.currencySymbol} ${market.defaultMinPrice} e ${state.currencySymbol} ${market.defaultMaxPrice}.`,
      placeholder: `Ex.: Entrada rápida por ${state.currencySymbol} ${market.defaultMinPrice} com order bump`,
      suggestedOptions: [
        `Impulso rápido (${state.currencySymbol} ${market.defaultMinPrice})`,
        `Ticket equilibrado (${state.currencySymbol} ${Math.round((market.defaultMinPrice + market.defaultMaxPrice) / 2)})`,
        `Kit completo (${state.currencySymbol} ${market.defaultMaxPrice})`,
      ],
      answer: previousAnswers.get('q-ticket') || '',
    });
  }

  if (sources.includes('link') || sources.includes('creatives') || sources.includes('documents')) {
    questions.push({
      id: 'q-reference-diff',
      dimension: 'Diferenciação sobre referências',
      question:
        'O que deve ser mantido dos materiais de referência (URL/criativos/docs) e o que precisa de ser diferente na sua oferta?',
      reason: 'Garante que as variações não copiam o concorrente e atacam uma falha visível.',
      placeholder:
        'Ex.: Manter a simplicidade da promessa, mas entregar implementação em 15 minutos sem termos técnicos',
      suggestedOptions: [
        'Atacar velocidade de implementação (resultado no mesmo dia)',
        'Especializar para um subnicho específico ainda mal servido',
        'Simplificar o método para quem desistiu de opções complexas',
      ],
      answer: previousAnswers.get('q-reference-diff') || '',
    });
  }

  if (questions.length === 0) {
    questions.push({
      id: 'q-angle-priority',
      dimension: 'Ângulo principal de conversão',
      question: `Os dados base de "${subject}" estão completos. Qual alavanca quer priorizar na comparação das ${state.variationCount} variações?`,
      reason: 'Permite contrastar melhor os ângulos comerciais entre si.',
      placeholder: 'Ex.: Contraste entre alívio imediato da dor e economia de tempo semanal',
      suggestedOptions: [
        'Mecanismo único mais fácil de explicar num anúncio curto',
        'Segmentação por diferentes perfis de público comprador',
        'Diferentes formatos de entrega e faixas de ticket',
      ],
      answer: previousAnswers.get('q-angle-priority') || '',
    });
  }

  return {
    understoodSummary,
    sourceModeNotices,
    smartQuestions: questions.slice(0, 4),
    inferredNiche: niche,
    inferredTitle: subject,
  };
}

interface VariationBlueprint {
  approachTitle: string;
  positioning: string;
  audienceLens: string;
  format: string;
  mechanismPrefix: string;
  promiseStyle: (subject: string, niche: string, improvement: string) => string;
  priceFactor: number;
  diffNote: string;
}

const DISTINCT_APPROACHES: VariationBlueprint[] = [
  {
    approachTitle: 'Execução Express (Anti-Complexidade)',
    positioning: 'Oferta de entrada focada em velocidade de primeiro resultado em menos de 15 minutos',
    audienceLens: 'Compradores B2C ocupados que já desistiram de métodos longos',
    format: 'Checklist Interativo + Planilha Pronta (15 min)',
    mechanismPrefix: 'Protocolo Bloco Único 15m',
    promiseStyle: (subject, _niche, imp) =>
      `Resolva ${subject.toLowerCase()} em 15 minutos práticos sem teoria extensa${imp ? ` — ${imp}` : ''}.`,
    priceFactor: 0.85,
    diffNote: 'Diferencia-se pela entrega ultra-rápida e barreira mínima de entrada.',
  },
  {
    approachTitle: 'Mecanismo Proprietário Visual (Diagnóstico)',
    positioning: 'Posicionamento baseado em método proprietário de 3 passos com diagnóstico inicial',
    audienceLens: 'Público que precisa de clareza visual antes de agir',
    format: 'Painel Visual + Guia Diagnóstico em 3 Etapas',
    mechanismPrefix: 'Matriz Semáforo 3-Camadas',
    promiseStyle: (subject, niche) =>
      `Descubra exatamente onde está o bloqueio em ${niche.toLowerCase()} e aplique ${subject.toLowerCase()} com direção clara.`,
    priceFactor: 1.0,
    diffNote: 'Troca promessa genérica por mecanismo visual nomeado e memorável.',
  },
  {
    approachTitle: 'Especialização B2B / Profissionais Independentes',
    positioning: 'Adaptação para uso profissional, atendimento a clientes ou ganho de margem',
    audienceLens: 'Freelancers, consultores e pequenos negócios',
    format: 'Kit de Templates Editáveis + Scripts Comerciais',
    mechanismPrefix: 'Sistema Plug-and-Play Operacional',
    promiseStyle: (subject) =>
      `Padronize ${subject.toLowerCase()} no seu negócio ou com clientes em 1 dia usando modelos prontos a copiar.`,
    priceFactor: 1.3,
    diffNote: 'Reposiciona o mesmo problema para comprador profissional com ticket mais alto.',
  },
  {
    approachTitle: 'Desafio Guiado de 7 Dias (Acompanhamento)',
    positioning: 'Transforma consumo passivo em micro-missões diárias verificáveis',
    audienceLens: 'Utilizadores com histórico de procrastinação que precisam de cadência',
    format: 'Caderno Diário 7 Dias + Cartões Imprimíveis',
    mechanismPrefix: 'Cadência Micro-Ação 7D',
    promiseStyle: (subject) =>
      `Saia do zero em 7 dias aplicando 10 minutos diários com o roteiro guiado de ${subject.toLowerCase()}.`,
    priceFactor: 1.1,
    diffNote: 'Muda a estrutura do entregável para acompanhamento sequencial em 7 passos.',
  },
  {
    approachTitle: 'Pacote Completo + Acelerador Anti-Erros',
    positioning: 'Oferta robusta com kit principal + biblioteca preventiva para maximizar valor percebido',
    audienceLens: 'Compradores decisores que preferem solução definitiva tudo-em-um',
    format: 'Ecossistema Completo (Templates + Guia + Checklist Anti-Erros)',
    mechanismPrefix: 'Arquitetura Blindada Tudo-em-Um',
    promiseStyle: (subject) =>
      `Domine ${subject.toLowerCase()} do diagnóstico à execução contínua com modelos prontos e plano de contingência.`,
    priceFactor: 1.45,
    diffNote: 'Eleva valor percebido e ticket ao empacotar resolução principal + prevenção de falhas.',
  },
];

export function generateDistinctOfferVariations(
  state: OfferBuilderState,
  market: MarketCountry,
  questions: OfferSmartQuestion[]
): OfferVariation[] {
  const { subject, niche } = inferSubjectAndNiche(state);
  const parsedPrice = Number(String(state.priceInput).replace(',', '.'));
  const hasExplicitPrice =
    state.priceInput.trim() !== '' && Number.isFinite(parsedPrice) && parsedPrice > 0;
  const basePrice = hasExplicitPrice
    ? parsedPrice
    : Math.round((market.defaultMinPrice + market.defaultMaxPrice) / 2);

  const audienceAnswer = questions.find((q) => q.id === 'q-audience')?.answer.trim();
  const formatAnswer = questions.find((q) => q.id === 'q-format')?.answer.trim();
  const diffAnswer = questions.find((q) => q.id === 'q-reference-diff')?.answer.trim();
  const ticketAnswer = questions.find((q) => q.id === 'q-ticket')?.answer.trim();
  const improvementNote = state.improvementsText.trim() || diffAnswer || '';

  const count = Math.min(5, Math.max(1, Number(state.variationCount) || 3));
  const variations: OfferVariation[] = [];

  for (let i = 0; i < count; i++) {
    const bp = DISTINCT_APPROACHES[i % DISTINCT_APPROACHES.length];
    const calcPrice = Math.max(1, Math.round(basePrice * bp.priceFactor));
    const finalAudience =
      i === 0 && audienceAnswer
        ? `${audienceAnswer} (${market.name})`
        : `${bp.audienceLens} · ${market.name} (${state.language})`;
    const finalFormat = i === 0 && formatAnswer ? formatAnswer : bp.format;
    const priceSuffix = !hasExplicitPrice && ticketAnswer && i === 0 ? ` · ${ticketAnswer}` : '';

    variations.push({
      id: `var-${Date.now()}-${i}`,
      label: `Variação ${i + 1}`,
      approachTitle: bp.approachTitle,
      positioning: bp.positioning,
      targetAudience: finalAudience,
      format: finalFormat,
      mechanism: `${bp.mechanismPrefix} (${niche})`,
      promise: bp.promiseStyle(subject, niche, improvementNote),
      priceText: `${state.currencySymbol} ${calcPrice}${priceSuffix}`,
      priceNumeric: calcPrice,
      differentiationNote: improvementNote
        ? `${bp.diffNote} Foco aplicado: ${improvementNote}.`
        : bp.diffNote,
    });
  }

  return variations;
}
