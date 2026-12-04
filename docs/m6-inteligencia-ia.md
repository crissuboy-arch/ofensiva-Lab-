# M6 — Inteligência de mineração e análise com IA

**Estado:** implementado na branch `m6-inteligencia-ia`, criada a partir de `main` (`6303d54`, etapas 1 a 6 e M5). Sem push, merge nem deploy.
**SQL:** nenhum. O relatório e as versões ficam dentro da oferta, em `mined_offers.data` (jsonb), que já existe. A tabela opcional `ai_usage` não foi criada.

## O que muda

### 1. Mais factos observados, sem IA
A leitura da página (no servidor) passa a extrair, além do título, preços e plataformas:
- **Headline** (primeiro H1) e **subheadline** (H2 seguinte, ou a descrição);
- **CTAs**: botões, ligações com classe de botão e ligações de checkout;
- **Links de checkout**: Hotmart, Kiwify, Eduzz, Monetizze, Braip, PerfectPay, Stripe, Gumroad, ClickBank, Digistore24, ThriveCart, SamCart e checkout próprio;
- **Frases de garantia** e **frases de bónus** (até 3 cada);
- **Perguntas frequentes** (até 8);
- **Blocos de depoimento**: só contados (o texto não é reproduzido).

O texto **escondido** (atributo `hidden`, `display:none` ou `visibility:hidden`) deixa de ser lido. É onde costumam estar instruções escondidas dirigidas à IA.

### 2. IA em três partes (prompt `oferta-v2`)
- **Observado:** provas e itens da oferta, cada um com um **excerto copiado da página**. O servidor procura o excerto no texto da página (sem contar acentos, maiúsculas nem pontuação):
  - se o encontra, o item fica como observado;
  - se não o encontra, o item é **descartado** e só se mostra quantos foram descartados (podem ser invenção da IA).
  - O CTA principal também tem de existir na página.
- **Hipótese da IA:** avatar, público, promessa, mecanismo, posicionamento, dores, desejos, objeções, estrutura de argumentação, order bumps e upsells prováveis (marcados "provável"), ângulos de diferenciação e gancho.
- **Não disponível:** o que a página não mostra. "Número de vendas", "Faturação" e "Anúncios ativos" aparecem sempre. Preço, garantia, botão de compra e link de checkout entram quando não foram encontrados.
- O esquema JSON é estrito: todos os campos são obrigatórios e não são aceites campos extra.

### 3. Relatório editável com versões
- Cada análise cria uma **versão**, guardada com:
  - a data;
  - a origem (IA, Editado por si ou Reposição);
  - o fornecedor e o modelo;
  - a versão do prompt;
  - os tokens e o custo.
- Na ficha da oferta, o painel **Relatório de inteligência** permite:
  - **Editar hipótese** (incluindo a lista "Não disponível"). O observado não se edita, porque é o que a página diz. Guardar cria uma nova versão;
  - **Versões**: ver uma versão antiga e **Repor esta versão**, o que cria uma versão nova igual a ela. Nada se apaga;
  - **Exportar** em Markdown ou JSON;
  - **Enviar para o construtor**.
- Limite de 20 versões por oferta. A versão atual nunca sai.
- Ao **analisar de novo**, junta-se uma versão ao histórico.
  - Se a IA falhar nessa nova análise, a versão "só dados da página" fica no histórico, mas a interpretação anterior continua a ser a atual.
- As leituras **anteriores à M6** aparecem como uma versão `oferta-v1`, reconstruída a partir da leitura guardada. Os campos novos não são inventados: ficam vazios.
- Os cards e a comparação usam a promessa, o mecanismo e o público da versão atual.

### 4. Comparação por campo
A comparação de 2 ou 3 ofertas passa a mostrar estes campos da versão atual do relatório:
- promessa, mecanismo e avatar;
- preço e CTA;
- garantia e funil.

### 5. Exportação e envio
- **Markdown**: as três partes separadas, as provas com o excerto, e os anúncios só se tiverem sido verificados na Meta Ad Library.
- **JSON**: a versão atual completa e os metadados de todas as versões.
- **Enviar para o construtor** (e "Construir minha oferta") preenche a Concepção com o briefing:
  - avatar, dores, desejos, mecanismo de referência, o primeiro ângulo e as objeções;
  - a indicação "criar uma oferta própria e diferenciada, sem copiar marca nem textos".
  - As ofertas sem relatório (exemplos, só anúncios) usam o envio antigo.

### 6. Custos e robustez
- **Tokens** lidos da resposta da API: OpenAI `usage`, Gemini `usageMetadata`.
- **Custo** calculado com uma tabela de preços no servidor (USD por milhão de tokens). Valores de referência:

  | Modelo | Entrada | Saída |
  |---|---|---|
  | gpt-4.1-mini | 0,40 | 1,60 |
  | gpt-4.1-nano | 0,10 | 0,40 |
  | gpt-4.1 | 2 | 8 |
  | gpt-4o-mini | 0,15 | 0,60 |
  | gemini-2.5-flash | 0,30 | 2,50 |
  | gemini-2.5-flash-lite | 0,10 | 0,40 |

  - Pode sobrepor-se no servidor com `AI_PRICE_INPUT_PER_M` e `AI_PRICE_OUTPUT_PER_M`.
  - Com um modelo fora da tabela, o custo fica "desconhecido": não é estimado.
- **Uma nova tentativa** só em falhas temporárias (429, 5xx, rede), e só se ainda restarem pelo menos 15 s dos 45 s. Erros definitivos (400, recusa) não se repetem.
- **Resposta inválida** (JSON inválido, cortada ou sem conteúdo útil) conta como falha:
  - não se cria nenhuma leitura nem se inventa nada;
  - a resposta indica os tokens que o fornecedor contou.
- **Estimativa antes de analisar:** `GET /api/mining/analyze-url` (exige sessão) devolve o fornecedor, o modelo, a versão do prompt e o custo máximo estimado. Não lê nenhuma página e não chama a IA.
  - O formulário "URL de página de vendas" mostra esta estimativa.
  - Depois de cada análise, aparece o custo real.

## Ficheiros
- `server/mining/extractPage.ts`: factos observados novos; texto escondido ignorado.
- `server/mining/aiAnalyze.ts`: prompt `oferta-v2`, esquema estrito, verificação de excertos, tokens, tabela de preços, estimativa e nova tentativa.
- `server/mining/analyzeUrlHandler.ts`: `usage` e `promptVersion` na resposta; GET com a estimativa.
- `src/lib/mining/analysisTypes.ts`, `src/types/radar.ts`: tipos novos (`AiUsage`, `AiQuotedItem`, `AnalyzeEstimate`, `OfferIntel`…).
- `src/lib/mining/report.ts` (novo): relatório, versões, edição, reposição, exportação, briefing e linhas da comparação.
- `src/lib/mining/library.ts`: `mergeIntel` e o tipo `OfferUserPatch`; uma nova análise não apaga a interpretação anterior.
- `src/lib/mining/offerFromAnalysis.ts`: cria a primeira versão do relatório.
- `src/lib/mining/analyzeUrlClient.ts`: `fetchAnalyzeEstimate`.
- `src/components/mining/IntelReportPanel.tsx` (novo); `OfferDetailDrawer.tsx`, `OfferCompareDialog.tsx`, `MiningView.tsx`, `App.tsx`.
- `src/components/views/RealAnalysisPanel.tsx`: removido. Foi substituído pelo painel do relatório e já não era usado.

## Testes
- `npm test`: 92 testes. Os 19 novos (`tests/m6Intel.test.ts`) usam fixtures HTML locais (com preço, sem preço, depoimentos, instruções escondidas) e cobrem:
  - os factos observados;
  - o esquema estrito;
  - a verificação de excertos e do CTA;
  - os tokens, o custo e a tabela de preços;
  - a nova tentativa;
  - a resposta vazia tratada como falha;
  - o endpoint (GET e POST);
  - as versões, a edição, a reposição, o limite e a junção;
  - as leituras antigas;
  - a exportação, o briefing e a comparação.
- **Análise real** de `https://hotmart.com/pt-br` com `gpt-4.1-mini` (uma única chamada):
  - 3 935 tokens de entrada e 1 207 de saída, **0,35 cêntimos de USD**, 19 s, 1 tentativa;
  - 5 provas e 7 itens da oferta confirmados na página, 2 citações descartadas;
  - a estimativa prévia era de 0,53 cêntimos.
- Typecheck e build passam. `dist/` sem segredos.
- No browser, num servidor isolado sem conta (`radar-dev-local`, porta 3002), em desktop e mobile 375 px, com duas ofertas de teste identificadas como "TESTE M6":
  - o painel nas três partes e a lista de versões;
  - ver e repor uma versão antiga;
  - editar a hipótese e guardar (cria versão; o observado não muda; fica guardado);
  - **Enviar para o construtor** (briefing preenchido);
  - a comparação por campo;
  - sem transbordo em 375 px e sem erros na consola.
  - Os dados de teste foram apagados e o resto do armazenamento local foi reposto.
- Corrigido durante a verificação:
  - os campos de edição passaram a ter nome acessível;
  - o custo passou a usar vírgula decimal.

## Limitações
- A estimativa e a análise real precisam de sessão. No servidor sem conta só se vê o relatório de ofertas já guardadas.
- A tabela de preços é de referência: confirme os preços atuais do fornecedor e use as variáveis do servidor se mudarem.
- A remoção de texto escondido é uma aproximação por regex. O prompt continua a mandar ignorar instruções na página.
- Os order bumps e upsells são hipóteses: uma página de vendas raramente os mostra.
- Os botões de exportação descarregam o ficheiro no browser. Não foram clicados no teste do browser; o conteúdo dos ficheiros está coberto pelos testes.

## Como verificar no navegador
1. `npm run dev` (ou a configuração `radar-dev`) e entrar na conta.
2. Em **Mineração de Ofertas**, debaixo de "URL de página de vendas", deve aparecer "Custo estimado por análise: até … · gpt-4.1-mini · prompt oferta-v2".
3. Analisar um URL real. A mensagem final indica o custo real e a ficha abre com o **Relatório de inteligência**.
4. **Editar hipótese** → alterar a promessa → **Guardar nova versão**. O card passa a mostrar a nova promessa.
5. **Versões** → **Ver** a versão da IA → **Repor esta versão**.
6. **Markdown** / **JSON** para exportar; **Enviar para o construtor** abre a Concepção com o briefing.
7. Escolher 2 ofertas analisadas e **Comparar**: aparecem as linhas Promessa, Mecanismo, Avatar, Preço, CTA, Garantia e Funil.
8. Para publicar: definir `OPENAI_API_KEY` e `OPENAI_MODEL` (e, se quiser, `AI_PRICE_INPUT_PER_M` / `AI_PRICE_OUTPUT_PER_M`) nas variáveis do servidor na Vercel. Só depois de autorizar o deploy.
