import {
  ProductHubRecord,
  ProductVisualAsset,
} from '../types/radar';

function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg.trim())}`;
}

export const CARTAS_CONEXOES_DEMO_IMAGES: Record<
  'cover' | 'hero' | 'mockup' | 'usage' | 'kit' | 'bonus1' | 'bonus2',
  ProductVisualAsset
> = {
  cover: {
    id: 'asset-cartas-cover',
    slot: 'cover',
    label: 'Capa Oficial — Cartas das Conexões (Exemplo demonstrativo)',
    alt: 'Capa ilustrativa do baralho Cartas das Conexões — 52 Momentos para Partilhar',
    source: 'demo_illustration',
    isDemoOnly: true,
    imageUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600">
        <defs>
          <linearGradient id="bg1" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#EBF7EE"/>
            <stop offset="100%" stop-color="#D3EEDB"/>
          </linearGradient>
        </defs>
        <rect width="800" height="600" rx="28" fill="url(#bg1)"/>
        <circle cx="680" cy="110" r="90" fill="#1F7A4C" opacity="0.09"/>
        <circle cx="130" cy="490" r="110" fill="#FF5A4E" opacity="0.08"/>
        <rect x="210" y="95" width="380" height="410" rx="24" fill="#1F7A4C" stroke="#145333" stroke-width="4"/>
        <rect x="234" y="119" width="332" height="362" rx="16" fill="#F8FAF7" stroke="#BCE0C8" stroke-width="2"/>
        <text x="400" y="185" text-anchor="middle" font-family="Georgia, serif" font-size="22" font-weight="700" fill="#1F7A4C">BARALHO IMPRIMÍVEL · EXEMPLO</text>
        <text x="400" y="255" text-anchor="middle" font-family="Georgia, serif" font-size="40" font-weight="700" fill="#15171C">Cartas das</text>
        <text x="400" y="302" text-anchor="middle" font-family="Georgia, serif" font-size="40" font-weight="700" fill="#15171C">Conexões</text>
        <rect x="305" y="328" width="190" height="36" rx="18" fill="#1F7A4C"/>
        <text x="400" y="352" text-anchor="middle" font-family="Arial, sans-serif" font-size="16" font-weight="700" fill="#FFFFFF">52 MOMENTOS</text>
        <text x="400" y="405" text-anchor="middle" font-family="Arial, sans-serif" font-size="18" fill="#3B4740">Conversas profundas sem ecrãs</text>
        <text x="400" y="445" text-anchor="middle" font-family="monospace" font-size="13" fill="#5D6B63">Ilustração demonstrativa do produto</text>
      </svg>
    `),
  },
  hero: {
    id: 'asset-cartas-hero',
    slot: 'hero',
    label: 'Hero — Mesa e Baralho em Contexto (Exemplo demonstrativo)',
    alt: 'Mesa acolhedora com cartas espalhadas do produto Cartas das Conexões',
    source: 'demo_illustration',
    isDemoOnly: true,
    imageUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 720" width="1200" height="720">
        <rect width="1200" height="720" rx="28" fill="#EEF7F0"/>
        <rect x="60" y="60" width="1080" height="600" rx="24" fill="#FFFFFF" stroke="#CBE3D3" stroke-width="2"/>
        <g transform="translate(150, 145) rotate(-8)">
          <rect width="260" height="360" rx="20" fill="#FFFFFF" stroke="#1F7A4C" stroke-width="3"/>
          <rect x="20" y="20" width="220" height="320" rx="12" fill="#F3FAF5"/>
          <text x="130" y="85" text-anchor="middle" font-family="monospace" font-size="15" fill="#1F7A4C">CARTA #14 · FAMÍLIA</text>
          <text x="130" y="160" text-anchor="middle" font-family="Georgia, serif" font-size="22" font-weight="700" fill="#15171C">Qual foi o momento</text>
          <text x="130" y="192" text-anchor="middle" font-family="Georgia, serif" font-size="22" font-weight="700" fill="#15171C">desta semana em que</text>
          <text x="130" y="224" text-anchor="middle" font-family="Georgia, serif" font-size="22" font-weight="700" fill="#15171C">te sentiste mais</text>
          <text x="130" y="256" text-anchor="middle" font-family="Georgia, serif" font-size="22" font-weight="700" fill="#15171C">escutado por mim?</text>
        </g>
        <g transform="translate(470, 115)">
          <rect width="300" height="410" rx="22" fill="#1F7A4C"/>
          <rect x="18" y="18" width="264" height="374" rx="14" fill="#FFFFFF"/>
          <rect x="44" y="48" width="212" height="32" rx="16" fill="#E4F4E9"/>
          <text x="150" y="69" text-anchor="middle" font-family="Arial, sans-serif" font-size="13" font-weight="700" fill="#1F7A4C">52 MOMENTOS PARA PARTILHAR</text>
          <text x="150" y="155" text-anchor="middle" font-family="Georgia, serif" font-size="34" font-weight="700" fill="#15171C">Cartas das</text>
          <text x="150" y="196" text-anchor="middle" font-family="Georgia, serif" font-size="34" font-weight="700" fill="#15171C">Conexões</text>
          <line x1="65" y1="230" x2="235" y2="230" stroke="#CBE3D3" stroke-width="2"/>
          <text x="150" y="272" text-anchor="middle" font-family="Arial, sans-serif" font-size="16" fill="#3B4740">4 níveis de profundidade</text>
          <text x="150" y="302" text-anchor="middle" font-family="Arial, sans-serif" font-size="16" fill="#3B4740">Pronto para imprimir em A4</text>
          <text x="150" y="332" text-anchor="middle" font-family="Arial, sans-serif" font-size="16" fill="#3B4740">+ Versão rápida telemóvel</text>
        </g>
        <g transform="translate(825, 165) rotate(8)">
          <rect width="250" height="350" rx="20" fill="#FFFFFF" stroke="#1F7A4C" stroke-width="3"/>
          <rect x="20" y="20" width="210" height="310" rx="12" fill="#FFF7F5"/>
          <text x="125" y="85" text-anchor="middle" font-family="monospace" font-size="15" fill="#C24136">CARTA #38 · MEMÓRIAS</text>
          <text x="125" y="155" text-anchor="middle" font-family="Georgia, serif" font-size="21" font-weight="700" fill="#15171C">Se pudéssemos repetir</text>
          <text x="125" y="187" text-anchor="middle" font-family="Georgia, serif" font-size="21" font-weight="700" fill="#15171C">um domingo simples,</text>
          <text x="125" y="219" text-anchor="middle" font-family="Georgia, serif" font-size="21" font-weight="700" fill="#15171C">o que nunca podia</text>
          <text x="125" y="251" text-anchor="middle" font-family="Georgia, serif" font-size="21" font-weight="700" fill="#15171C">faltar à mesa?</text>
        </g>
        <text x="600" y="618" text-anchor="middle" font-family="monospace" font-size="15" fill="#4E5E54">Ilustração demonstrativa · Substitua por foto real do seu kit a qualquer momento</text>
      </svg>
    `),
  },
  mockup: {
    id: 'asset-cartas-mockup',
    slot: 'mockup',
    label: 'Mockup Principal — Caixa & Fichas (Exemplo demonstrativo)',
    alt: 'Mockup demonstrativo das fichas e separadores do baralho Cartas das Conexões',
    source: 'demo_illustration',
    isDemoOnly: true,
    imageUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 640" width="960" height="640">
        <rect width="960" height="640" rx="24" fill="#F4F9F5"/>
        <rect x="80" y="75" width="360" height="490" rx="20" fill="#1F7A4C"/>
        <rect x="100" y="95" width="320" height="450" rx="14" fill="#FFFFFF"/>
        <text x="260" y="160" text-anchor="middle" font-family="Arial, sans-serif" font-size="14" font-weight="700" fill="#1F7A4C">GUIA RÁPIDO DO ANFITRIÃO</text>
        <text x="260" y="210" text-anchor="middle" font-family="Georgia, serif" font-size="28" font-weight="700" fill="#15171C">Regra dos 15 Min</text>
        <rect x="135" y="250" width="250" height="64" rx="12" fill="#EEF7F0"/>
        <text x="260" y="288" text-anchor="middle" font-family="Arial, sans-serif" font-size="16" fill="#15171C">1. Escolha a cor da noite</text>
        <rect x="135" y="330" width="250" height="64" rx="12" fill="#EEF7F0"/>
        <text x="260" y="368" text-anchor="middle" font-family="Arial, sans-serif" font-size="16" fill="#15171C">2. Puxe 1 carta sem julgar</text>
        <rect x="135" y="410" width="250" height="64" rx="12" fill="#EEF7F0"/>
        <text x="260" y="448" text-anchor="middle" font-family="Arial, sans-serif" font-size="16" fill="#15171C">3. Passe a vez com calma</text>
        <rect x="490" y="95" width="390" height="215" rx="18" fill="#FFFFFF" stroke="#CBE3D3" stroke-width="2"/>
        <text x="530" y="145" font-family="Arial, sans-serif" font-size="16" font-weight="700" fill="#1F7A4C">4 BARALHOS TEMÁTICOS (52 CARTAS)</text>
        <text x="530" y="185" font-family="Arial, sans-serif" font-size="16" fill="#2A332E">• Quebra-gelo leve (13 cartas)</text>
        <text x="530" y="218" font-family="Arial, sans-serif" font-size="16" fill="#2A332E">• Memórias &amp; infância (13 cartas)</text>
        <text x="530" y="251" font-family="Arial, sans-serif" font-size="16" fill="#2A332E">• Sonhos &amp; futuro próximo (13 cartas)</text>
        <text x="530" y="284" font-family="Arial, sans-serif" font-size="16" fill="#2A332E">• Gratidão &amp; escuta profunda (13 cartas)</text>
        <rect x="490" y="340" width="390" height="205" rx="18" fill="#15171C"/>
        <text x="530" y="395" font-family="Arial, sans-serif" font-size="14" font-weight="700" fill="#B8FF65">FORMATOS INCLUÍDOS</text>
        <text x="530" y="438" font-family="Arial, sans-serif" font-size="18" fill="#F5F5F2">PDF A4 Pronto a Recortar</text>
        <text x="530" y="472" font-family="Arial, sans-serif" font-size="18" fill="#F5F5F2">+ Cartões Digitais para Telemóvel</text>
        <text x="530" y="506" font-family="monospace" font-size="13" fill="#AAABB1">Exemplo visual demonstrativo</text>
      </svg>
    `),
  },
  usage: {
    id: 'asset-cartas-usage',
    slot: 'usage',
    label: 'Demonstração de Utilização — Em Família / Casal (Exemplo demonstrativo)',
    alt: 'Ilustração demonstrativa de utilização do baralho após o jantar',
    source: 'demo_illustration',
    isDemoOnly: true,
    imageUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 600" width="960" height="600">
        <rect width="960" height="600" rx="24" fill="#F8FAF7"/>
        <rect x="50" y="50" width="860" height="500" rx="20" fill="#E8F4EC" stroke="#C5E0CE" stroke-width="2"/>
        <rect x="90" y="95" width="370" height="410" rx="18" fill="#FFFFFF"/>
        <text x="125" y="150" font-family="Arial, sans-serif" font-size="14" font-weight="700" fill="#1F7A4C">COMO USAR EM 3 PASSOS</text>
        <text x="125" y="205" font-family="Georgia, serif" font-size="24" font-weight="700" fill="#15171C">Sem preparação longa</text>
        <text x="125" y="255" font-family="Arial, sans-serif" font-size="17" fill="#324038">1. Deixe os telemóveis de lado</text>
        <text x="125" y="285" font-family="Arial, sans-serif" font-size="16" fill="#5D6B63">   durante 15 a 20 minutos à mesa.</text>
        <text x="125" y="335" font-family="Arial, sans-serif" font-size="17" fill="#324038">2. Baralhe o nível desejado</text>
        <text x="125" y="365" font-family="Arial, sans-serif" font-size="16" fill="#5D6B63">   e leia uma carta em voz alta.</text>
        <text x="125" y="415" font-family="Arial, sans-serif" font-size="17" fill="#324038">3. Todos respondem por turnos</text>
        <text x="125" y="445" font-family="Arial, sans-serif" font-size="16" fill="#5D6B63">   com regras de escuta sem interrupções.</text>
        <rect x="500" y="95" width="370" height="410" rx="18" fill="#1F7A4C"/>
        <text x="685" y="160" text-anchor="middle" font-family="monospace" font-size="14" fill="#B8FF65">EXEMPLO DE CARTA REAL</text>
        <rect x="540" y="190" width="290" height="245" rx="16" fill="#FFFFFF"/>
        <text x="685" y="250" text-anchor="middle" font-family="Georgia, serif" font-size="21" font-weight="700" fill="#15171C">“Que pequena tradição</text>
        <text x="685" y="282" text-anchor="middle" font-family="Georgia, serif" font-size="21" font-weight="700" fill="#15171C">gostavas que criássemos</text>
        <text x="685" y="314" text-anchor="middle" font-family="Georgia, serif" font-size="21" font-weight="700" fill="#15171C">nesta casa já a partir</text>
        <text x="685" y="346" text-anchor="middle" font-family="Georgia, serif" font-size="21" font-weight="700" fill="#15171C">deste mês?”</text>
        <text x="685" y="405" text-anchor="middle" font-family="Arial, sans-serif" font-size="13" fill="#1F7A4C">Nível 3 · Futuro &amp; Laços</text>
      </svg>
    `),
  },
  kit: {
    id: 'asset-cartas-kit',
    slot: 'kit',
    label: 'Composição Completa do Kit (Exemplo demonstrativo)',
    alt: 'Composição dos materiais do kit Cartas das Conexões',
    source: 'demo_illustration',
    isDemoOnly: true,
    imageUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 540" width="960" height="540">
        <rect width="960" height="540" rx="24" fill="#FFFFFF"/>
        <rect x="30" y="30" width="900" height="480" rx="20" fill="#F4F9F5" stroke="#CBE3D3" stroke-width="2"/>
        <text x="480" y="95" text-anchor="middle" font-family="Georgia, serif" font-size="30" font-weight="700" fill="#15171C">Composição do Kit Digital &amp; Imprimível</text>
        <rect x="70" y="140" width="250" height="290" rx="16" fill="#FFFFFF" stroke="#B7DBC3" stroke-width="2"/>
        <text x="195" y="205" text-anchor="middle" font-family="Arial, sans-serif" font-size="40" font-weight="700" fill="#1F7A4C">52</text>
        <text x="195" y="245" text-anchor="middle" font-family="Arial, sans-serif" font-size="18" font-weight="700" fill="#15171C">Cartas A4</text>
        <text x="195" y="280" text-anchor="middle" font-family="Arial, sans-serif" font-size="14" fill="#526058">Frente e verso prontas</text>
        <text x="195" y="302" text-anchor="middle" font-family="Arial, sans-serif" font-size="14" fill="#526058">com marcas de corte</text>
        <rect x="355" y="140" width="250" height="290" rx="16" fill="#FFFFFF" stroke="#B7DBC3" stroke-width="2"/>
        <text x="480" y="205" text-anchor="middle" font-family="Arial, sans-serif" font-size="40" font-weight="700" fill="#1F7A4C">4</text>
        <text x="480" y="245" text-anchor="middle" font-family="Arial, sans-serif" font-size="18" font-weight="700" fill="#15171C">Níveis Visuais</text>
        <text x="480" y="280" text-anchor="middle" font-family="Arial, sans-serif" font-size="14" fill="#526058">Do quebra-gelo leve</text>
        <text x="480" y="302" text-anchor="middle" font-family="Arial, sans-serif" font-size="14" fill="#526058">à conversa profunda</text>
        <rect x="640" y="140" width="250" height="290" rx="16" fill="#FFFFFF" stroke="#B7DBC3" stroke-width="2"/>
        <text x="765" y="205" text-anchor="middle" font-family="Arial, sans-serif" font-size="40" font-weight="700" fill="#1F7A4C">1</text>
        <text x="765" y="245" text-anchor="middle" font-family="Arial, sans-serif" font-size="18" font-weight="700" fill="#15171C">Versão Telemóvel</text>
        <text x="765" y="280" text-anchor="middle" font-family="Arial, sans-serif" font-size="14" fill="#526058">Cartões verticais para</text>
        <text x="765" y="302" text-anchor="middle" font-family="Arial, sans-serif" font-size="14" fill="#526058">usar mesmo sem impressora</text>
        <text x="480" y="475" text-anchor="middle" font-family="monospace" font-size="13" fill="#5D6B63">Exemplo visual demonstrativo · Cartas das Conexões</text>
      </svg>
    `),
  },
  bonus1: {
    id: 'asset-cartas-bonus-1',
    slot: 'bonus',
    label: 'Bónus 01 — Edição Jantar sem Telemóveis (Exemplo demonstrativo)',
    alt: 'Capa do bónus Edição Jantar sem Telemóveis',
    source: 'demo_illustration',
    isDemoOnly: true,
    imageUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 420" width="600" height="420">
        <rect width="600" height="420" rx="20" fill="#E6F4EA"/>
        <rect x="60" y="50" width="480" height="320" rx="18" fill="#FFFFFF" stroke="#1F7A4C" stroke-width="3"/>
        <rect x="175" y="84" width="250" height="32" rx="16" fill="#1F7A4C"/>
        <text x="300" y="105" text-anchor="middle" font-family="Arial, sans-serif" font-size="13" font-weight="700" fill="#FFFFFF">BÓNUS INCLUÍDO · GRÁTIS</text>
        <text x="300" y="175" text-anchor="middle" font-family="Georgia, serif" font-size="28" font-weight="700" fill="#15171C">12 Cartas Rápidas</text>
        <text x="300" y="212" text-anchor="middle" font-family="Georgia, serif" font-size="28" font-weight="700" fill="#1F7A4C">Jantar Sem Telemóveis</text>
        <text x="300" y="268" text-anchor="middle" font-family="Arial, sans-serif" font-size="16" fill="#4A5A50">Edição para usar à mesa em 10 minutos</text>
        <text x="300" y="325" text-anchor="middle" font-family="monospace" font-size="12" fill="#6F7D74">Ilustração demonstrativa do bónus</text>
      </svg>
    `),
  },
  bonus2: {
    id: 'asset-cartas-bonus-2',
    slot: 'bonus',
    label: 'Bónus 02 — Guia de Anfitrião & Caixinha (Exemplo demonstrativo)',
    alt: 'Capa do bónus Molde de Caixinha Imprimível e Guia de Anfitrião',
    source: 'demo_illustration',
    isDemoOnly: true,
    imageUrl: svgToDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 420" width="600" height="420">
        <rect width="600" height="420" rx="20" fill="#FFF3F1"/>
        <rect x="60" y="50" width="480" height="320" rx="18" fill="#FFFFFF" stroke="#FF5A4E" stroke-width="3"/>
        <rect x="175" y="84" width="250" height="32" rx="16" fill="#FF5A4E"/>
        <text x="300" y="105" text-anchor="middle" font-family="Arial, sans-serif" font-size="13" font-weight="700" fill="#FFFFFF">BÓNUS INCLUÍDO · GRÁTIS</text>
        <text x="300" y="175" text-anchor="middle" font-family="Georgia, serif" font-size="28" font-weight="700" fill="#15171C">Molde da Caixinha</text>
        <text x="300" y="212" text-anchor="middle" font-family="Georgia, serif" font-size="28" font-weight="700" fill="#15171C">+ Guia de Anfitrião</text>
        <text x="300" y="268" text-anchor="middle" font-family="Arial, sans-serif" font-size="16" fill="#4A5A50">Dobre e guarde as cartas para oferecer</text>
        <text x="300" y="325" text-anchor="middle" font-family="monospace" font-size="12" fill="#6F7D74">Ilustração demonstrativa do bónus</text>
      </svg>
    `),
  },
};

export const INITIAL_PRODUCT_HUB: ProductHubRecord[] = [
  {
    id: 'prod-cartas-conexoes',
    name: 'Cartas das Conexões — 52 Momentos para Partilhar',
    niche: 'Relacionamentos & Família',
    subniche: 'Dinâmicas sem ecrã e conversas significativas',
    targetAudience:
      'Casais, famílias e grupos de amigos que querem transformar serões comuns em conversas memoráveis sem depender do telemóvel.',
    countryCode: 'PT',
    countryName: 'Portugal',
    countryFlag: '🇵🇹',
    language: 'Português',
    currencyCode: 'EUR',
    currencySymbol: '€',
    mainProblem:
      'Mesmo quando estão na mesma sala, casais e famílias acabam presos ao ecrã ou presos às mesmas conversas automáticas sobre trabalho e contas.',
    audienceDesire:
      'Criar momentos simples, leves e profundos à mesa, recuperar a escuta genuína e guardar memórias reais em menos de 20 minutos.',
    uniqueMechanism:
      'Baralho Progressivo de 4 Níveis (Quebra-gelo → Memórias → Sonhos → Escuta Profunda) em formato tátil sem ecrã',
    approvedPromise:
      'Transforme qualquer serão ou jantar em conversas reais e memoráveis com 52 cartas prontas a imprimir ou usar offline em 15 minutos.',
    fullDescription:
      'Um baralho completo com 52 cartas desenhadas para abrir diálogo verdadeiro entre casais, famílias e amigos sem constrangimentos. Estruturado em 4 níveis progressivos com regras simples de escuta, molde de caixinha para presente e versão rápida para telemóvel.',
    benefits: [
      'Acaba com o silêncio desconfortável ou conversas superficiais depois do jantar',
      'Funciona em 15 minutos, sem preparação nem regras complicadas',
      '4 níveis por cor para adaptar o momento a casais, filhos ou amigos',
      'Formato imprimível em casa (A4) + versão digital para levar em viagem',
    ],
    normalPrice: 29,
    promoPrice: 19,
    offerConditions: 'Acesso digital imediato (PDF A4 para imprimir + versão telemóvel). Produto demonstrativo de exemplo.',
    guarantee: 'Garantia incondicional de 14 dias',
    guaranteeConditions:
      'Se imprimir ou testar as cartas e sentir que não gerou boas conversas em casa, pode solicitar reembolso integral dentro de 14 dias.',
    coverImage: CARTAS_CONEXOES_DEMO_IMAGES.cover,
    visualAssets: [
      CARTAS_CONEXOES_DEMO_IMAGES.cover,
      CARTAS_CONEXOES_DEMO_IMAGES.hero,
      CARTAS_CONEXOES_DEMO_IMAGES.mockup,
      CARTAS_CONEXOES_DEMO_IMAGES.usage,
      CARTAS_CONEXOES_DEMO_IMAGES.kit,
    ],
    mainDeliverables: [
      'Baralho Completo com 52 Cartas (PDF A4 frente e verso com marcas de corte)',
      '4 Separadores de Nível por Cor (Quebra-gelo, Memórias, Sonhos, Escuta)',
      'Versão Mobile Swipe (52 cartões verticais para ler sem imprimir)',
      'Manual de 1 Página com a Regra dos 15 Minutos sem Interrupções',
    ],
    bonuses: [
      {
        id: 'bonus-cartas-1',
        name: 'Mini-Baralho “Jantar Sem Telemóveis” (12 Cartas Express)',
        description:
          'Seleção especial com perguntas leves de 10 minutos para abrir conversas logo durante a refeição.',
        benefits: [
          'Ideal para dias corridos da semana',
          'Funciona inclusive com crianças a partir dos 7 anos',
        ],
        coverUrl: CARTAS_CONEXOES_DEMO_IMAGES.bonus1.imageUrl,
        relatedToMain: 'Incluído gratuitamente com o baralho principal',
      },
      {
        id: 'bonus-cartas-2',
        name: 'Molde da Caixinha Imprimível + Guia do Anfitrião',
        description:
          'Template pronto para recortar e dobrar uma caixa resistente ou embrulhar o baralho como presente.',
        benefits: [
          'Transforma o PDF num presente físico memorável',
          'Inclui sugestões de ambiente e música sem distrações',
        ],
        coverUrl: CARTAS_CONEXOES_DEMO_IMAGES.bonus2.imageUrl,
        relatedToMain: 'Incluído gratuitamente para imprimir e oferecer',
      },
    ],
    orderBumps: [
      {
        id: 'bump-cartas-1',
        name: 'Edição Especial “Natal & Fim de Ano em Família” (+24 Cartas)',
        description:
          'Baralho complementar opcional vendido no checkout com 24 perguntas sobre balanço do ano, gratidão e tradições de família.',
        benefits: [
          'Pronto para usar na consoada e passagem de ano',
          'Complementa os 4 níveis do baralho principal sem repetir temas',
        ],
        priceNumeric: 9,
        relatedToMain: 'Complemento opcional pago adicionado no checkout (+ € 9)',
      },
    ],
    authorizedTestimonials: [],
    faqs: [
      {
        id: 'faq-cartas-1',
        question: 'Como recebo o material após a compra?',
        answer:
          'O envio é 100% digital e imediato (produto exemplo para demonstração). Recebe o PDF A4 pronto a imprimir e a pasta com os cartões verticais para telemóvel.',
      },
      {
        id: 'faq-cartas-2',
        question: 'Preciso de impressora profissional para usar?',
        answer:
          'Não. Qualquer impressora doméstica A4 serve, e também incluímos os cartões individuais adaptados para ecrã de telemóvel.',
      },
      {
        id: 'faq-cartas-3',
        question: 'Serve apenas para casais ou também para famílias e amigos?',
        answer:
          'Os 4 níveis estão sinalizados por cor: pode usar os cartões leves em família ou com amigos e reservar as cartas de escuta profunda para momentos a dois.',
      },
      {
        id: 'faq-cartas-4',
        question: 'Posso pedir reembolso se não gostar?',
        answer:
          'Sim. A garantia demonstrativa prevista é de 14 dias corridos com devolução simples.',
      },
    ],
    checkoutUrl: 'https://checkout.exemplo.pt/cartas-das-conexoes',
    visualIdentity: {
      primaryAccent: '#1F7A4C',
      highlightSurface: '#E7F5EC',
      canvasSurface: '#F8FAF7',
      textColor: '#15171C',
      headingFont: 'Archivo',
      bodyFont: 'Commissioner',
    },
    productionStatus: 'Aprovado',
    stageStatuses: {
      idea: 'Aprovado',
      conception: 'Aprovado',
      offer: 'Aprovado',
      deliverables: 'Pronto',
      'sales-page': 'Em produção',
      creatives: 'Pendente',
      checkout: 'Pronto',
    },
    isDemoExample: true,
    updatedAt: '2026-12-03T06:40:00.000Z',
    versionNumber: 1,
  },
  {
    id: 'proj-1',
    name: 'Método Fluxo Zero',
    niche: 'Finanças pessoais',
    subniche: 'Organização de orçamento sem apps complexos',
    targetAudience: 'Assalariados e casais (B2C) em Portugal que evitam planilhas complexas',
    countryCode: 'PT',
    countryName: 'Portugal',
    countryFlag: '🇵🇹',
    language: 'Português',
    currencyCode: 'EUR',
    currencySymbol: '€',
    mainProblem:
      'O salário acaba antes do fim do mês por pequenas fugas invisíveis e apps bancários cheios de categorias que ninguém preenche.',
    audienceDesire:
      'Saber exatamente quanto pode gastar sem culpa e construir reserva automática em 12 minutos por semana.',
    uniqueMechanism: 'Regra dos 3 Potes Blindados com triagem semanal automática',
    approvedPromise:
      'Elimine a ansiedade do fim do mês e poupe os primeiros € 500 em 45 dias com apenas 12 minutos por semana.',
    fullDescription:
      'Sistema visual de controlo financeiro em Google Sheets e Excel sem precisar de ligar contas bancárias nem categorizar dezenas de recibos.',
    benefits: [
      'Identifica fugas invisíveis e subscrições esquecidas em 12 minutos',
      'Funciona com apenas 3 potes visuais em vez de 40 categorias',
      'Inclui versão pronta para Google Sheets e Excel',
      'Guia de corte rápido sem cortar pequenos prazeres',
    ],
    normalPrice: 39,
    promoPrice: 27,
    offerConditions: 'Pagamento único com acesso imediato aos ficheiros e atualizações.',
    guarantee: 'Garantia incondicional de 14 dias',
    guaranteeConditions: 'Teste durante 2 semanas completas sem risco.',
    visualAssets: [],
    mainDeliverables: [
      'Planilha Fluxo Zero v1.2 (Excel + Google Sheets)',
      'Guia de Corte de Gastos Invisíveis em 15 minutos',
      'Checklist Semanal de 3 Potes',
    ],
    bonuses: [
      {
        id: 'bonus-fluxo-1',
        name: 'Scripts de Negociação de Contas & Tarifários',
        description: 'Modelos prontos para reduzir faturas de telecomunicações e energia.',
        benefits: ['Copie e envie em 5 minutos'],
        relatedToMain: 'Incluído gratuitamente com o Método Fluxo Zero',
      },
    ],
    orderBumps: [
      {
        id: 'bump-fluxo-1',
        name: 'Pack Templates de Negociação Bancária',
        description: 'Complemento pago opcional para renegociar taxas e cartões.',
        benefits: ['Checklist passo-a-passo de atendimento'],
        priceNumeric: 9,
        relatedToMain: 'Adicional opcional no checkout (+ € 9)',
      },
    ],
    authorizedTestimonials: [],
    faqs: [
      {
        id: 'faq-fluxo-1',
        question: 'Preciso de ligar a minha conta bancária?',
        answer: 'Não. O sistema funciona 100% offline na sua cópia privada do Google Sheets ou Excel.',
      },
    ],
    checkoutUrl: 'https://checkout.exemplo.pt/fluxo-zero',
    visualIdentity: {
      primaryAccent: '#1F7A4C',
      highlightSurface: '#E7F5EC',
      canvasSurface: '#F8FAF7',
      textColor: '#15171C',
      headingFont: 'Archivo',
      bodyFont: 'Commissioner',
    },
    productionStatus: 'Em produção',
    stageStatuses: {
      idea: 'Aprovado',
      conception: 'Aprovado',
      offer: 'Aprovado',
      deliverables: 'Pronto',
      'sales-page': 'Em produção',
      creatives: 'Em produção',
      checkout: 'Pronto',
    },
    linkedOfferId: 'built-offer-1',
    isDemoExample: true,
    updatedAt: '2026-12-02T16:40:00.000Z',
    versionNumber: 1,
  },
  {
    id: 'proj-2',
    name: 'Kit Operacional Notion IA',
    niche: 'IA & Automação',
    subniche: 'Produtividade comercial B2B',
    targetAudience: 'Consultores, freelancers e equipas pequenas (2–5 pessoas)',
    countryCode: 'PT',
    countryName: 'Portugal',
    countryFlag: '🇵🇹',
    language: 'Português',
    currencyCode: 'EUR',
    currencySymbol: '€',
    mainProblem:
      'Equipas perdem horas semanais a procurar prompts soltos e a reescrever propostas comerciais do zero.',
    audienceDesire:
      'Ter um espaço operacional único com memória da empresa para produzir propostas e atas em 90 segundos.',
    uniqueMechanism: 'Central Command Prompts + Base de Conhecimento em 1 painel',
    approvedPromise:
      'Centralize tarefas, reuniões e 85 prompts comerciais num único workspace operacional em 10 minutos.',
    fullDescription:
      'Template Notion estruturado com biblioteca de prompts comerciais organizados por situação real, atas de reunião e acompanhamento de clientes.',
    benefits: [
      'Duplica para o seu Notion em menos de 3 minutos',
      '85 prompts orientados a propostas, follow-up e objeções',
      'Elimina dezenas de ficheiros soltos e notas dispersas',
      'Acompanha vídeo curto de configuração passo a passo',
    ],
    normalPrice: 44,
    promoPrice: 29,
    offerConditions: 'Duplicação imediata no Notion + ficheiro CSV de prompts.',
    guarantee: 'Garantia incondicional de 14 dias',
    guaranteeConditions: 'Reembolso simples se o sistema não encaixar no seu fluxo.',
    visualAssets: [],
    mainDeliverables: [
      'Workspace Notion pronto a duplicar',
      'Biblioteca de 85 Prompts Comerciais',
      'Guia de Configuração em 6 minutos',
    ],
    bonuses: [],
    orderBumps: [
      {
        id: 'bump-notion-1',
        name: 'Pack 40 Scripts de WhatsApp B2B',
        description: 'Sequências comerciais rápidas para qualificação e recuperação de propostas.',
        benefits: ['Copie e cole diretamente no CRM'],
        priceNumeric: 12,
        relatedToMain: 'Adicional opcional pago no checkout (+ € 12)',
      },
    ],
    authorizedTestimonials: [],
    faqs: [],
    checkoutUrl: 'https://checkout.exemplo.pt/notion-ia',
    visualIdentity: {
      primaryAccent: '#15171C',
      highlightSurface: '#EFECE6',
      canvasSurface: '#FAF9F6',
      textColor: '#15171C',
      headingFont: 'Fraunces',
      bodyFont: 'Plus Jakarta Sans',
    },
    productionStatus: 'Em produção',
    stageStatuses: {
      idea: 'Aprovado',
      conception: 'Aprovado',
      offer: 'Aprovado',
      deliverables: 'Precisa de revisão',
      'sales-page': 'Em produção',
      creatives: 'Pendente',
      checkout: 'Pronto',
    },
    linkedOfferId: 'built-offer-2',
    isDemoExample: true,
    updatedAt: '2026-12-01T14:20:00.000Z',
    versionNumber: 1,
  },
];
