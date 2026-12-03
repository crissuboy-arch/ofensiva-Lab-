import { MONTH_FULL_NAMES } from '../data/marketsData';
import {
  GeneratedSeasonalIdea,
  MarketCountry,
  SeasonalIdeaFormState,
} from '../types/radar';

const MECHANISM_ANGLES = [
  {
    prefix: 'Protocolo 15 Minutos',
    mechanism: 'Método de Bloco Único Guiado em 3 etapas sequenciais sem fricção inicial',
    justification: 'Reduz a barreira de entrada para quem adia a execução por falta de tempo ou excesso de teoria.',
  },
  {
    prefix: 'Sistema Semáforo',
    mechanism: 'Triagem Visual por Prioridade (Verde / Amarelo / Vermelho) pronta para aplicação imediata',
    justification: 'Facilita a tomada de decisão rápida e torna o progresso visível desde o primeiro uso.',
  },
  {
    prefix: 'Kit Express Plug-and-Play',
    mechanism: 'Estrutura pré-preenchida com modelos prontos para copiar, adaptar e executar no mesmo dia',
    justification: 'Responde diretamente à procura por soluções práticas de implementação no próprio dia.',
  },
  {
    prefix: 'Matriz Anti-Desperdício',
    mechanism: 'Diagnóstico Rápido em 5 perguntas que elimina passos desnecessários antes de agir',
    justification: 'Diferencia-se de materiais extensos ao atacar primeiro as fugas de tempo ou orçamento.',
  },
  {
    prefix: 'Caderno Tático Sazonal',
    mechanism: 'Sequência de Revisão Curta em ciclos semanais alinhados ao marco temporal escolhido',
    justification: 'Usa a urgência natural da data comercial para transformar intenção pontual em hábito.',
  },
  {
    prefix: 'Plano de Ação 7 Dias',
    mechanism: 'Micro-entregas diárias de 10 minutos com checklist de conclusão verificável',
    justification: 'Ideal para públicos que já tentaram soluções longas e abandonaram a meio.',
  },
  {
    prefix: 'Arquitetura Modular',
    mechanism: 'Blocos independentes combináveis conforme o momento e o nível de maturidade do utilizador',
    justification: 'Permite posicionar o produto como adaptável sem exigir configuração técnica complexa.',
  },
  {
    prefix: 'Guia Decisório Direto',
    mechanism: 'Árvore de Decisão Prática com cenários reais e respostas prontas para aplicar',
    justification: 'Reduz a dúvida operacional no momento exato em que o problema acontece.',
  },
  {
    prefix: 'Roteiro Blindado',
    mechanism: 'Checklist Preventivo de Erros Comuns combinado com modelo de execução guiada',
    justification: 'Atrai compradores motivados por evitar erros custosos na janela sazonal.',
  },
  {
    prefix: 'Painel de Controlo Enxuto',
    mechanism: 'Indicador único semanal de progresso sem métricas paralelas que distraem o utilizador',
    justification: 'Posiciona a simplicidade como principal vantagem competitiva face a ferramentas complexas.',
  },
];

export function generateDemonstrativeSeasonalIdeas(
  form: SeasonalIdeaFormState,
  market: MarketCountry
): GeneratedSeasonalIdea[] {
  const effectiveNiche =
    form.niche === 'Outro' ? form.customNiche.trim() || 'Nicho Personalizado' : form.niche;
  const effectiveFormat =
    form.productFormat === 'Outro'
      ? form.customProductFormat.trim() || 'Produto Digital'
      : form.productFormat;

  const selectedMonthNames = form.selectedMonths
    .slice()
    .sort((a, b) => a - b)
    .map((m) => MONTH_FULL_NAMES[m]);

  const activeDateAnchors: string[] = [];
  if (form.selectedEventTitles.length > 0) {
    activeDateAnchors.push(...form.selectedEventTitles);
  }
  if (form.customEventName.trim()) {
    const customDateText = form.customDate ? ` (${form.customDate})` : '';
    activeDateAnchors.push(`${form.customEventName.trim()}${customDateText}`);
  } else if (form.customDate) {
    activeDateAnchors.push(`Data personalizada (${form.customDate})`);
  }

  const periodLabel =
    selectedMonthNames.length > 0
      ? `${selectedMonthNames.join(', ')} de ${form.selectedYear}`
      : form.customDate
      ? `Data ${form.customDate}`
      : `Ano ${form.selectedYear}`;

  const shortSubniche = form.subniche.trim() || effectiveNiche;
  const cleanPain =
    form.mainPain.trim() || 'Dificuldade em organizar e executar com consistência sem perder horas.';
  const cleanDesire =
    form.desiredTransformation.trim() || 'Alcançar resultado previsível em poucos minutos por semana.';
  const cleanTest = form.testInstructions.trim();

  const count = Math.min(20, Math.max(1, Number(form.quantity) || 8));
  const results: GeneratedSeasonalIdea[] = [];

  for (let i = 0; i < count; i++) {
    const angle = MECHANISM_ANGLES[i % MECHANISM_ANGLES.length];
    const anchor =
      activeDateAnchors.length > 0
        ? activeDateAnchors[i % activeDateAnchors.length]
        : selectedMonthNames.length > 0
        ? `${selectedMonthNames[i % selectedMonthNames.length]} ${form.selectedYear}`
        : periodLabel;

    const minP = Math.max(1, Math.round(form.minPrice));
    const maxP = Math.max(minP, Math.round(form.maxPrice));
    const stepSpan = maxP - minP;
    const suggestedLow = minP + Math.round((stepSpan * (i % 3)) / 4);
    const suggestedHigh = Math.min(maxP, Math.max(suggestedLow, suggestedLow + Math.max(2, Math.round(stepSpan * 0.45))));

    const provisionalName = `${angle.prefix}: ${shortSubniche} (${anchor.split('(')[0].trim()})`;
    const priceRangeText = `${form.currencySymbol} ${suggestedLow} – ${form.currencySymbol} ${suggestedHigh} (${form.currencyCode})`;

    const seasonalRelation =
      activeDateAnchors.length > 0
        ? `Desenhado especificamente para "${anchor}" dentro da janela selecionada (${periodLabel}) no mercado ${market.flag} ${market.name}.`
        : `Alinhado ao período selecionado (${periodLabel}) no mercado ${market.flag} ${market.name}, sem datas fora do intervalo escolhido.`;

    const testHypothesisNote = cleanTest
      ? `Validar a hipótese definida para esta leva: "${cleanTest}".`
      : `Validar qual gancho converte melhor entre dor imediata e ganho de tempo para ${form.audienceType}.`;

    results.push({
      id: `seas-idea-${Date.now()}-${i}`,
      provisionalName,
      targetAudience: `${form.audienceType} em ${market.name} (${form.language}) focado em ${shortSubniche}`,
      niche: effectiveNiche,
      subniche: shortSubniche,
      specificProblem: cleanPain,
      differentiationMechanism: `${angle.mechanism} · Preferência de posicionamento: concorrência ${form.competitionLevel.toLowerCase()}.`,
      recommendedProduct: `${effectiveFormat} prático ("${provisionalName}") com guia rápido de arranque.`,
      suggestedPromise: `${cleanDesire} Aplicando o ${angle.prefix.toLowerCase()} em formato de ${effectiveFormat.toLowerCase()}.`,
      priceRange: priceRangeText,
      minPriceNum: suggestedLow,
      maxPriceNum: suggestedHigh,
      currencySymbol: form.currencySymbol,
      seasonalRelation,
      commercialJustification: `${angle.justification} Adequado ao formato ${effectiveFormat} na faixa ${priceRangeText} em ${market.name}.`,
      hypothesesToValidate: [
        testHypothesisNote,
        `Confirmar aceitação do formato ${effectiveFormat} e sensibilidade ao preço (${priceRangeText}) em ${market.name}.`,
        `Testar se o mecanismo "${angle.prefix}" diferencia suficientemente a promessa no contexto de ${anchor}.`,
      ],
      status: 'pendente',
      isSaved: false,
      countryName: market.name,
      language: form.language,
      isDemoMode: true,
    });
  }

  return results;
}
