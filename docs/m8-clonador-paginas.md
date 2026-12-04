# M8 — Clonador de páginas (estrutura → página própria)

**Estado:** aprovado e integrado na `main` **local** (fast-forward). Implementado na branch `m8-clonador-paginas`, criada a partir da `main` local (`90a622f`, com a M7 integrada). A `main` remota não foi alterada.
**SQL:** nenhum. Tudo fica em `SalesPageRecord`, que a sincronização já guarda em `sales_pages.data` (jsonb).
**IA:** nenhuma chamada nova e nenhum custo. A leitura da estrutura é feita por regras. A captura de ecrã serve só de referência visual.

## Regra principal
Da página de origem guarda-se **só a arquitetura**:
- os tipos e a ordem das secções;
- a hierarquia dos títulos;
- quantos CTAs, imagens e vídeos há;
- se está preparada para mobile;
- as cores e fontes aproximadas.

**Não se guarda** texto, imagens nem código da origem. O texto da página nova vem do briefing do projeto de oferta (M7). O que falta fica marcado **"Por escrever"**.

## O que muda

### 1. Ler a estrutura de um URL
- O endpoint novo é `POST /api/pages/structure`. Corre só no servidor e só com sessão iniciada (401 sem sessão).
- Usa a mesma proteção SSRF da Mineração (`safeFetch`): bloqueia endereços internos e privados (400).
- URL até 2048 caracteres.
- Limite de 30 leituras por conta a cada 10 minutos (429).
- Devolve só o mapa de estrutura, sem texto da origem.
- **Alternativa sem sessão:** o separador **Colar HTML**. Se a leitura do URL falhar por falta de sessão, o painel muda sozinho para este separador. O HTML colado é analisado no browser com as mesmas regras.
- A análise (`parsePageStructure`):
  - remove scripts, estilos e elementos escondidos;
  - divide a página pelos H1/H2, ou H1–H3 quando há menos de dois H2;
  - classifica cada secção por palavras-chave: hero, problema, benefícios, mecanismo, como funciona, demonstração, kit, bónus, depoimentos, oferta, garantia, FAQ, sobre, CTA e conteúdo.
- **Avisos** quando a origem usa:
  - contagens regressivas;
  - depoimentos;
  - escassez;
  - números grandes de alunos, clientes ou vendas.

  Estes elementos **não passam** para a página nova.

### 2. Captura de ecrã
- É opcional e fica guardada só como referência visual, reduzida a 900 px (JPEG).
- Não é lida por IA nesta fase.

### 3. Mapa de blocos editável
Para cada bloco pode:
- incluir ou excluir;
- mudar a ordem (subir/descer);
- trocar o tipo;
- acrescentar blocos.

O mapa garante sempre um hero, um bloco de oferta com preço e um CTA final.

### 4. Gerar a página própria
- Escolhe-se o projeto de oferta (M7), o título e o estilo:
  - Template 01 visual;
  - Template 02 premium;
  - **Cores da origem**: usa só a paleta, nunca as fontes nem o código.
- **Criar página própria** gera uma página com:
  - modo `from-structure`;
  - ligação ao projeto (`linkedOfferId`);
  - uma versão inicial, "Criada pelo clonador".
- Os textos vêm do briefing. O preço vem do briefing.
- O bloco de depoimentos fica **escondido** até haver depoimentos reais.
- Nunca se criam contagens regressivas nem selos.

### 5. Editor
- Blocos novos: **Mecanismo** e **Como funciona**.
- Pré-visualização em **Tablet** (768 px), além de Desktop e Mobile.
- **Link do botão** por bloco: cada CTA pode ter o seu link.
- **Espaçamento entre blocos**: compacto, normal ou arejado. Mantêm-se as cores e as fontes que já existiam.
- **Duplicar página**: cria "(Cópia)" como rascunho, com histórico novo.
- A marca **"Por escrever"** aparece nos blocos por preencher e desaparece quando o bloco é editado.
- Repor uma versão guarda primeiro o estado atual ("Antes de restaurar …").

### 6. Verificação antes de exportar
O botão **Verificação (N)** lista:
- **Erros:** falta título ou descrição SEO; não há exatamente um H1; imagem sem texto alternativo; botão sem link; depoimentos visíveis sem depoimentos reais.
- **Avisos:** link sem https; blocos "por escrever"; contraste do texto abaixo de 4,5:1; contraste dos botões abaixo de 3:1.

Com erros, **Exportar HTML/CSS** abre a verificação em vez de exportar. **Exportar mesmo assim** força a exportação. Nas páginas do clonador, a exportação segue a ordem dos blocos visíveis.

### 7. Ligações
- **Projeto de oferta → etapa Página de vendas** tem três botões:
  - **Criar com o clonador**: abre o clonador com o projeto já escolhido;
  - **Abrir no editor**: abre as páginas ligadas;
  - **Todas as páginas**.
- **Mineração → ficha da oferta:** o botão **Abrir no clonador (estrutura)** fica ativo e abre o clonador com o URL da oferta.

## Ficheiros
**Novos**
- `src/lib/pages/structure.ts`: tipos e `parsePageStructure`.
- `server/pages/structureHandler.ts`: sessão, método, URL, limite e SSRF.
- `api/pages/structure.ts`: função Vercel.
- `src/lib/pages/structureClient.ts`: chamada do browser.
- `src/lib/pages/blueprint.ts`: o mapa → blocos, a página própria, a duplicação, o contraste, a verificação e a exportação ordenada.
- `src/components/sales-pages/PageClonerPanel.tsx`: o painel do clonador.
- `tests/fixtures/pages/vendas-completa.html`: uma página fictícia de teste.

**Alterados**
- `src/types/radar.ts`:
  - blocos `mechanism` e `how-it-works`;
  - `ctaUrl`, `needsWriting`, `spacing`;
  - `sourceMode: 'from-structure'`;
  - `structure` e `linkedOfferId`.
- `server/mining/nodeAdapter.ts` e `vite.config.ts`: o endpoint em produção e em desenvolvimento.
- `src/components/sales-pages/SalesPagePreviewRenderer.tsx`: tablet, link por bloco, espaçamento, os blocos novos e a marca "Por escrever".
- `src/components/views/SalesPagesView.tsx`: o clonador, tablet, verificação, duplicar, link do botão e espaçamento.
- `src/components/offers/OfferWorkspaceView.tsx`: a etapa Página de vendas.
- `src/components/mining/OfferDetailDrawer.tsx`, `src/components/views/MiningView.tsx`: **Abrir no clonador**.
- `src/App.tsx`: abrir o clonador, criar a página a partir da estrutura e duplicar.

Os motores atuais não foram substituídos.

## Testes
- `npm test`: 112 testes. Há 11 novos.
- `tests/m8Structure.test.ts` (6) cobre:
  - a ordem e a classificação das secções;
  - que nenhum texto da origem é guardado, nem texto escondido ou de scripts (incluindo uma instrução injetada);
  - mobile, paleta sem preto/branco, fontes, sinais de confiança e avisos;
  - páginas mínimas ou vazias;
  - o endpoint: 401, 405, 400, 429, o URL bloqueado e a resposta só com o mapa.
- `tests/m8Blueprint.test.ts` (5) cobre:
  - mapa → blocos;
  - que o texto vem só do briefing e que os depoimentos ficam escondidos;
  - sem projeto, tudo fica "por escrever";
  - a verificação: SEO, H1, alt, link, depoimentos e contraste;
  - a exportação ordenada, com link por bloco e escape de HTML;
  - a duplicação.
- Typecheck e build passam.
- **No browser:** num servidor isolado sem conta (`radar-dev-local`, porta 3002), com dados de teste identificados como "TESTE M8".
  - Projeto → Página de vendas → **Criar com o clonador**: o clonador abriu com o projeto escolhido.
  - Ler um URL sem sessão mostrou o aviso e mudou para **Colar HTML**.
  - O HTML de teste deu 11 blocos pela ordem certa, com os avisos.
  - Sem o bloco Bónus, a página criada tinha:
    - o hero do briefing;
    - preço 47 R$;
    - depoimentos escondidos;
    - "Por escrever" em Como funciona e FAQ.
  - A verificação mostrou 7 pontos. Com o link no CTA final, passou a 6.
  - **Tablet** mostra a pré-visualização a 768 px, com Mecanismo e Como funciona.
  - **Exportar** com erros não descarregou e abriu a verificação. **Exportar mesmo assim** descarregou um HTML com um só H1, pela ordem certa e com o link do botão.
  - **Duplicar página** criou "TESTE M8 Rotina (Cópia)" como rascunho, com uma versão.
  - A 375 px não houve transbordo, nem no editor nem no clonador. A consola não mostrou erros.
  - No fim, o armazenamento local foi reposto e não ficou nada "TESTE M8".

## Limitações
- A leitura por URL precisa de sessão e das variáveis do servidor na Vercel. Sem elas, usa-se **Colar HTML**.
- As páginas feitas só com JavaScript, sem HTML no servidor, dão pouca estrutura pelo URL. Nesse caso, colar o HTML renderizado.
- A classificação usa palavras-chave sobretudo em português, com alguns termos em espanhol e inglês. Secções com títulos invulgares ficam como "Conteúdo" e o tipo pode ser trocado à mão.
- A captura de ecrã não é analisada. A leitura por IA fica para depois.
- A captura fica dentro do registo da página (reduzida a 900 px), o que aumenta o tamanho de `sales_pages.data`.
- A publicação num domínio fica para a M12.
- O indicador de etapas do editor continua a mostrar o primeiro produto para páginas sem produto (comportamento anterior).

## Como verificar no navegador
1. `npm run dev` (ou `radar-dev-local`).
2. Ofertas → abrir um projeto → etapa **Página de vendas** → **Criar com o clonador**.
3. **Colar HTML** → colar o HTML de uma página → **Ler estrutura**. Ver os blocos, as cores e os avisos.
4. Excluir ou reordenar blocos → **Criar página própria**.
5. No editor, confirmar o hero do briefing, os blocos "Por escrever", **Tablet**, **Link do botão** e **Espaçamento**.
6. **Verificação** → corrigir → **Exportar HTML/CSS**.
7. **Duplicar página**.
8. Mineração → ficha de uma oferta → **Abrir no clonador (estrutura)**.
