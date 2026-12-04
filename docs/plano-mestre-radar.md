# Plano mestre — Ofensiva Lab / RADAR

Diagnóstico de 2026-12-04. Repositório: `crissuboy-arch/ofensiva-Lab-`. Fonte: o Git local e o código, não os relatórios anteriores.

## 1. Estado real

### Git
- `main` (local e `origin/main`) = `fbd2522`, o commit inicial. **Nenhuma etapa está integrada em `main`.**
- Todo o trabalho está numa cadeia linear de branches locais. Nada foi enviado para o GitHub. Cada branch contém as anteriores:

| Branch | Último commit | Conteúdo | Aprovada |
|---|---|---|---|
| `etapa-1-base-tecnica` | `b937895` | Dependências (Vite 8 / esbuild) | sim |
| `etapa-2-supabase` | `2f80e88` | Esquema, RLS, Storage, verificadores remotos | sim |
| `etapa-3-login-sync` | `98c54cf` | Login, migração verificada do `localStorage`, sincronização | sim |
| `etapa-4-mineracao-real` | `8307ee9`, `5c916a5` | Leitura real de URL (SSRF-safe) + IA gpt-4.1-mini, observado vs inferido | sim |
| `etapa-5-mineracao-persistente` | `554e972`, `3c0d5d1` | `mined_offers` e `mining_history` na conta | sim |
| `etapa-6-anuncios-apify` | `29b4adb` | Anúncios reais da Meta Ad Library (Apify), com custo confirmado e limites | sim |
| `etapa-7-atalho-url-real` | `be45219` | Atalho "Analisar URL Concorrente" com leitura real | **por aprovar** (sem teste no browser) |

> A numeração destas branches é anterior a este plano. Daqui em diante, as etapas deste plano são chamadas **M5 a M13**, para não se confundirem com elas.

### Supabase (projeto real, migrações aplicadas pelo utilizador)
- `20261203120000_radar_initial_schema.sql`: `profiles`, `products`, `built_offers`, `sales_pages`, `creatives`, `creative_briefs`, `deliverables`, `media_assets`, `workspace_state`, `migration_runs`, e o bucket privado `radar-media` (uma pasta por utilizador).
- `20261204100000_radar_list_position.sql`: a coluna `position`.
- `20261204150000_radar_mining.sql`: `mined_offers` e `mining_history`.
- RLS `owner_id = auth.uid()` em todas as tabelas, sem acesso anon. Validado no projeto real: 84/84 e sincronização 19/19.

### Funcionalidades
- **Autenticação:** Supabase Auth com e-mail/palavra-passe e link mágico. O `localStorage` é a fonte local, com espelho na conta e restauro noutro dispositivo.
- **APIs no servidor:**
  - `/api/mining/analyze-url`: sessão obrigatória, 20 pedidos por 10 min, proteção SSRF, IA com fornecedor configurável (OpenAI / Gemini / OpenRouter);
  - `/api/mining/search-ads`: sessão obrigatória, Apify com teto de custo, 10 pesquisas/h e 2 USD/dia por conta.
- **Mineração:**
  - catálogo de exemplos marcados como fictícios;
  - filtros por palavra-chave, país, categoria, plataforma e preço;
  - lista com ficha de detalhe;
  - leitura real de URL;
  - pesquisa real de anúncios;
  - histórico com data real;
  - "guardar em observação", "gerar concepção" e "criar produto" a partir da oferta.
- **Outros módulos** (Concepção, Ofertas, Páginas de vendas, Criativos, Entregáveis, Checkout, Analytics, Calendário, Ideias, Integrações): interface completa e persistente, mas quase tudo é gerado localmente, sem IA real nem publicação.
- **Testes:** 58 unitários, `test:sql` (as migrações e o RLS num Postgres local), `check:remote*` (no projeto real), typecheck e build.

### Problemas conhecidos
- O `CloudBadge` continua a mostrar "Guardado na conta" depois de a sessão terminar.
- Os limites de custo e de pedidos estão em memória por instância do servidor. No Vercel, com várias instâncias, podem ficar mais largos.
- As imagens dos anúncios vêm do CDN da Meta e expiram passados uns dias.
- Ainda não há registo de custos por operação.
- Variáveis por definir no Vercel: `OPENAI_API_KEY`, `OPENAI_MODEL` e `APIFY_API_TOKEN`.

## 2. Comparação com o plano

| Etapa | Estado | O que já existe | O que falta |
|---|---|---|---|
| M5 Mineração visual e persistente | parcial | Persistência, leitura real, cards com marca real/fictício, filtros, histórico, guardar | Vitrine por secções, ações nos cards, coleções/notas, ordenação/paginação, deduplicação, comparação, datas, mobile, `CloudBadge` |
| M6 Inteligência com IA | parcial | Promessa, público, dores, mecanismo, posicionamento, diferenciação, observado vs inferido, vários fornecedores | Headline/subheadline, objeções, CTA, provas, bumps/upsells, relatório editável com versões, comparação, exportação, registo de custos |
| M7 Construtor de ofertas | interface local | Concepção e Ofertas com dados persistentes | Briefing guiado, autosave com versões, navegação por etapas, calculadora marcada como simulação |
| M8 Clonador de páginas | interface local | Páginas de vendas com blocos | Leitura de estrutura, mapa de blocos, editor visual, prévia por dispositivo, publicação |
| M9 Fábrica de criativos | interface local | Briefs e criativos persistentes | Geração real de imagem, formatos, variantes, biblioteca no Storage |
| M10 eBooks e entregáveis | interface local | Entregáveis persistentes | Pipeline texto + layout + PDF, geração em segundo plano, estimativa de custo |
| M11 Checkout | interface local | Vista de checkout | Fornecedor de pagamentos, webhooks, upsell/downsell |
| M12 Publicação e analytics | interface local | Vista de analytics com dados de exemplo | Publicação, eventos reais, UTMs |
| M13 Planos e custos | parcial | Limites por conta nas APIs pagas | Quotas por plano, registo de consumo, subscrições |

## 3. Backlog, dependências e critérios de aceitação

**Dependências:** M5 → M6 → M7. Daí, M8, M9 e M10 podem seguir em paralelo; depois M11 → M12. A M13 é transversal e entra a partir da M6, com o registo de custos.

### M5 — Mineração visual e persistente
- **Vitrine ao entrar:**
  - destaque principal;
  - secções Recentes, Guardadas, Analisadas (leitura real), Por nicho e Anúncios observados;
  - a secção Tendências só aparece com dados reais suficientes (por exemplo, pelo menos 3 ofertas reais do mesmo nicho); caso contrário fica escondida.
- **Card:**
  - imagem ou marcador;
  - título, nicho, país e idioma, plataforma, preço quando observado;
  - fonte e datas;
  - estado da análise (fictício / leitura real / IA / anúncios);
  - indicadores de anúncios só quando vêm do Apify;
  - ações: guardar, detalhes, analisar, criar oferta inspirada.
- **Pesquisa e filtros:**
  - pesquisa por texto, URL, nicho e tags;
  - filtros novos de idioma, fonte e data;
  - ordenação por recentes, preço, atualização e anúncios verificados;
  - carregamento incremental;
  - deduplicação por URL normalizado;
  - favoritos (`isWatched`), coleções pessoais e notas;
  - comparação de 2 a 3 ofertas;
  - filtros guardados durante a sessão.
- **Ficha:** a ficha atual, mais notas, coleções, histórico de análises da oferta e os botões "Analisar com IA" e "Construir minha oferta". "Abrir no clonador" fica desativado até à M8.
- **Persistência:** tudo dentro de `mined_offers.data` (jsonb). As coleções podem ficar num campo da oferta e numa chave local sincronizada. **Sem SQL novo**, se possível.
- **Qualidade:**
  - corrigir o `CloudBadge`;
  - testes de filtros, ordenação, deduplicação, coleções e persistência;
  - verificação em mobile.
- **Aceitação:**
  - ao abrir a Mineração aparece logo a vitrine;
  - uma oferta guardada sobrevive a refresh, logout/login e mudança de dispositivo;
  - nenhum número aparece sem fonte.

### M6 — Inteligência com IA
- Campos novos: headline, subheadline, objeções, CTA, provas e garantias, bumps/upsells observados.
- Separação em três: observado / hipótese da IA / indisponível.
- Relatório editável com versões e histórico.
- Comparação entre ofertas.
- Exportação (Markdown/JSON) e envio para o construtor.
- Registo de custo por chamada.
- Testes com fixtures locais e páginas reais autorizadas.
- **Aceitação:** o relatório pode ser editado e recuperado por versão, e o custo de cada análise fica registado.

### M7 a M13
- Seguem o texto do pedido original.
- Cada uma começa com um diagnóstico e um plano curto e termina com aprovação.
- Pontos já decididos:
  - **M10:** os ficheiros vão para o Storage, não para o `localStorage`;
  - **M11:** nunca guardar dados de cartão;
  - **M13:** nenhuma cobrança antes de o modelo comercial ser aprovado.

## 4. Bloqueio atual
O protocolo exige que a Etapa 4 esteja **integrada e validada** antes da M5.
- **Validada:** sim. Houve uma leitura real com IA no projeto real, e os testes, o typecheck e o build passam.
- **Integrada em `main`:** não. `main` continua no commit inicial, e as etapas 1 a 7 existem só em branches locais.

A M5 só avança depois de uma decisão do utilizador sobre a integração.
