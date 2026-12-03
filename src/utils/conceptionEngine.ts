import {
  ConceptionProposal,
  ConceptionStrategicDiagnostic,
  ConceptionWorkspaceState,
} from '../types/radar';

export function createInitialConceptionWorkspace(): ConceptionWorkspaceState {
  return {
    ideaInput: '',
    importedSourceLabel: undefined,
    offerUrl: '',
    creatives: [],
    documents: [],
    nicheHint: '',
    diagnostic: null,
    proposals: [],
    approvedConceptionId: null,
    selectedForCompareIds: [],
    activeProposalId: null,
    lastGeneratedForInput: '',
    sourceNotices: [],
  };
}

type DomainKind = 'recipes' | 'finances' | 'ai_b2b' | 'health' | 'productivity' | 'generic';

function detectDomain(text: string): DomainKind {
  const lower = text.toLowerCase();
  if (
    lower.includes('receita') ||
    lower.includes('cozinha') ||
    lower.includes('culinár') ||
    lower.includes('culinar') ||
    lower.includes('jantar') ||
    lower.includes('almoço') ||
    lower.includes('marmita') ||
    lower.includes('refei') ||
    lower.includes('ingrediente') ||
    lower.includes('gastron')
  ) {
    return 'recipes';
  }
  if (
    lower.includes('finan') ||
    lower.includes('dívida') ||
    lower.includes('divida') ||
    lower.includes('orçamento') ||
    lower.includes('orcamento') ||
    lower.includes('salário') ||
    lower.includes('dinheiro') ||
    lower.includes('irs') ||
    lower.includes('imposto') ||
    lower.includes('poupan')
  ) {
    return 'finances';
  }
  if (
    lower.includes('ia ') ||
    lower.includes('inteligência artificial') ||
    lower.includes('prompt') ||
    lower.includes('automa') ||
    lower.includes('chatgpt') ||
    lower.includes('proposta') ||
    lower.includes('b2b') ||
    lower.includes('whatsapp')
  ) {
    return 'ai_b2b';
  }
  if (
    lower.includes('sono') ||
    lower.includes('energia') ||
    lower.includes('saúde') ||
    lower.includes('saude') ||
    lower.includes('treino') ||
    lower.includes('ansiedade') ||
    lower.includes('cansa')
  ) {
    return 'health';
  }
  if (
    lower.includes('produtiv') ||
    lower.includes('foco') ||
    lower.includes('rotina') ||
    lower.includes('tempo') ||
    lower.includes('estudo') ||
    lower.includes('procrastina')
  ) {
    return 'productivity';
  }
  return 'generic';
}

function cleanSubjectPhrase(raw: string): string {
  const firstLine = raw.trim().split('\n')[0].trim();
  const stripped = firstLine
    .replace(/^quero vender (um|uma)?\s*/i, '')
    .replace(/^ideia:\s*/i, '')
    .replace(/^produto:\s*/i, '')
    .replace(/\.$/, '')
    .trim();
  if (!stripped) return 'Ideia digital em reinvenção';
  return stripped.length > 64 ? `${stripped.slice(0, 61).trim()}...` : stripped;
}

export function runConceptionReinvention(input: {
  ideaInput: string;
  offerUrl: string;
  creativesCount: number;
  documentsCount: number;
  nicheHint?: string;
}): {
  diagnostic: ConceptionStrategicDiagnostic;
  proposals: ConceptionProposal[];
  sourceNotices: string[];
  inferredNiche: string;
} {
  const combined = `${input.ideaInput} ${input.nicheHint || ''}`.trim();
  const domain = detectDomain(combined);
  const subject = cleanSubjectPhrase(input.ideaInput);

  const sourceNotices: string[] = [
    'Motor em modo demonstrativo: diagnóstico e reinvenção estrutural gerados sem API externa de IA paga.',
  ];
  if (input.offerUrl.trim()) {
    sourceNotices.push(
      `URL de referência registado (${input.offerUrl.trim()}) sem raspagem ou análise automática real de concorrentes.`
    );
  }
  if (input.creativesCount > 0) {
    sourceNotices.push(
      `${input.creativesCount} criativo(s) anexado(s) localmente — leitura visual automática pendente de integração.`
    );
  }
  if (input.documentsCount > 0) {
    sourceNotices.push(
      `${input.documentsCount} documento(s) anexado(s) localmente — extração real de texto pendente de integração.`
    );
  }

  if (domain === 'recipes') {
    return {
      inferredNiche: 'Culinária Prática & Casa',
      sourceNotices,
      diagnostic: {
        audienceAndContext:
          'Pessoas e famílias com rotina corrida às 19h–20h, cansadas após o trabalho, diante de um frigorífico parcialmente vazio e sem energia mental para decidir o que cozinhar.',
        apparentProblem: 'Falta de ideias de receitas caseiras rápidas e saborosas.',
        neglectedProblem:
          'Fadiga de decisão às 19h e desconexão entre as receitas lidas num PDF genérico e os ingredientes reais disponíveis na despensa no momento da fome.',
        traditionalSolutions:
          'eBooks PDF de 100+ receitas, blogs cheios de anúncios e vídeos longos pensados para entretenimento e não para execução na bancada.',
        usageFrictions: [
          'Obriga a ler páginas inteiras e descobrir a meio que falta um ingrediente essencial.',
          'Telemóvel desbloqueia e suja-se na cozinha durante o preparo.',
          'Gera desperdício alimentar porque as receitas não reaproveitam sobras entre os dias da semana.',
          'Listas de compras não acompanham a rotina real de quem tem 20 minutos úteis.',
        ],
        simplificationOpportunities: [
          'Inverter o fluxo: partir dos ingredientes já disponíveis em casa em vez de exigir uma ida prévia ao supermercado.',
          'Tirar a decisão do ecrã passivo e levá-la para suportes táteis (cartas, fluxo visual ou seletor rápido em 3 cliques).',
        ],
        differentiationMechanisms: [
          'Decisão Reversa por Despensa (ingredientes → prato em 60 segundos).',
          'Cozinha Sem Ecrã com Cartas Imprimíveis por Tempo e Utensílio.',
          'Montagem Modular por 3 Bases (Batch Cooking sem comer a mesma coisa).',
          'Gamificação Familiar para dividir tarefas na cozinha.',
          'Triagem Anti-Desperdício de Sobras em 3 passos.',
        ],
        tangibilizationPotential:
          'Altíssimo: passa facilmente de texto passivo para sistema interativo de decisão, baralho físico-imprimível, mapa magnético de frigorífico ou aplicação leve de cozinha.',
        digitalProductionViability:
          'Muito viável: todas as 5 concepções podem ser produzidas em PDF interativo, planilha/Notion, cartas A4 prontas a imprimir ou mini-app HTML/web sem backend complexo.',
        validationNeededNotice: [
          'Validar qual fricção dói mais para o comprador: decidir o que fazer às 19h ou evitar desperdício de compras.',
          'Confirmar disposição a imprimir cartas em casa vs. usar seletor rápido no telemóvel.',
          'Todas as faixas de preço são estimativas que requerem teste de mercado.',
        ],
      },
      proposals: buildRecipeProposals(subject),
    };
  }

  if (domain === 'finances') {
    return {
      inferredNiche: 'Finanças pessoais',
      sourceNotices,
      diagnostic: {
        audienceAndContext:
          'Adultos e famílias que recebem salário ou renda variável e sentem ansiedade financeira na segunda metade do mês.',
        apparentProblem: 'Falta de controlo de gastos e dificuldade em poupar.',
        neglectedProblem:
          'Abandono após 7 dias porque registar cada café em 30 categorias gera culpa e exige disciplina burocrática incompatível com a rotina.',
        traditionalSolutions:
          'eBooks de educação financeira teórica, planilhas com 45 abas e apps ligados ao banco que apenas mostram o desastre depois de já ter acontecido.',
        usageFrictions: [
          'Exigem categorização manual excessiva de microgastos.',
          'Não ajudam na decisão imediata antes da compra por impulso.',
          'Linguagem financeira distante e culpabilizante.',
        ],
        simplificationOpportunities: [
          'Reduzir o controlo a uma decisão semanal de 10 minutos com regra de 3 potes.',
          'Entregar simuladores de impacto e cartões de decisão pré-compra em vez de manuais teóricos.',
        ],
        differentiationMechanisms: [
          'Triagem Semáforo Pré-Compra',
          'Auditoria Express de Fugas em 10 Minutos',
          'Simulador de Quitação Acelerada',
          'Kit de Acordo Financeiro para Casais',
          'Calendário de Despesas Sazonais Invisíveis',
        ],
        tangibilizationPotential:
          'Alto: planilhas inteligentes de 1 ecrã, simuladores interativos, ferramentas de diagnóstico de extratos e cartões de bolso imprimíveis.',
        digitalProductionViability:
          'Produção rápida em Google Sheets/Excel, Notion, PDF imprimível ou mini-calculadora web.',
        validationNeededNotice: [
          'Validar se o público prefere foco em corte de dívidas ou alinhamento financeiro em casal.',
          'Testar perceção de valor de ferramentas práticas vs. cursos em vídeo.',
        ],
      },
      proposals: buildDomainAdaptiveProposals(subject, 'Finanças pessoais', {
        toolExample: 'Simulador Visual de Potes e Quitação de Dívidas em 1 Ecrã',
        toolHow:
          'O utilizador insere o rendimento líquido e as 3 contas fixas; o sistema calcula na hora o teto semanal livre sem precisar de anotar cada despesa.',
        cardsTitle: 'Baralho de Decisão Financeira & Cortes Rápidos em Família',
        cardsHow:
          'Cartas de revisão dominical de 15 minutos e regras visuais de veto antes de compras parceladas.',
        systemTitle: 'Auditoria Express de Extrato em 3 Camadas',
        systemHow:
          'Planilha inteligente que destaca subscrições esquecidas e fugas silenciosas ao colar o resumo mensal.',
        calendarTitle: 'Mapa Sazonal de Sobressaltos Financeiros (12 Meses)',
        calendarHow:
          'Calendário que antecipa impostos, regressos às aulas e festas com reserva automática mensal.',
        gameTitle: 'Desafio Prático 14 Dias Sem Sangria no Cartão',
        gameHow:
          'Sequência diária de micro-ações de 5 minutos (renegociar 1 tarifa, cancelar 1 taxa, ajustar 1 teto).',
      }),
    };
  }

  if (domain === 'ai_b2b') {
    return {
      inferredNiche: 'IA & Automação',
      sourceNotices,
      diagnostic: {
        audienceAndContext:
          'Prestadores de serviço, pequenas empresas e equipas comerciais que sabem que a IA poupa tempo, mas recebem respostas genéricas quando tentam usá-la.',
        apparentProblem: 'Falta de bons prompts para trabalhar mais rápido.',
        neglectedProblem:
          'Listas gigantes de 500 prompts obrigam o utilizador a procurar, copiar, adaptar contexto e corrigir o tom robótico sempre do zero.',
        traditionalSolutions:
          'Pacotes PDF com centenas de prompts soltos organizados por categoria vaga.',
        usageFrictions: [
          'Demora mais a procurar o prompt certo no PDF do que a escrever o email manualmente.',
          'Prompts não trazem o contexto do negócio nem filtros para objeções reais.',
        ],
        simplificationOpportunities: [
          'Transformar listas passivas em árvores de decisão ou geradores guiados de contexto em 3 campos.',
        ],
        differentiationMechanisms: [
          'Construtor de Contexto em 3 Campos',
          'Fluxo Comercial de Resposta a Objeções',
          'Central Operacional Notion + Checklists',
          'Diagnóstico de Gargalos Automatizáveis',
          'Cartões Rápidos de Comando por Situação',
        ],
        tangibilizationPotential:
          'Excelente em mini-app geradora de prompts prontos, workspace Notion, extensões/fluxos operacionais e kits por vertical.',
        digitalProductionViability:
          'Produção enxuta com ferramentas no-code, Notion, Google Sheets com fórmulas ou micro-app web.',
        validationNeededNotice: [
          'Validar qual tarefa recorrente gera maior dor imediata (propostas, WhatsApp ou relatórios).',
          'Preços sugeridos são estimativas demonstrativas.',
        ],
      },
      proposals: buildDomainAdaptiveProposals(subject, 'IA & Automação', {
        toolExample: 'Gerador Guiado de Contexto Comercial (3 Campos → Saída Pronta)',
        toolHow:
          'Em vez de ler 200 prompts, o utilizador escolhe o cenário (orçamento, follow-up, objeção de preço) e preenche 3 campos para obter o comando exato.',
        cardsTitle: 'Cartões Operacionais de Resposta Rápida (Secretária / Equipa)',
        cardsHow:
          'Guia tático de consulta imediata com sequências anti-objeção para atendimento no WhatsApp e email.',
        systemTitle: 'Painel Central de Fluxos IA no Notion com Memória da Empresa',
        systemHow:
          'Base pré-configurada onde a empresa regista tom de voz e serviços uma única vez e reutiliza em qualquer tarefa.',
        calendarTitle: 'Cadência Semanal de Produção & Follow-up Assistida por IA',
        calendarHow:
          'Sequência cronológica de segunda a sexta com checklists de 15 minutos para prospeção e entrega.',
        gameTitle: 'Diagnóstico Interativo de Horas Desperdiçadas + Plano 7 Dias',
        gameHow:
          'Ferramenta de triagem que mede onde a equipa perde tempo e entrega o plano exato das 3 primeiras automações.',
      }),
    };
  }

  if (domain === 'health') {
    return {
      inferredNiche: 'Saúde & Bem-estar',
      sourceNotices,
      diagnostic: {
        audienceAndContext:
          'Profissionais e adultos cansados que já conhecem a teoria básica (“dormir cedo, beber água”), mas não conseguem manter consistência em semanas difíceis.',
        apparentProblem: 'Falta de informação sobre sono, energia ou hábitos saudáveis.',
        neglectedProblem:
          'O protocolo falha nos dias caóticos porque exige rotinas perfeitas de 60 minutos em vez de planos mínimos adaptados ao nível real de energia do dia.',
        traditionalSolutions:
          'eBooks longos com ciência complexa ou desafios extremos de 5h da manhã.',
        usageFrictions: [
          'Tudo-ou-nada: falhou 1 dia, abandona o plano inteiro.',
          'Falta de adaptação a dias com pouco tempo ou viagens.',
        ],
        simplificationOpportunities: [
          'Criar sistemas de protocolo adaptativo por nível de energia (Modo Normal vs. Modo Sobrevivência de 5 minutos).',
        ],
        differentiationMechanisms: [
          'Seletor de Protocolo por Nível de Energia',
          'Cartas de Ritual Sem Ecrã (Cabeceira)',
          'Rastreador Visual Sem Culpa',
          'Diagnóstico de Causa de Fadiga',
          'Sequência Guiada de 14 Noites',
        ],
        tangibilizationPotential:
          'Cartas de cabeceira imprimíveis, áudios curtos guiados, ferramentas de auto-diagnóstico e calendários de progresso visual.',
        digitalProductionViability:
          'Alta viabilidade com baixo custo em PDF imprimível, áudios MP3, Notion ou mini-simulador web.',
        validationNeededNotice: [
          'Evitar promessas clínicas não comprovadas; posicionar como organização de rotina e bem-estar prático.',
          'Validar preferência entre áudio guiado vs. suporte imprimível de cabeceira.',
        ],
      },
      proposals: buildDomainAdaptiveProposals(subject, 'Saúde & Bem-estar', {
        toolExample: 'Diagnóstico de Energia + Seletor de Rotina (5, 15 ou 30 Minutos)',
        toolHow:
          'O utilizador responde a 4 sinais do dia (hora, nível de cansaço, ecrãs) e recebe a sequência mínima exata daquela noite.',
        cardsTitle: 'Baralho de Cabeceira Sem Ecrã (Descompressão em 10m)',
        cardsHow:
          'Cartas físicas imprimíveis para deixar fora do telemóvel e sortear uma prática curta antes de dormir.',
        systemTitle: 'Painel de Registo Sem Culpa + Ajustes Circadianos',
        systemHow:
          'Sistema de acompanhamento que mede apenas 2 variáveis (luz matinal e janela de descanso) com correção semanal.',
        calendarTitle: 'Calendário Progressivo 14 Dias “Energia Constante”',
        calendarHow:
          'Mapa visual com 1 micro-ajuste a cada 48 horas para não sobrecarregar a semana de trabalho.',
        gameTitle: 'Kit Auditoria de Ladrões de Energia no Trabalho Remoto',
        gameHow:
          'Checklist de ambiente, cafeína e pausas com pontuação imediata e plano de troca rápida.',
      }),
    };
  }

  // Generic or Productivity adaptive diagnostic
  const inferredNiche = input.nicheHint?.trim() || (domain === 'productivity' ? 'Produtividade' : 'Produtos Digitais');
  return {
    inferredNiche,
    sourceNotices,
    diagnostic: {
      audienceAndContext: `Pessoas interessadas em "${subject}" que procuram resultado prático aplicável sem depender de longas horas de estudo teórico.`,
      apparentProblem: `Dificuldade em executar ou dominar "${subject}" de forma consistente.`,
      neglectedProblem:
        'A maioria dos produtos digitais entrega informação passiva em blocos longos de texto/vídeo, deixando para o comprador o trabalho pesado de decidir por onde começar hoje.',
      traditionalSolutions:
        'eBooks genéricos, cursos longos em vídeo e listas extensas de dicas desconexas.',
      usageFrictions: [
        'Excesso de teoria antes do primeiro resultado visível.',
        'Falta de personalização para o contexto real e restrições de tempo do comprador.',
        'Ausência de suporte tátil ou operacional no momento exato da execução.',
      ],
      simplificationOpportunities: [
        'Substituir leitura passiva por ferramentas de decisão, diagnóstico condicional ou kits prontos para o momento do uso.',
        'Entregar o primeiro micro-resultado tangível nos primeiros 15 minutos.',
      ],
      differentiationMechanisms: [
        'Ferramenta de Diagnóstico & Decisão Guiada',
        'Cartas / Kit Tátil de Execução Imediata',
        'Sistema Modular em Planilha / Workspace Inteligente',
        'Calendário Contextual Passo-a-Passo',
        'Simulador / Mini-Aplicação Interativa',
      ],
      tangibilizationPotential:
        'Elevado: o tema pode ser materializado em formatos acionáveis (cartas, simulador, planilha inteligente, mapa visual ou checklist operacional).',
      digitalProductionViability:
        'Viável em poucos dias com ferramentas acessíveis (Notion, Google Sheets, Canva/PDF imprimível ou mini-app HTML).',
      validationNeededNotice: [
        'As hipóteses de dor específica e formato preferido precisam de validação real com o público-alvo.',
        'As sugestões de preço são estimativas demonstrativas baseadas em produtos digitais de entrada.',
      ],
    },
    proposals: buildDomainAdaptiveProposals(subject, inferredNiche, {
      toolExample: `Ferramenta de Diagnóstico & Plano Expresso: ${subject}`,
      toolHow: `Em vez de ler um manual inteiro, o comprador responde a 5 critérios do seu cenário atual e recebe a rota exata de aplicação para "${subject}".`,
      cardsTitle: `Baralho Tático Imprimível: ${subject}`,
      cardsHow: `Cartas de ação rápida organizadas por tempo disponível (5m, 15m, 30m) para consulta física sem distrações no ecrã.`,
      systemTitle: `Planilha Inteligente & Checklist Operacional: ${subject}`,
      systemHow: `Painel pré-configurado que calcula prioridades automaticamente e gera a sequência semanal pronta a executar.`,
      calendarTitle: `Calendário Progressivo 21 Dias de Implementação: ${subject}`,
      calendarHow: `Mapa visual guiado onde cada dia desbloqueia apenas uma micro-tarefa verificável de 10 minutos.`,
      gameTitle: `Simulador Interativo & Kit de Decisão: ${subject}`,
      gameHow: `Aplicação digital leve em navegador que testa cenários “e se” e mostra o resultado concreto antes de o utilizador agir.`,
    }),
  };
}

function buildRecipeProposals(subject: string): ConceptionProposal[] {
  return [
    {
      id: 'conc-recipe-1',
      indexLabel: 'Concepção 01',
      structuralShiftSummary: 'Muda o mecanismo de resolução + experiência de utilização (de lista passiva para decisão reversa por ingredientes)',
      tangibleFormatTag: 'Sistema de Decisão Interativo + Aplicação Digital Simples',
      whyDifferentFromConventional:
        'Um eBook convencional obriga a escolher a receita antes de abrir o frigorífico. Este sistema parte exclusivamente dos ingredientes que já tem em casa neste momento.',
      provisionalName: 'Decisor de Jantar pelo Frigorífico (Sem Receitas Longas)',
      specificAudience: 'Famílias e casais com pouco tempo às 19h que chegam a casa cansados e com ingredientes soltos no frigorífico.',
      neglectedProblem:
        'A dor real não é falta de receitas na internet, mas a paralisia às 19h diante de 4 ingredientes desconexos sem querer ir ao supermercado.',
      differentiationInsight:
        'Inverter a lógica culinária tradicional: em vez de “receita → lista de compras”, usar “o que já tem em casa + tempo disponível → prato garantido”.',
      uniqueMechanism: 'Motor Reverso 3-Ingredientes + Filtro de Tempo (10 / 20 / 30 min)',
      howItWorksInPractice:
        'O comprador abre o seletor digital leve no telemóvel ou folha de matriz rápida, marca 2 a 3 itens que tem disponíveis (ex.: frango, cenoura, arroz) e o tempo limite; o sistema devolve imediatamente 3 combinações possíveis em instruções de 4 linhas.',
      concreteExpectedResult:
        'Decidir e iniciar o jantar em menos de 3 minutos sem precisar de comprar nada extra nem percorrer 80 páginas de PDF.',
      exactDeliverables: [
        'Aplicação Web Leve / Seletor Interativo de Ingredientes (funciona offline no navegador)',
        'Matriz Visual “1 Base → 4 Jantares” (PDF de 1 página para imprimir)',
        'Guia de Substituições Instantâneas (o que usar quando falta ovo, natas ou cebola)',
      ],
      buyerUsageExample:
        'Terça-feira às 19:40, a Mariana abre o seletor no telemóvel, toca em “ovos + espinafres + queijo” e filtro “15 min”. Em 40 segundos escolhe a frigideira rápida de 4 passos e evita pedir comida cara por aplicativo.',
      benefits: [
        'Resolve diretamente a fadiga de decisão noturna',
        'Reduz desperdício de legumes e sobras esquecidas',
        'Extremamente demonstrável num anúncio em vídeo de 10 segundos',
      ],
      limitations: [
        'Exige curadoria cuidadosa das combinações para não sugerir pratos estranhos',
        'Não atende quem procura gastronomia elaborada de fim de semana',
      ],
      productionDifficulty: 'Média',
      productionDifficultyReason: 'Requer estruturar a matriz de combinações em ficheiro HTML/JSON ou Notion filtrado.',
      hypothesesToValidate: [
        'Validar se o filtro por “tempo + utensílio único” aumenta mais a conversão do que o filtro por calorias.',
        'Confirmar se utilizadores preferem link web offline-first ou Notion.',
      ],
      priceEstimateText: '€ 24 – € 34 (estimativa demonstrativa)',
      priceEstimateNumericEur: 27,
      marketAdaptationPotential:
        'Muito alto: facilmente adaptável para Brasil, Espanha, França e EUA trocando apenas ingredientes regionais comuns.',
      heuristics: {
        originality: { level: 'Alta', reason: 'Inverte completamente o fluxo tradicional de um livro de receitas.' },
        mechanismClarity: { level: 'Alta', reason: '“Diga o que tem no frigorífico e veja o jantar em 60s” explica-se numa frase.' },
        easeOfUse: { level: 'Alta', reason: 'Uso em menos de 1 minuto no momento exato da fome.' },
        productionEase: { level: 'Média', reason: 'Exige montar matriz limpa e interface simples.' },
        visualDemoCapability: { level: 'Alta', reason: 'Ecrã a filtrar ingredientes em tempo real gera gancho forte para Reels/TikTok.' },
        audienceFit: { level: 'Alta', reason: 'Ataca o momento crítico das 19h em casas com pouco tempo.' },
      },
      status: 'disponivel',
    },
    {
      id: 'conc-recipe-2',
      indexLabel: 'Concepção 02',
      structuralShiftSummary: 'Muda o formato do produto + contexto de utilização (tátil, sem ecrã na cozinha)',
      tangibleFormatTag: 'Cartas Interativas Imprimíveis + Kit de Bancada',
      whyDifferentFromConventional:
        'Ao contrário de um eBook que obriga a mexer no telemóvel com mãos molhadas, vira um baralho físico por cores e tempo para ficar na porta do frigorífico.',
      provisionalName: 'Baralho de Cozinha “15 Minutos Sem Ecrã”',
      specificAudience: 'Pais e trabalhadores remotos que odeiam cozinhar a olhar para o telemóvel e querem envolver o parceiro na escolha.',
      neglectedProblem:
        'O incómodo físico de desbloquear o ecrã com mãos sujas e a eterna discussão doméstica “o que vamos comer hoje?”.',
      differentiationInsight:
        'Transformar o ato solitário de procurar receita num baralho visual categorizado por tempo real e louça suja (1 panela, frigideira ou forno).',
      uniqueMechanism: 'Codificação por Cor & Utensílio Único (Frente: foto/tempo · Verso: 4 passos)',
      howItWorksInPractice:
        'O comprador imprime o PDF formatado (ou envia para gráfica rápida), recorta ou dobra 40 cartas e separa em 3 maços na gaveta/ímã da cozinha: “10 min / 1 Frigideira”, “20 min / Forno Sem Olhar” e “Aproveitar Sobras”.',
      concreteExpectedResult:
        'Escolher a refeição fisicamente em 20 segundos puxando 3 cartas possíveis da caixa sem tocar no telemóvel durante todo o jantar.',
      exactDeliverables: [
        '40 Cartas Imprimíveis frente e verso (A4 pronto a recortar, com ícones de tempo e louça)',
        '3 Separadores de Categoria para gaveta ou íman de frigorífico',
        'Cartão-mestre de “Temperos Base” para nunca ficar sem sabor',
      ],
      buyerUsageExample:
        'Às 18:30, o João e a esposa puxam 2 cartas da pilha “15 min / 1 Panela”, escolhem uma e deixam a carta apoiada junto ao fogão enquanto cozinham sem distrações.',
      benefits: [
        'Experiência tangível e presenteável com altíssimo valor percebido',
        'Elimina distrações e sujidade no telemóvel durante o preparo',
        'Diferencia-se visualmente de qualquer PDF comum nas fotos de anúncio',
      ],
      limitations: [
        'Exige impressora em casa ou gráfica rápida (pode ser barreira para quem não imprime)',
      ],
      productionDifficulty: 'Baixa',
      productionDifficultyReason: 'Layout replicável no Canva/Figma em formato A4 pronto a imprimir.',
      hypothesesToValidate: [
        'Validar se incluir versão mobile-card em imagens salva no telemóvel ajuda quem não tem impressora.',
        'Testar apelo visual de cartas na mão nos criativos.',
      ],
      priceEstimateText: '€ 19 – € 29 (estimativa demonstrativa)',
      priceEstimateNumericEur: 22,
      marketAdaptationPotential:
        'Alto: cartas visuais com ícones universais traduzem-se facilmente para qualquer língua.',
      heuristics: {
        originality: { level: 'Alta', reason: 'Transforma conteúdo digital num objeto físico de cozinha.' },
        mechanismClarity: { level: 'Alta', reason: 'Baralho por tempo e quantidade de panelas sujas é intuitivo.' },
        easeOfUse: { level: 'Média-Alta', reason: 'Requer impressão única inicial; depois o uso diário é instantâneo.' },
        productionEase: { level: 'Alta', reason: 'Fácil de diagramar com template único reutilizável.' },
        visualDemoCapability: { level: 'Alta', reason: 'Segurar o baralho impresso em vídeo cria diferenciação imediata.' },
        audienceFit: { level: 'Alta', reason: 'Perfeito para casais e famílias cansadas de ecrãs à noite.' },
      },
      status: 'disponivel',
    },
    {
      id: 'conc-recipe-3',
      indexLabel: 'Concepção 03',
      structuralShiftSummary: 'Muda a sequência de execução + mecanismo operacional (de cozinhar todos os dias para montagem modular semanal)',
      tangibleFormatTag: 'Planilha Inteligente + Mapa Visual de Montagem Modular',
      whyDifferentFromConventional:
        'Livros de receitas assumem que vai cozinhar do zero todos os dias. Este sistema separa 45 minutos no domingo para criar 4 bases combináveis em 10 pratos diferentes.',
      provisionalName: 'Sistema de Montagem Modular 45m (Comida Fresca Sem Repetir)',
      specificAudience: 'Profissionais ocupados que detestam comer marmitas repetidas iguais 5 dias seguidos mas não querem cozinhar à noite.',
      neglectedProblem:
        'O mito de que “batch cooking” obriga a comer o mesmo tupperware triste de segunda a sexta.',
      differentiationInsight:
        'Em vez de congelar pratos prontos iguais, preparar apenas 3 proteínas neutras + 3 bases vegetais + 3 molhos de 2 minutos que geram pratos distintos na hora.',
      uniqueMechanism: 'Matriz Combinatória 3×3×3 com Lista de Compras Automática em Planilha',
      howItWorksInPractice:
        'Na planilha inteligente, o utilizador escolhe quantas pessoas comem em casa e o sistema gera a lista exata do supermercado + o roteiro cronometrado de 45 minutos (ordem de forno e fogão em paralelo) + mapa visual de combinações para segunda a sexta.',
      concreteExpectedResult:
        'Cozinhar apenas uma vez por 45 minutos e montar jantares variados e frescos em 6 minutos nos dias úteis.',
      exactDeliverables: [
        'Planilha Inteligente (Google Sheets/Excel) que ajusta porções e cria lista de compras por corredor',
        'Roteiro Cronometrado de 45 Minutos (sequência paralela forno + fogão)',
        'Mapa Visual de 18 Combinações com 3 Molhos Express de 2 Minutos',
      ],
      buyerUsageExample:
        'Domingo às 17h a Ana segue a ordem cronometrada em 45m. Na terça monta tacos rápidos com o frango base e molho cítrico; na quinta usa o mesmo frango num arroz cremoso de 6 minutos.',
      benefits: [
        'Economia radical de tempo semanal e louça suja',
        'Lista de compras automática reduz gastos no supermercado',
      ],
      limitations: [
        'Requer disciplina de 45 minutos num dia específico da semana',
      ],
      productionDifficulty: 'Média',
      productionDifficultyReason: 'Fórmulas simples na planilha + diagrama visual de combinações.',
      hypothesesToValidate: [
        'Validar se o foco em “sem comer comida repetida” reduz a principal objeção ao batch cooking.',
      ],
      priceEstimateText: '€ 27 – € 39 (estimativa demonstrativa)',
      priceEstimateNumericEur: 29,
      marketAdaptationPotential:
        'Muito alto em mercados urbanos da Europa, América do Norte e Brasil.',
      heuristics: {
        originality: { level: 'Média-Alta', reason: 'Aplica lógica de linha de montagem modular à cozinha caseira.' },
        mechanismClarity: { level: 'Alta', reason: 'Matriz 3×3×3 e cronómetro de 45m são fáceis de visualizar.' },
        easeOfUse: { level: 'Média-Alta', reason: 'Planilha automatiza compras, mas exige bloco semanal de 45m.' },
        productionEase: { level: 'Média-Alta', reason: 'Google Sheets + mapa em 1 folha.' },
        visualDemoCapability: { level: 'Alta', reason: 'Mostrar 1 tabuleiro gerar 5 pratos visuais diferentes.' },
        audienceFit: { level: 'Alta', reason: 'Forte para quem trabalha fora ou em regime híbrido.' },
      },
      status: 'disponivel',
    },
    {
      id: 'conc-recipe-4',
      indexLabel: 'Concepção 04',
      structuralShiftSummary: 'Muda o público específico e a dinâmica emocional (de tarefa solitária para jogo familiar pais & filhos)',
      tangibleFormatTag: 'Jogo e Dinâmica Familiar + Calendário de Missões',
      whyDifferentFromConventional:
        'Um eBook ignora que o maior stress do jantar com crianças é a recusa alimentar e o cansaço dos pais. Aqui a refeição vira uma missão cooperativa de 20 minutos.',
      provisionalName: 'Cozinha em Equipa: Jogo de Missões do Jantar em Família',
      specificAudience: 'Pais e mães com filhos entre os 5 e 11 anos que querem sair do ciclo “crianças no ecrã enquanto adultos cozinham estressados”.',
      neglectedProblem:
        'Crianças recusam legumes desconhecidos à mesa e os pais acabam por fazer dois jantares separados ou recorrer a ultraprocessados.',
      differentiationInsight:
        'Quando a criança participa na missão de montar ou escolher 1 ingrediente-surpresa, a resistência à mesa cai drasticamente e o preparo vira tempo de qualidade.',
      uniqueMechanism: 'Sistema de Papéis por Idade (Ajudante / Misturador / Chef) + Roleta de Ingredientes',
      howItWorksInPractice:
        'Antes de começar, a família gira a roleta imprimível ou digital de tema da noite, atribui funções seguras por idade no cartão de missão e marca os autocolantes/selos no calendário semanal da cozinha.',
      concreteExpectedResult:
        'Reduzir birras à mesa e envolver crianças na preparação de 3 jantares caseiros simples por semana sem aumentar a bagunça.',
      exactDeliverables: [
        'Tabuleiro / Calendário Imprimível “20 Missões de Cozinha” com crachás de papel',
        '15 Fichas de Pratos em Equipa com tarefas seguras destacadas para crianças de 5–11 anos',
        'Guia Rápido de 1 Página para Pais (como dividir bancada sem perder tempo)',
      ],
      buyerUsageExample:
        'Sexta-feira, o Pedro (7 anos) assume a missão “Chef dos Molhos” com a ficha ilustrada enquanto a mãe trata da proteína no forno. Ele prova a salada que ajudou a montar.',
      benefits: [
        'Saída completa da guerra de preço contra eBooks genéricos de receitas',
        'Posicionamento emocional fortíssimo para famílias e datas como Dia da Mãe/Pai/Férias',
      ],
      limitations: [
        'Público mais nichado (apenas famílias com crianças nessa faixa etária)',
      ],
      productionDifficulty: 'Média',
      productionDifficultyReason: 'Requer design lúdico ilustrado e divisão clara de tarefas seguras.',
      hypothesesToValidate: [
        'Validar qual faixa etária gera maior interesse dos pais (4–7 anos vs. 8–12 anos).',
      ],
      priceEstimateText: '€ 19 – € 27 (estimativa demonstrativa)',
      priceEstimateNumericEur: 24,
      marketAdaptationPotential:
        'Alto: dinâmicas familiares e ilustrações têm excelente aceitação em PT, BR, ES e FR.',
      heuristics: {
        originality: { level: 'Alta', reason: 'Transforma cozinha caseira em produto de dinâmica familiar.' },
        mechanismClarity: { level: 'Alta', reason: 'Papéis por idade + missões semanais são fáceis de entender.' },
        easeOfUse: { level: 'Média-Alta', reason: 'Divertido, embora pensado mais para noites com 25m disponíveis.' },
        productionEase: { level: 'Média', reason: 'Exige ilustrações e diagramação lúdica limpa.' },
        visualDemoCapability: { level: 'Alta', reason: 'Pais e filhos a usar as fichas na bancada gera conexão imediata.' },
        audienceFit: { level: 'Alta', reason: 'Resolve dor emocional + prática simultaneamente em famílias.' },
      },
      status: 'disponivel',
    },
    {
      id: 'conc-recipe-5',
      indexLabel: 'Concepção 05',
      structuralShiftSummary: 'Muda o resultado tangível entregue (foco económico: diagnóstico de desperdício + transformação de sobras)',
      tangibleFormatTag: 'Ferramenta de Diagnóstico + Checklists Operacionais Anti-Desperdício',
      whyDifferentFromConventional:
        'Em vez de ensinar pratos novos que exigem gastar dinheiro no mercado, foca em transformar sobras e restos em refeições completas e medir a poupança mensal.',
      provisionalName: 'Operação Frigorífico Zero Desperdício (Transformador de Sobras)',
      specificAudience: 'Casas preocupadas com o aumento da conta de supermercado que deitam comida fora todas as semanas.',
      neglectedProblem:
        'Famílias perdem dinheiro silenciosamente todos os meses porque meio arroz de ontem, restos de frango e legumes murchos não sabem virar um prato apetecível.',
      differentiationInsight:
        'Vender economia direta no orçamento alimentar através de uma ferramenta de resgate de sobras em 3 passos — o produto “paga-se sozinho” na primeira semana.',
      uniqueMechanism: 'Calculadora de Desperdício + 12 Fórmulas Universais de Resgate (“De Resto a Prato Novo”)',
      howItWorksInPractice:
        'O utilizador faz o diagnóstico rápido de 2 minutos para estimar quanto perde por mês em comida estragada, cola o checklist magnético “Sexta de Limpa-Frigorífico” e aplica as fórmulas de transformação (tortilha, gratinado, salteado, caldo) conforme a sobra.',
      concreteExpectedResult:
        'Aproveitar sobras acumuladas durante a semana em jantares completos de 12 minutos e reduzir compras desnecessárias.',
      exactDeliverables: [
        'Ferramenta de Diagnóstico & Estimador de Economia Mensal (Planilha/Web)',
        'Checklist Operacional “Ordem de Validade no Frigorífico” (imprimível)',
        '12 Fórmulas Visuais de Transformação de Sobras (sem receita rígida)',
      ],
      buyerUsageExample:
        'Quinta-feira antes de ir às compras, a Carla verifica o checklist de validade, junta restos de arroz, legumes e frango assado numa das 12 fórmulas e evita gastar mais € 30 num pedido ou compra extra.',
      benefits: [
        'Apelo financeiro direto: fácil justificar o preço do produto como economia no supermercado',
        'Muito complementar a ofertas de finanças familiares',
      ],
      limitations: [
        'Menos aspiracional para quem procura “aprender pratos novos” por prazer',
      ],
      productionDifficulty: 'Baixa',
      productionDifficultyReason: 'Estrutura objetiva baseada em fórmulas universais + calculadora simples.',
      hypothesesToValidate: [
        'Testar se o ângulo “economizar no supermercado” converte melhor que “comer melhor em casa” em períodos de inflação.',
      ],
      priceEstimateText: '€ 17 – € 24 (estimativa demonstrativa)',
      priceEstimateNumericEur: 19,
      marketAdaptationPotential:
        'Muito alto: sensibilidade ao custo alimentar é universal em PT, BR, ES e LATAM.',
      heuristics: {
        originality: { level: 'Média-Alta', reason: 'Reposiciona culinária como ferramenta de economia doméstica.' },
        mechanismClarity: { level: 'Alta', reason: 'Transformar sobras para parar de deitar dinheiro fora é cristalino.' },
        easeOfUse: { level: 'Alta', reason: 'Fórmulas flexíveis não exigem medidas exatas.' },
        productionEase: { level: 'Alta', reason: 'Rápido de montar e validar em poucos dias.' },
        visualDemoCapability: { level: 'Média-Alta', reason: 'Antes/depois de restos de frigorífico em 1 prato final.' },
        audienceFit: { level: 'Alta', reason: 'Forte aderência para orçamento familiar consciente.' },
      },
      status: 'disponivel',
    },
  ];
}

function buildDomainAdaptiveProposals(
  subject: string,
  niche: string,
  spec: {
    toolExample: string;
    toolHow: string;
    cardsTitle: string;
    cardsHow: string;
    systemTitle: string;
    systemHow: string;
    calendarTitle: string;
    calendarHow: string;
    gameTitle: string;
    gameHow: string;
  }
): ConceptionProposal[] {
  return [
    {
      id: `conc-adapt-${Date.now()}-1`,
      indexLabel: 'Concepção 01',
      structuralShiftSummary: 'Muda o mecanismo de resolução + personalização (ferramenta de diagnóstico condicional em vez de leitura linear)',
      tangibleFormatTag: 'Ferramenta de Diagnóstico + Aplicação Digital Simples',
      whyDifferentFromConventional:
        'Em vez de entregar um documento estático igual para todos, filtra apenas a ação exata necessária para o cenário atual do comprador.',
      provisionalName: spec.toolExample,
      specificAudience: `Compradores em ${niche} que já se frustraram com materiais teóricos longos e querem direção personalizada imediata.`,
      neglectedProblem:
        'Consumo passivo sem saber qual é o primeiro passo prioritário para o seu caso específico hoje.',
      differentiationInsight:
        'Substituir páginas de explicação por um motor condicional de 4 a 5 perguntas que devolve o plano mínimo executável.',
      uniqueMechanism: 'Diagnóstico Condicional em 5 Sinais → Rota de Execução Única',
      howItWorksInPractice: spec.toolHow,
      concreteExpectedResult:
        'Clareza imediata do próximo passo em menos de 5 minutos, eliminando paralisia de análise.',
      exactDeliverables: [
        'Ferramenta / Calculadora Web Simples ou Notion Condicional',
        'Cartão-resumo com os 3 perfis de ação e erros a evitar',
      ],
      buyerUsageExample: `Ao adquirir "${spec.toolExample}", o utilizador abre a ferramenta no navegador, preenche os seus 4 parâmetros reais e sai no mesmo instante com o plano de ação da semana.`,
      benefits: [
        'Perceção de software/ferramenta prática com valor superior a um PDF comum',
        'Demonstração visual muito forte em anúncios de ecrã',
      ],
      limitations: [
        'Exige definir bem as regras lógicas de recomendação para cobrir cenários reais',
      ],
      productionDifficulty: 'Média',
      productionDifficultyReason: 'Construível como página HTML/JS interativa leve ou planilha condicional.',
      hypothesesToValidate: [
        'Confirmar se o público valoriza mais a rapidez do diagnóstico ou o detalhe do passo-a-passo final.',
      ],
      priceEstimateText: '€ 24 – € 37 (estimativa demonstrativa)',
      priceEstimateNumericEur: 27,
      marketAdaptationPotential: 'Alto em qualquer mercado digital ao traduzir os 5 critérios.',
      heuristics: {
        originality: { level: 'Alta', reason: 'Converte conteúdo passivo em ferramenta de decisão.' },
        mechanismClarity: { level: 'Alta', reason: 'Entrada simples → saída personalizada.' },
        easeOfUse: { level: 'Alta', reason: 'Uso em menos de 5 minutos.' },
        productionEase: { level: 'Média', reason: 'Requer lógica de decisão estruturada.' },
        visualDemoCapability: { level: 'Alta', reason: 'Gravar o ecrã mostrando a resposta instantânea.' },
        audienceFit: { level: 'Alta', reason: 'Ideal para quem não quer ler manuais extensos.' },
      },
      status: 'disponivel',
    },
    {
      id: `conc-adapt-${Date.now()}-2`,
      indexLabel: 'Concepção 02',
      structuralShiftSummary: 'Muda o formato do produto + contexto de utilização (suporte físico/imprimível no momento real de ação)',
      tangibleFormatTag: 'Cartas Interativas Imprimíveis + Kit de Decisão',
      whyDifferentFromConventional:
        'Retira o uso da frente de um PDF longo e leva lembretes e sequências táteis diretamente para a mesa, secretária ou espaço de uso.',
      provisionalName: spec.cardsTitle,
      specificAudience: `Utilizadores que sofrem fadiga de ecrã e esquecem o que aprenderam assim que fecham o separador do navegador.`,
      neglectedProblem:
        'A desconexão física entre o momento de estudar uma solução e o momento real em que o problema acontece.',
      differentiationInsight:
        'Entregar peças visuais prontas para imprimir e consultar em 10 segundos no ambiente físico do utilizador.',
      uniqueMechanism: 'Sistema Tátil de Consulta Rápida por Situação',
      howItWorksInPractice: spec.cardsHow,
      concreteExpectedResult:
        'Execução imediata no ambiente real sem precisar de voltar a procurar aulas ou capítulos.',
      exactDeliverables: [
        'Baralho de 24 a 36 Cartas Imprimíveis frente e verso (PDF A4)',
        'Guia Rápido de 1 página para organizar as cartas por prioridade',
      ],
      buyerUsageExample: `Em vez de abrir um curso, o comprador puxa a carta da situação atual da mesa e aplica os 3 passos impressos no verso em menos de 10 minutos.`,
      benefits: [
        'Diferenciação estética imediata face a concorrentes genéricos',
        'Baixíssimo custo de manutenção técnica',
      ],
      limitations: [
        'Depende de o utilizador estar disposto a imprimir ou guardar as cartas como imagens rápidas',
      ],
      productionDifficulty: 'Baixa',
      productionDifficultyReason: 'Template limpo replicável para todas as cartas em PDF.',
      hypothesesToValidate: [
        'Validar se o formato imprimível atrai ou reduz o público B2B face ao B2C.',
      ],
      priceEstimateText: '€ 17 – € 27 (estimativa demonstrativa)',
      priceEstimateNumericEur: 19,
      marketAdaptationPotential: 'Alto com ícones universais e layout adaptável.',
      heuristics: {
        originality: { level: 'Alta', reason: 'Formato tátil raro na maioria dos nichos.' },
        mechanismClarity: { level: 'Alta', reason: 'Cartões por situação explicam-se visualmente.' },
        easeOfUse: { level: 'Média-Alta', reason: 'Impressão única; consulta imediata.' },
        productionEase: { level: 'Alta', reason: 'Produção gráfica direta sem código.' },
        visualDemoCapability: { level: 'Alta', reason: 'Produto fotogénico em vídeo e carrosséis.' },
        audienceFit: { level: 'Média-Alta', reason: 'Muito forte em rotinas práticas e familiares.' },
      },
      status: 'disponivel',
    },
    {
      id: `conc-adapt-${Date.now()}-3`,
      indexLabel: 'Concepção 03',
      structuralShiftSummary: 'Muda o resultado tangível entregue + automação do cálculo ou organização',
      tangibleFormatTag: 'Planilha Inteligente + Checklists Operacionais',
      whyDifferentFromConventional:
        'Substitui explicações em texto por um painel pré-construído que faz contas, triagens e organiza dados automaticamente.',
      provisionalName: spec.systemTitle,
      specificAudience: `Utilizadores orientados a dados e profissionais que querem ter um sistema pronto em 10 minutos sem construir nada do zero.`,
      neglectedProblem:
        'Perda de tempo a montar planilhas ou sistemas próprios depois de comprar um guia teórico.',
      differentiationInsight:
        'Vender a infraestrutura operacional já pronta (“duplique e preencha apenas as células destacadas”) em vez da teoria por trás dela.',
      uniqueMechanism: 'Painel Pré-Montado de 1 Ecrã com Alertas Visuais Semáforo',
      howItWorksInPractice: spec.systemHow,
      concreteExpectedResult:
        'Redução drástica do trabalho manual repetitivo logo na primeira semana de utilização.',
      exactDeliverables: [
        'Planilha Inteligente ou Workspace Notion pronto a duplicar',
        'Checklist Operacional de 1 página com rotina semanal de 12 minutos',
      ],
      buyerUsageExample: `O comprador duplica o painel em 2 cliques, cola os seus números ou tarefas atuais e visualiza na hora os pontos vermelhos que exigem ação.`,
      benefits: [
        'Alta perceção de utilidade imediata',
        'Fácil de empacotar com order bump complementar',
      ],
      limitations: [
        'Pode intimidar utilizadores que rejeitam completamente planilhas se não tiver bom onboarding visual',
      ],
      productionDifficulty: 'Média',
      productionDifficultyReason: 'Requer fórmulas limpas, proteção de células e teste de usabilidade.',
      hypothesesToValidate: [
        'Validar preferência entre Google Sheets vs. Notion no mercado escolhido.',
      ],
      priceEstimateText: '€ 22 – € 34 (estimativa demonstrativa)',
      priceEstimateNumericEur: 27,
      marketAdaptationPotential: 'Muito alto; moedas e labels adaptam-se em minutos.',
      heuristics: {
        originality: { level: 'Média-Alta', reason: 'Foco em sistema operacional pronto em vez de conteúdo.' },
        mechanismClarity: { level: 'Alta', reason: 'Semáforo visual de 1 ecrã é claro.' },
        easeOfUse: { level: 'Média-Alta', reason: 'Simples após duplicação inicial.' },
        productionEase: { level: 'Média-Alta', reason: 'Construção rápida em Sheets/Notion.' },
        visualDemoCapability: { level: 'Alta', reason: 'Demonstração direta de células a mudar de cor.' },
        audienceFit: { level: 'Alta', reason: 'Excelente aderência em finanças, produtividade e B2B.' },
      },
      status: 'disponivel',
    },
    {
      id: `conc-adapt-${Date.now()}-4`,
      indexLabel: 'Concepção 04',
      structuralShiftSummary: 'Muda a sequência de execução + ritmo temporal (de material massivo para cadência cronológica progressiva)',
      tangibleFormatTag: 'Calendário Personalizado + Sistema de Acompanhamento',
      whyDifferentFromConventional:
        'Elimina a sobrecarga de receber tudo de uma vez e organiza a implementação numa sequência exata de micro-etapas no tempo.',
      provisionalName: spec.calendarTitle,
      specificAudience: `Pessoas que compram produtos digitais e nunca passam da página 10 porque tentam mudar tudo no primeiro dia.`,
      neglectedProblem:
        'Abandono prematuro causado por falta de sequência realista distribuída no calendário semanal.',
      differentiationInsight:
        'Estruturar a solução como um percurso cronológico de baixa fricção (1 ação de 10 minutos por marco temporal).',
      uniqueMechanism: 'Cadência Progressiva de Baixa Fricção + Mapa Visual de Avanço',
      howItWorksInPractice: spec.calendarHow,
      concreteExpectedResult:
        'Aumentar a taxa de conclusão do comprador entregando progresso visível passo a passo sem sobrecarga.',
      exactDeliverables: [
        'Mapa / Calendário Visual de Execução Progressiva',
        'Fichas Curtas Diárias ou Semanais com critério claro de “Concluído”',
      ],
      buyerUsageExample: `Na primeira segunda-feira, o comprador olha apenas para o bloco “Dia 1 (10m)”, conclui a ação marcada e avança sem sentir peso.`,
      benefits: [
        'Excelente retenção e sensação de progresso constante',
        'Fácil de ligar a datas sazonais (janeiro, pós-férias, fecho de trimestre)',
      ],
      limitations: [
        'Menos imediato para quem precisa de resolver uma urgência num único dia',
      ],
      productionDifficulty: 'Baixa',
      productionDifficultyReason: 'Sequenciamento claro em formato visual + cartões de etapa.',
      hypothesesToValidate: [
        'Testar duração ideal da cadência (7 dias vs. 14 dias vs. 21 dias).',
      ],
      priceEstimateText: '€ 17 – € 29 (estimativa demonstrativa)',
      priceEstimateNumericEur: 22,
      marketAdaptationPotential: 'Alto com alinhamento simples às datas do país-alvo.',
      heuristics: {
        originality: { level: 'Média', reason: 'Diferencia-se pela cadência e controlo de ritmo.' },
        mechanismClarity: { level: 'Alta', reason: '“10 minutos por etapa durante X dias” comunica fácil.' },
        easeOfUse: { level: 'Alta', reason: 'Zero dúvida sobre o que fazer primeiro.' },
        productionEase: { level: 'Alta', reason: 'Criação rápida em layout visual.' },
        visualDemoCapability: { level: 'Média-Alta', reason: 'Mapa de etapas visuais fácil de mostrar.' },
        audienceFit: { level: 'Alta', reason: 'Ótimo para perfis que procrastinam.' },
      },
      status: 'disponivel',
    },
    {
      id: `conc-adapt-${Date.now()}-5`,
      indexLabel: 'Concepção 05',
      structuralShiftSummary: 'Muda o mecanismo + experiência interativa (simulador prático antes da execução real)',
      tangibleFormatTag: 'Simulador + Kit de Decisão Interativo',
      whyDifferentFromConventional:
        'Permite ao comprador testar cenários, prever consequências e prevenir erros comuns antes de gastar tempo ou dinheiro na vida real.',
      provisionalName: spec.gameTitle,
      specificAudience: `Compradores cautelosos ou analíticos que hesitam em agir por medo de cometer erros evitáveis.`,
      neglectedProblem:
        'Insegurança na tomada de decisão inicial por não conseguir visualizar o impacto das escolhas antes de executar.',
      differentiationInsight:
        'Entregar um ambiente seguro de simulação e auditoria preventiva em vez de conselhos genéricos.',
      uniqueMechanism: 'Simulação Preventiva “E Se?” + Score Prático de Prontidão',
      howItWorksInPractice: spec.gameHow,
      concreteExpectedResult:
        'Decisão fundamentada com identificação prévia de riscos e plano direto de correção.',
      exactDeliverables: [
        'Simulador / Matriz Interativa de Cenários',
        'Checklist Preventivo dos 7 Erros Comuns do Nicho',
      ],
      buyerUsageExample: `Antes de tomar a decisão real, o utilizador testa 2 cenários no simulador, vê onde perderia margem ou tempo e ajusta o plano em 5 minutos.`,
      benefits: [
        'Reduz objeção de compra por medo de errar',
        'Posiciona a oferta num patamar mais técnico/consultivo',
      ],
      limitations: [
        'Menos apelativo para compradores puramente impulsivos que preferem algo pronto a copiar',
      ],
      productionDifficulty: 'Média',
      productionDifficultyReason: 'Construível como simulador em planilha ou mini-app HTML sem servidor.',
      hypothesesToValidate: [
        'Verificar se o termo “Simulador” ou “Auditoria” gera maior taxa de cliques no mercado-alvo.',
      ],
      priceEstimateText: '€ 27 – € 42 (estimativa demonstrativa)',
      priceEstimateNumericEur: 32,
      marketAdaptationPotential: 'Alto em mercados europeus e B2B sensíveis a risco.',
      heuristics: {
        originality: { level: 'Alta', reason: 'Simulação preventiva substitui texto descritivo.' },
        mechanismClarity: { level: 'Média-Alta', reason: 'Precisa de exemplo claro do que está a ser simulado.' },
        easeOfUse: { level: 'Média-Alta', reason: 'Interativo e guiado por campos claros.' },
        productionEase: { level: 'Média', reason: 'Requer modelagem cuidadosa das variáveis.' },
        visualDemoCapability: { level: 'Alta', reason: 'Alterar 1 variável e ver resultado mudar ao vivo.' },
        audienceFit: { level: 'Média-Alta', reason: 'Forte em perfis analíticos e profissionais.' },
      },
      status: 'disponivel',
    },
  ];
}

export function combineTwoConceptions(
  a: ConceptionProposal,
  b: ConceptionProposal,
  customName?: string
): ConceptionProposal {
  const mergedDeliverables = Array.from(
    new Set([...a.exactDeliverables.slice(0, 2), ...b.exactDeliverables.slice(0, 2)])
  );
  const avgPrice = Math.round((a.priceEstimateNumericEur + b.priceEstimateNumericEur) / 2);

  return {
    id: `conc-comb-${Date.now()}`,
    indexLabel: 'Concepção Combinada',
    structuralShiftSummary: `Híbrido estrutural: une "${a.tangibleFormatTag}" com "${b.tangibleFormatTag}"`,
    tangibleFormatTag: `${a.tangibleFormatTag.split('+')[0].trim()} + ${b.tangibleFormatTag.split('+')[0].trim()}`,
    whyDifferentFromConventional: `Combina a força de "${a.provisionalName}" (${a.uniqueMechanism}) com o entregável prático de "${b.provisionalName}".`,
    provisionalName:
      customName?.trim() ||
      `${a.provisionalName.split('(')[0].trim()} + ${b.provisionalName.split('(')[0].trim()}`,
    specificAudience: `${a.specificAudience} (com extensão para: ${b.specificAudience})`,
    neglectedProblem: `${a.neglectedProblem} Além disso: ${b.neglectedProblem}`,
    differentiationInsight: `${a.differentiationInsight} Potenciado por: ${b.differentiationInsight}`,
    uniqueMechanism: `${a.uniqueMechanism} + ${b.uniqueMechanism}`,
    howItWorksInPractice: `${a.howItWorksInPractice}\n\nComplemento combinado: ${b.howItWorksInPractice}`,
    concreteExpectedResult: `${a.concreteExpectedResult} Somado a: ${b.concreteExpectedResult}`,
    exactDeliverables: mergedDeliverables,
    buyerUsageExample: a.buyerUsageExample,
    benefits: Array.from(new Set([...a.benefits.slice(0, 2), ...b.benefits.slice(0, 2)])),
    limitations: [
      'Atenção para não complicar o produto ao somar dois formatos distintos — validar se cada peça é mesmo necessária.',
    ],
    productionDifficulty:
      a.productionDifficulty === 'Alta' || b.productionDifficulty === 'Alta' ? 'Alta' : 'Média',
    productionDifficultyReason: 'Combina duas estruturas; manter apenas as peças essenciais na primeira versão.',
    hypothesesToValidate: [
      'Validar se a combinação dos dois entregáveis aumenta a conversão sem atrasar o primeiro uso.',
    ],
    priceEstimateText: `€ ${Math.max(15, avgPrice - 4)} – € ${avgPrice + 8} (estimativa demonstrativa)`,
    priceEstimateNumericEur: avgPrice,
    marketAdaptationPotential: a.marketAdaptationPotential,
    heuristics: {
      originality: { level: 'Alta', reason: 'Arquitetura híbrida criada a partir de duas abordagens distintas.' },
      mechanismClarity: { level: 'Média-Alta', reason: 'Garantir que a promessa principal continua simples numa frase.' },
      easeOfUse: { level: 'Média-Alta', reason: 'Manter a ordem de uso clara para o comprador.' },
      productionEase: { level: 'Média', reason: 'Exige coordenar duas peças complementares.' },
      visualDemoCapability: { level: 'Alta', reason: 'Kit visualmente rico para demonstração.' },
      audienceFit: { level: 'Alta', reason: 'Ajustado diretamente pelo estrategista.' },
    },
    status: 'aprovada',
    isCombined: true,
  };
}
