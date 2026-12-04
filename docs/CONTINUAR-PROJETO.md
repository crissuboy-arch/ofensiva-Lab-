# Continuar o projeto — Ofensiva Lab / RADAR

Documento de passagem de testemunho (4 de dezembro de 2026). Lê-o todo antes de mexer em código.

## 1. O que é
**RADAR — Fábrica de Ofertas IA** (repositório `crissuboy-arch/ofensiva-Lab-`).
É uma plataforma para encontrar ofertas de resposta direta (infoprodutos, low ticket), analisá-las com dados reais e IA, e construir a partir delas uma oferta própria e diferenciada. Inclui concepção, oferta, páginas de vendas, criativos e entregáveis.

- Língua da interface e dos documentos: **português de Portugal**.
- **Não é o ScalaFlow.** Nenhum outro repositório deve ser alterado.

## 2. Stack
- React 19 + Vite 8 + TypeScript; Tailwind 4 com tokens próprios (`text-title-md`, `headline-md`, `label-sm`, `mono-sm`, `body-md`; cores `primary`, `positive`, `surface-container*`, `outline*`, `error`).
- Node 22. Testes com `node --import tsx --test` (sem Jest nem Vitest).
- Supabase: Auth, Postgres com RLS por `owner_id` e Storage. Tabelas híbridas: colunas de pesquisa e um campo `data jsonb`.
- Funções serverless Vercel em `api/` (Node), com a lógica em `server/`. Em desenvolvimento, o middleware do Vite em `vite.config.ts` serve as mesmas rotas.
- IA só no servidor:
  - OpenAI (`gpt-4.1-mini`), Gemini (`@google/genai`) ou OpenRouter;
  - é usado o primeiro fornecedor com chave **e** modelo definidos.
- Apify (Actor `apify/facebook-ads-scraper`) para anúncios reais da Meta Ad Library, com limite de custo e confirmação prévia.

## 3. Estrutura
```
api/mining/            funções Vercel: analyze-url.ts, search-ads.ts
api/pages/             função Vercel: structure.ts (M8, leitura de estrutura)
api/creatives/         função Vercel: angles.ts (M9, ângulos com IA opcional)
server/creatives/      anglesHandler (M9: sessão, estimativa, filtro, limite)
server/pages/          structureHandler (M8: sessão, limite, anti-SSRF)
server/mining/         lógica do servidor: safeFetch (anti-SSRF), extractPage, aiAnalyze, adSearch, handlers, nodeAdapter
src/App.tsx            estado global, persistência, navegação entre secções
src/components/
  views/               ecrãs (MiningView, Conceptions, Offers, SalesPages, Creatives, …)
  mining/              vitrine, cards, ficha da oferta, comparação, IntelReportPanel (M6)
  creatives/           fábrica, editor e canvas de criativos (M9)
  cloud/               login, CloudRoot, CloudBadge, sincronização
src/lib/
  mining/              library (filtros, junção, vitrine), report (M6), offerFromAnalysis, clientes HTTP
  creatives/           factory, layout, render, zip, anglesClient (M9)
  persistence/         localSnapshot, migrationPlan (localStorage → Supabase)
  cloud/, supabase/    motor de sincronização e cliente Supabase
src/types/radar.ts     tipos principais (WatchedOffer, OfferIntel, …)
supabase/migrations/   3 migrações (esquema inicial, list_position, mining)
supabase/tests/        verificações de SQL/RLS e verificações remotas
tests/                 testes unitários (122) e fixtures
docs/                  documentação de cada etapa (ler antes de mexer na área)
```

## 4. Estado real das etapas
| Etapa | Estado | Branch / commit |
|---|---|---|
| 1 Base técnica | concluída, integrada | `etapa-1-base-tecnica` |
| 2 Supabase (esquema, RLS, Storage) | concluída, integrada | `etapa-2-supabase` |
| 3 Login e sincronização | concluída, integrada | `etapa-3-login-sync` |
| 4 Mineração real (leitura de URL + IA) | concluída, integrada | `etapa-4-mineracao-real` |
| 5 Mineração persistente | concluída, integrada | `etapa-5-mineracao-persistente` |
| 6 Anúncios reais (Apify) | concluída, integrada | `etapa-6-anuncios-apify` (`29b4adb`) |
| M5 Mineração visual (vitrine, biblioteca, ficha, comparação) | concluída e aprovada, integrada na `main` **local** | `m5-mineracao-visual` (`6303d54`) |
| M6 Inteligência com IA (relatório em 3 partes, versões, custos) | concluída e aprovada, integrada na `main` **local** | `m6-inteligencia-ia` (`018d896`) |
| Atalho "Analisar URL Concorrente" com leitura real | feito, **não aprovado** (sem teste no browser) | `etapa-7-atalho-url-real` (`be45219`) |
| Plano mestre (diagnóstico e backlog M5–M13) | documento | `plano-mestre-radar` → `docs/plano-mestre-radar.md` |
| M7 Construtor de ofertas (projeto de oferta: briefing, cartões, calculadora, gravação automática, versões, etapas) | concluída e aprovada, integrada na `main` **local** | `m7-construtor-ofertas` → `docs/m7-construtor-ofertas.md` |
| M8 Clonador de páginas (estrutura → página própria, mapa editável, verificação, tablet, duplicar) | concluída e aprovada, integrada na `main` **local** | `m8-clonador-paginas` → `docs/m8-clonador-paginas.md` |
| M9.1 Fábrica de criativos (briefing → ângulos, 8 modelos, 4 formatos, variantes, editor, PNG/ZIP, IA opcional só para texto) | concluída, **à espera de aprovação** | `m9-fabrica-criativos` → `docs/m9-fabrica-criativos.md` |
| M9.2 Imagens por IA | por aprovar (precisa de fornecedor e chave escolhidos pelo dono) | — |
| M10 eBooks e entregáveis | por fazer (interface local) | — |
| M11 Checkout, M12 Publicação/analytics, M13 Planos e quotas | por fazer | — |

**Git:**
- A `main` **local** inclui as etapas 1–6, M5, M6, M7 e M8 (o mesmo commit que a branch `m8-clonador-paginas`). A `origin/main` continua em `fbd2522` (commit inicial): a integração na `main` nunca foi enviada para o GitHub.
- As branches de trabalho e de segurança foram enviadas para o GitHub sem force push:
  - `seguranca-main-antes-integracao` (`fbd2522`) e `recuperacao-antes-publicacao-20261204` são pontos de recuperação.
  - A `main` remota não foi alterada.
- Para continuar, partir da branch **`m9-fabrica-criativos`** (M8 aprovada + M9.1 à espera de aprovação). A `main` local está em `5f152fd` (M8).

## 5. Supabase e Apify
- **Supabase:**
  - projeto real ligado;
  - as 3 migrações foram aplicadas pelo utilizador;
  - RLS verificada (84/84) e sincronização verificada (19/19).
  - A sincronização espelha o `localStorage`. **Não remover o `localStorage`** sem uma migração testada e um mecanismo de recuperação.
  - `workspace_state` tem um CHECK nas chaves: uma chave nova exige SQL. Até agora isso foi evitado guardando os dados dentro de `mined_offers.data`.
- **Apify:** pesquisa real a funcionar, com limite de custo por pesquisa (20 anúncios, cerca de 0,10 USD), confirmação no ecrã e limite por utilizador. **Não correr pesquisas pagas sem avisar o dono.**
- **IA:** análise real a custar cerca de 0,35 cêntimos de USD por página (gpt-4.1-mini). A estimativa aparece antes de analisar.

## 6. Configuração (só nomes, nunca valores)
- Local: copiar `.env.example` para `.env.local` (está no `.gitignore`). Nunca enviar `.env*` para o Git.
- Frontend (públicas): `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_ENABLED=true`.
- Servidor (secretas, **só no servidor**):
  - `OPENAI_API_KEY` + `OPENAI_MODEL`, ou `GEMINI_API_KEY` + `GEMINI_MODEL`, ou `OPENROUTER_API_KEY` + `OPENROUTER_MODEL`;
  - `APIFY_API_TOKEN`;
  - opcionais: `AI_PRICE_INPUT_PER_M`, `AI_PRICE_OUTPUT_PER_M`.
  - As funções Vercel também leem `SUPABASE_URL` / `SUPABASE_PUBLISHABLE_KEY` (ou as variantes `VITE_`) para validar o token da sessão.
- Antivírus Avast com intercepção HTTPS nesta máquina: os scripts Node precisam de `--use-system-ca` (o `npm run dev` já o usa).
- **Vercel:** projeto `ofensiva-lab-radar` (equipa `crissuboy-9102s-projects`), criado a 4/12/2026.
  - Configuração: framework Vite, `npm ci`, `npm run build`, saída `dist`, Node 22.x.
  - Protegido com login Vercel.
  - **Ainda não há produção nem domínio.**
  - Preview atual (branch `m9-fabrica-criativos`): https://ofensiva-lab-radar-6q3uetz8r-crissuboy-9102s-projects.vercel.app (commit `b5a9401`; `/api/creatives/angles` e `/api/mining/analyze-url` respondem 401 sem sessão)
  - Preview da M8 (branch `m8-clonador-paginas`): https://ofensiva-lab-radar-g2tw7n6iq-crissuboy-9102s-projects.vercel.app (commit `fb9236a`; `/api/pages/structure` e `/api/mining/analyze-url` respondem 401 sem sessão)
  - Preview da M7 (branch `m7-construtor-ofertas`): https://ofensiva-lab-radar-pmfftz7ue-crissuboy-9102s-projects.vercel.app (commit `1d42129`)
  - Preview anterior (M6, commit `af14768`): https://ofensiva-lab-radar-2yoznn631-crissuboy-9102s-projects.vercel.app
  - O projeto está ligado ao GitHub: cada push de uma branch cria também uma Preview automática (nunca produção).
  - Publicada com a Vercel CLI (`vercel deploy` sem `--prod`) a partir de uma cópia limpa do commit (`git archive`), para não enviar ficheiros `.env`.
  - Atenção: um deploy pela API sem alvo saiu como produção. Foi cancelado antes de ficar pronto. Usar sempre a CLI sem `--prod` para Previews.
  - **Variáveis ainda por definir na Vercel**, a colar pelo dono: as do Supabase (`VITE_…`) e as do servidor (`OPENAI_…`, `APIFY_API_TOKEN`). Sem elas, a Preview abre em modo de exemplo e a leitura real responde "Inicie sessão".
  - Depois de as definir, publicar uma nova Preview.
  - As funções em `api/` correm em Node ESM: as importações relativas no código do servidor têm de terminar em `.js`.

## 7. Comandos
```
npm ci
npm run dev            # http://localhost:3000
npm run typecheck
npm test               # 122 testes
npm run build
npm run test:sql       # verificações locais do SQL/RLS
npm run check:remote   # verificações no Supabase real (precisam de .env.local)
```

## 8. Como continuar exatamente daqui
1. `git fetch && git checkout m9-fabrica-criativos`, depois `npm ci`, `npm run typecheck`, `npm test` e `npm run build`. Tudo deve passar.
2. Ler `docs/plano-mestre-radar.md` (branch `plano-mestre-radar`), `docs/m6-inteligencia-ia.md`, `docs/m7-construtor-ofertas.md`, `docs/m8-clonador-paginas.md` e `docs/m9-fabrica-criativos.md`.
3. Pedir ao dono:
   - a aprovação da M9.1 e a integração na `main` local;
   - a escolha do fornecedor de imagens por IA para a M9.2 (com verificação de custo);
   - a decisão sobre o atalho `be45219`;
   - as variáveis da Vercel (coladas por ele) e o URL de redirecionamento da Preview no Supabase.
4. Só depois de aprovada:
   - criar uma branch nova para a etapa seguinte (M9.2 imagens por IA, ou M10 eBooks com o nível visual dos PDFs de referência), com diagnóstico e plano curto antes de implementar.
5. Protocolo de cada etapa:
   1. diagnóstico e plano curto;
   2. implementar só o aprovado;
   3. testes, typecheck, build e verificação no browser (desktop + 375 px);
   4. documento em `docs/`;
   5. commit local na branch própria;
   6. parar e esperar aprovação.

## 9. Cuidados (não destruir o que existe)
- Nunca fazer push para a `main`, merge remoto, deploy de produção, force push nem apagar branches sem autorização explícita.
- Nunca alterar o esquema do Supabase sem autorização. Se um teste falhar, apresentar o erro e a correção antes de mexer no esquema.
- Nunca colocar chaves no frontend nem em commits. As chaves ficam só em variáveis do servidor.
- **Não inventar dados:** preços, vendas, métricas, anúncios ativos, dias no ar e depoimentos.
  - Os números de anúncios só vêm da Meta Ad Library (`adEvidence`).
  - O observado e o que a IA infere ficam sempre separados.
  - Exemplos fictícios sempre identificados como tal.
- Não substituir nem apagar os motores atuais (concepções, ofertas, páginas, criativos). Estender, não reescrever.
- Não copiar código, marca, textos nem imagens dos concorrentes.
- Ficheiros com CRLF: preservar os fins de linha ao editar.
- O dev server do Vite não recarrega `server/`: reiniciar depois de mudar código do servidor.
- Testar a interface no servidor isolado sem conta (`VITE_SUPABASE_ENABLED=false`, porta 3002), com dados de teste identificados. Apagá-los no fim.
