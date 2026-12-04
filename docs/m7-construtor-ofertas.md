# M7 — Construtor de ofertas e funis (projeto de oferta)

**Estado:** implementado na branch `m7-construtor-ofertas`, criada a partir da `main` local (`018d896`, com a M6 integrada por fast-forward). A `main` remota não foi alterada.
**SQL:** nenhum. O projeto fica dentro da oferta, em `OfferRecord.workspace`, que a sincronização já guarda em `built_offers.data` (jsonb).
**IA:** nenhuma chamada nova. Nada é gerado: os campos vêm da oferta minerada (página ou hipótese da IA já guardada) ou são escritos pelo utilizador.

## O que muda

### 1. Criar um projeto de oferta
Há três formas:
- **Da Mineração:** na ficha de uma oferta, o botão **Criar projeto de oferta**.
- **De uma ideia:** em Ofertas, o botão **Projeto a partir de uma ideia** pede um nome, o mercado e a ideia. A ideia fica no topo do projeto.
- **De uma oferta que já existe:** em cada card de Ofertas, o botão **Abrir projeto**. Depois de aberto, o botão passa a mostrar a percentagem do briefing.

O que vem de uma oferta minerada:
- Só entra no briefing o que descreve o **mercado**: nicho, mercado, idioma, moeda, avatar, dores, problema, desejo e o primeiro ângulo de diferenciação.
- O **mecanismo, o preço, a garantia e os textos do concorrente não entram**. Ficam apenas como referência na etapa Concorrência, para não copiar a oferta de outro.

Cada campo mostra de onde veio:
- **da página**: lido na página do concorrente (mercado, idioma, moeda);
- **hipótese da IA**: vem do relatório M6 já guardado, ou do construtor com IA, no caso das ofertas que já existiam;
- **escrito por si**: qualquer campo que o utilizador altere passa a ter esta origem.

### 2. Assistente de briefing
- Os 17 pontos do pedido, em 6 passos: Mercado e avatar; Problema e desejo; Mecanismo e posicionamento; Produto e kit; Preço, garantia e funil; Idioma e moeda.
- Há uma barra de progresso. Contam só os 16 campos essenciais; dores, crença, bónus, order bumps, upsells e downsells são opcionais.
- Os passos completos ficam com ✓. O assistente abre no primeiro passo que falta preencher.

### 3. Visão geral com cartões editáveis
São 9 cartões: Avatar, Mercado, Mecanismo, Ângulo, Crença, Prova, Dores, Composição do kit e Funil. Editam os mesmos campos do briefing.

### 4. Calculadora de ticket médio
- Entradas:
  - preço principal e número de compradores simulados;
  - taxa da plataforma (em %) e taxa fixa por transação;
  - order bumps, upsells e downsells, cada um com preço e taxa de adesão.
- Regras:
  - os bumps contam na mesma transação;
  - cada upsell é uma transação nova;
  - os downsells contam sobre quem recusou os upsells.
- Resultados:
  - ticket médio bruto e líquido;
  - receita bruta, taxas;
  - a parte de cada componente.
- O aviso fixo **"Simulação — não são resultados reais"** está sempre visível, e nenhum valor é apresentado como previsão.
- **Preencher a partir do briefing** usa o preço e os bumps, upsells e downsells escritos no briefing.
- O preço de um concorrente nunca entra na calculadora.

### 5. Gravação automática, recuperação e versões
- **Gravação automática** 0,8 s depois de parar de escrever. O estado aparece no topo: "Alterações por guardar…", "A guardar…" ou "Guardado · hora".
- **Sem perda ao fechar, recarregar ou mudar de separador:**
  - cada alteração é copiada logo para um rascunho local (`radar_offer_workspace_draft_v1`, só neste browser e não sincronizado);
  - ao fechar, recarregar, esconder o separador ou sair do ecrã, a gravação é feita de imediato;
  - se a gravação não chegar a acontecer, ao abrir o projeto aparece **"Há alterações … que não chegaram a ser guardadas"**, com **Recuperar** e **Descartar**.
- **Versões** (até 30 por projeto):
  - **Criação**;
  - **Automática**: no máximo uma a cada 10 minutos de edição;
  - **Guardada por si**: botão **Criar nova versão**, com nome opcional;
  - **Reposição**.
- **Voltar a esta versão:** primeiro guarda o estado atual como "Antes de repor", depois cria uma versão de reposição. Nada se apaga.
- **Ver** mostra os campos preenchidos de uma versão.
- **Duplicar:** cria uma oferta nova "(Cópia)" com o mesmo conteúdo e um histórico novo, e abre-a. O botão Duplicar da lista de Ofertas também copia o projeto.

### 6. Navegação por etapas
Visão geral › Copy › Concorrência › Página de vendas › Criativos › Entregáveis › Checkout › Métricas
- **Copy:** headline, subheadline e ganchos, com o resumo do briefing ao lado. Inclui o aviso para não usar provas que não tem.
- **Concorrência:**
  - ligar e desligar ofertas mineradas, com as fictícias identificadas;
  - comparação por campo da M6: promessa, mecanismo, avatar, preço, CTA, garantia e funil;
  - o aviso "não copie marca, textos, mecanismo nem provas".
- **Página de vendas, Criativos e Entregáveis:** abrem os módulos que já existem. A ligação automática ao briefing fica para as fases seguintes.
- **Checkout e Métricas:** "em breve (M11/M12)", sem números.
- A etapa ativa é guardada com o projeto.

## Ficheiros
- `src/lib/offers/workspace.ts` (novo): este ficheiro contém toda a lógica, sem interface:
  - o briefing e as origens;
  - o progresso;
  - a calculadora e a leitura de preços;
  - as versões, a reposição e a duplicação;
  - a criação a partir da Mineração, de uma ideia ou de uma oferta;
  - os campos do card;
  - o rascunho.
- `src/components/offers/OfferWorkspaceView.tsx` (novo): o ecrã do projeto.
- `src/types/radar.ts`: `OfferRecord.workspace` e a origem `'mining'`.
- `src/App.tsx`: tem o estado `workspaceOfferId` e os handlers que criam, abrem, gravam e duplicam o projeto. O Duplicar copia o projeto.
- `src/components/views/OffersView.tsx`: os botões **Abrir projeto** e **Projeto a partir de uma ideia**.
- `src/components/views/MiningView.tsx`, `src/components/mining/OfferDetailDrawer.tsx`: o botão **Criar projeto de oferta**.
- Não foram alterados: o construtor com IA (`OfferBuilderModal`) e os motores atuais.

## Testes
- `npm test`: 101 testes. Os 9 novos estão em `tests/m7Workspace.test.ts` e cobrem:
  - os 17 pontos e o progresso;
  - a regra de que o mecanismo, o preço e a garantia do concorrente não entram;
  - a criação sem relatório e a partir de uma ideia;
  - a calculadora, incluindo os downsells sobre quem recusou e as entradas inválidas;
  - a leitura de preços (`R$ 97,00`, `1.297,90 €`, `$47.50`, `1,297`);
  - as versões automáticas e manuais e o limite de 30;
  - a reposição que guarda o estado antes;
  - a duplicação;
  - o facto de mudar de etapa não contar como edição;
  - o rascunho local.
- Typecheck e build passam.
- No browser, num servidor isolado sem conta (`radar-dev-local`, porta 3002), com uma oferta minerada de teste identificada como "TESTE M7":
  - criar o projeto a partir da ficha: o briefing veio com 8 de 16 campos e as origens visíveis;
  - escrever e gravar automaticamente (~0,8 s);
  - escrever e recarregar logo a seguir: nada se perdeu;
  - simular uma gravação falhada: o aviso de recuperação apareceu e **Recuperar** repôs o texto;
  - **Criar nova versão** com nome, depois **Voltar a esta versão** (Criação): o estado anterior ficou no histórico;
  - na calculadora, 47 + 20 % × 17 = **50,40 R$** de ticket médio bruto e 498,96 R$ de taxas (9,9 %);
  - a Concorrência com a comparação por campo;
  - Checkout e Métricas mostram "em breve";
  - **Duplicar** abriu a cópia com histórico novo;
  - **Projeto a partir de uma ideia**;
  - a 375 px não há transbordo; a consola não mostrou erros.
  - No fim, os dados de teste foram apagados e o armazenamento local foi reposto.
- Corrigido durante a verificação: a ideia escrita não aparecia no projeto. Passou a aparecer no topo.

## Limitações
- O projeto aberto não é lembrado depois de recarregar: volta-se à Visão geral e reabre-se em Ofertas (aí aparece o aviso de recuperação, se for preciso).
- O rascunho de recuperação guarda só o último projeto editado neste browser.
- A versão automática é criada no momento da gravação; se a edição parar antes dos 10 minutos, a versão seguinte só aparece na edição seguinte (ou com **Criar nova versão**).
- Se a oferta for alterada noutro dispositivo enquanto o projeto está aberto, a última gravação ganha.
- Página de vendas, Criativos e Entregáveis só abrem os módulos atuais; ainda não recebem o briefing.

## Como verificar no navegador
1. `npm run dev` (ou `radar-dev`).
2. Mineração → abrir uma oferta → **Criar projeto de oferta**. Confirmar as marcas "da página" / "hipótese da IA" e que o mecanismo e o preço estão vazios.
3. Escrever num campo: o topo muda para "Guardado · hora".
4. Recarregar a página → Ofertas → **Projeto · briefing N%**: o texto está lá.
5. **Criar nova versão** → **Versões** → **Voltar a esta versão**.
6. Na calculadora, preencher o preço e um order bump e confirmar o ticket médio e o aviso de simulação.
7. Etapas: Concorrência (comparação), Página de vendas (abre o módulo), Checkout (em breve).
