# Etapa 2 — Supabase e persistência: diagnóstico e plano

**Estado:** esquema aprovado em 2026-12-03 e aplicado manualmente pelo utilizador no
SQL Editor do projeto `zcxnozywfwzgsotvgtad`.
A app continua a usar apenas o `localStorage` (`VITE_SUPABASE_ENABLED=false`).

**Validação no projeto real (2026-12-04):**
- `npm run check:remote`: as 10 tabelas existem e estão fechadas para `anon`. Passou.
- `npm run check:remote:auth`: 72 de 72 verificações com duas contas de teste (A e B):
  - login;
  - perfis criados pelo trigger;
  - RLS nas 10 tabelas: ver, alterar, apagar e inserir em nome de outro;
  - FK entre contas e acesso `anon`;
  - bucket `radar-media`: só a própria pasta, SVG recusado, sem acesso público;
  - limpeza: ficaram 0 linhas e 0 ficheiros de teste.
- As credenciais de teste estão em `.env.test.local`, que o Git ignora.

---

## 1. Diagnóstico do `localStorage`

Todas as leituras e escritas estão em `src/App.tsx`. Cada chave guarda um único valor JSON.

| # | Chave | Conteúdo (tipo TS) | Forma | Imagens dentro |
|---|---|---|---|---|
| 1 | `radar_products_hub_v1` | `ProductHubRecord[]`: produtos (promessa, mecanismo, preços, bónus, order bumps, FAQs, depoimentos, identidade visual, estado do pipeline) | lista | `coverImage.imageUrl`, `visualAssets[].imageUrl` |
| 2 | `radar_sales_pages_v1` | `SalesPageRecord[]`: páginas de vendas (blocos, estilo, config. comercial, versões, HTML importado, SEO) | lista | `blocks[].imageUrl`, `visualAssets[]`, `versions[].blocks[]` |
| 3 | `radar_creative_briefs_v1` | `CreativeBriefFromPage[]`: briefings de criativos gerados a partir de uma página | lista | `images[].imageUrl` |
| 4 | `radar_creatives_v1` | `CreativeAsset[]`: criativos (formato, ângulo, gancho, texto, CTA, estado) | lista | `imageUrl` |
| 5 | `radar_deliverables_v1` | `DeliverableItem[]`: entregáveis por projeto/produto | lista | `coverUrl`, `visualAssets[]` |
| 6 | `radar_built_offers_v1` | `OfferRecord[]`: ofertas criadas no construtor, cada uma com o `builderState` completo | lista | `builderState.creatives[].previewUrl` |
| 7 | `radar_offer_draft_v1` | `OfferBuilderState`: rascunho atual do construtor de ofertas | objeto único | `creatives[].previewUrl` |
| 8 | `radar_conception_workspace_v1` | `ConceptionWorkspaceState`: modelagem/concepção (ideia, diagnóstico, propostas, comparação, aprovada) | objeto único | `creatives[].previewUrl` |
| 9 | `radar_seasonal_idea_form_v1` | `SeasonalIdeaFormState`: formulário do gerador sazonal | objeto único | — |

### Relações existentes nos dados
- `SalesPageRecord.productId` → produto
- `CreativeBriefFromPage.productId` / `.salesPageId` → produto / página
- `CreativeAsset.productId` / `.salesPageId` / `.projectId` → produto / página / projeto
- `DeliverableItem.productId` / `.projectId` → produto / projeto
- `ProductHubRecord.linkedOfferId` / `linkedConceptionId` / `linkedIdeaId` → oferta / concepção / ideia (ligações fracas)

### Imagens e ficheiros
- As imagens carregadas pelo utilizador ficam como **data URLs base64** dentro do JSON. São o principal risco de cota (cerca de 5 MB por origem).
- Quando a cota estoura, o rascunho de oferta e a área de concepção já **descartam o `previewUrl`** (`App.tsx`, `safePersist*`). Essas imagens já se perderam antes desta etapa e não são recuperáveis.
- Os documentos (`UploadedDocumentFile`) guardam só o nome, o tipo e o tamanho. O conteúdo do ficheiro nunca foi guardado.
- Muitas imagens são URLs externos (`lh3.googleusercontent.com`). Ficam como URL, não são copiadas.

### Dados que hoje NÃO são persistidos
Os dados abaixo são recriados a partir dos dados demo em cada recarga, por isso não há nada a migrar:
ofertas observadas/mineradas (`offers`), projetos de produção, ideias, histórico de mineração, transações, integrações, notificações, vendas confirmadas e ideias sazonais geradas.
Podem ganhar tabelas numa etapa futura, mas isso muda o comportamento atual e fica fora desta etapa.

---

## 2. Estrutura proposta no Supabase

Ficheiro: `supabase/migrations/20261203120000_radar_initial_schema.sql` (**não aplicado**).

### Princípio: híbrido relacional + `jsonb`
Cada registo vai **inteiro** para a coluna `data jsonb`, exatamente como está hoje. Assim a migração não perde campos e o frontend lê o mesmo formato.
Apenas os campos usados em relações e filtros são extraídos para colunas próprias, com FKs e índices.

### Identificadores
- Chave primária composta: **`(owner_id, id)`**.
  - `id` é o texto gerado hoje no cliente (`prod-…`, `cr-file-…`). É preservado, para os vínculos entre registos continuarem válidos.
  - Os exemplos demo usam os mesmos ids em todos os utilizadores. A chave composta evita colisões.
- `owner_id uuid default auth.uid()` referencia `auth.users` com `on delete cascade`.

### Tabelas
| Tabela | Origem | Colunas extraídas | FKs |
|---|---|---|---|
| `profiles` | `auth.users` (trigger) | `display_name` | `id → auth.users` |
| `products` | chave 1 | `name`, `linked_offer_id`, `is_demo` | — |
| `sales_pages` | chave 2 | `product_id`, `slug`, `status` | `product_id → products` |
| `creative_briefs` | chave 3 | `product_id`, `sales_page_id` | → `products`, `sales_pages` |
| `creatives` | chave 4 | `product_id`, `sales_page_id`, `project_id`, `status` | → `products`, `sales_pages` |
| `deliverables` | chave 5 | `product_id`, `project_id` | → `products` |
| `built_offers` | chave 6 | `name`, `status`, `is_demo` | — |
| `workspace_state` | chaves 7, 8, 9 | `key` ∈ {`offer_builder_draft`, `conception_workspace`, `seasonal_idea_form`} | PK `(owner_id, key)` |
| `media_assets` | imagens extraídas | `object_path`, `mime_type`, `size_bytes`, `sha256`, origem (`source_table`, `source_row_id`, `json_path`) | — |
| `migration_runs` | auditoria | `snapshot_sha256`, `status`, `counts`, `warnings` | — |

- Os FKs usam `on delete set null (coluna)`: apagar um produto não apaga as páginas nem os criativos ligados, apenas solta o vínculo. Requer Postgres ≥ 15.
- `project_id` não tem FK, porque os projetos ainda não são persistidos.
- Todas as tabelas têm `created_at`, `updated_at` (com trigger) e `schema_version`, para futuras evoluções do formato JSON.

### Segurança (RLS)
- RLS ativo em **todas** as tabelas.
- Política por tabela: `select`, `insert`, `update` e `delete` só para `authenticated`, com `(select auth.uid()) = owner_id`.
- O papel `anon` não tem qualquer permissão.
- Storage: bucket **privado** `radar-media`, organizado por pasta `{auth.uid()}/…`. As políticas só permitem acesso à própria pasta. O limite é 15 MB por ficheiro, e SVG fica excluído (pode conter scripts).
- Funções com `security definer` usam `set search_path = ''`.

### Validação feita
`npm run test:sql` aplica o SQL num Postgres em memória (PGlite) com stubs de `auth` e `storage`, e verifica:
isolamento entre utilizadores, bloqueio de `anon`, bloqueio de inserção com `owner_id` alheio, FKs, `on delete set null`, isolamento no Storage, `updated_at` e o `check` das chaves. Todas as verificações passam.
Falta validar no Supabase real, o que exige aprovação.

---

## 3. Integração e autenticação (preparado, desligado)

| Ficheiro | Função |
|---|---|
| `src/lib/supabase/config.ts` | Lê as variáveis e **recusa chaves secretas** (`sb_secret_…` ou JWT com role diferente de `anon`). Exige `https`. |
| `src/lib/supabase/client.ts` | Cria o cliente oficial com sessão persistente e PKCE, usando a chave de sessão própria `radar_supabase_auth`. |
| `src/lib/supabase/auth.ts` | Registo, login por palavra-passe, magic link, logout, utilizador atual e evento de mudança de sessão. |
| `.env.example` | `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_ENABLED=false` |

- Nenhum destes módulos é importado pela aplicação. O bundle de produção é idêntico ao da Etapa 1.
- A associação ao proprietário é feita no banco (`owner_id default auth.uid()` + RLS). O frontend nunca envia nem decide o `owner_id`.
- Chaves secretas (`service_role` / `sb_secret_`) só podem existir no servidor (Express ou Edge Function), nunca com prefixo `VITE_`.

---

## 4. Plano de migração sem perda

Ferramentas já preparadas e testadas (`npm test`, 11 testes):
- `src/lib/persistence/localSnapshot.ts`: cópia de segurança das 9 chaves (texto bruto + SHA-256), verificação e restauro. O restauro por omissão **não sobrescreve** dados existentes.
- `src/lib/persistence/migrationPlan.ts`: *dry-run* que converte a cópia em linhas por tabela e lista todas as imagens base64 (tabela, linha, caminho JSON, tipo, tamanho), sem rede.

### Sequência proposta (para etapas seguintes, após aprovação)
1. **Cópia de segurança obrigatória.** Gerar a cópia, descarregá-la como `.json` e verificar o checksum. Sem cópia verificada, a migração não arranca.
2. **Dry-run.** Mostrar ao utilizador quantos registos e imagens serão migrados (e o tamanho), além dos avisos: ids em falta ou duplicados, referências órfãs, JSON corrompido.
3. **Login.** A migração só corre com sessão válida. É criada uma linha em `migration_runs` com o checksum da cópia.
4. **Imagens primeiro.** Cada data URL é enviado para `radar-media/{uid}/migration/{tabela}/{id}/{sha256}.{ext}`. A deduplicação usa o SHA-256, e cada envio é registado em `media_assets`. O valor no JSON é substituído por uma referência `storage://radar-media/…`.
5. **Linhas.** Os inserts seguem a ordem das dependências: `products` → `sales_pages` → `creative_briefs`, `creatives` e `deliverables` → `built_offers` → `workspace_state`. Usam `upsert` idempotente, por isso é possível retomar se a execução falhar a meio.
6. **Verificação.** Reler do Supabase e comparar contagens e conteúdo (com as imagens repostas) com o *dry-run*. Só depois `migration_runs.status = 'completed'`.
7. **Convivência.** O `localStorage` **continua a ser escrito** (dupla escrita) e mantém-se intacto. A leitura passa para o Supabase apenas por decisão explícita, com uma flag.
8. **Recuperação.** Em caso de problema, desliga-se a flag e a app volta ao `localStorage`, que não foi tocado. Se o navegador tiver perdido os dados, `restoreLocalSnapshot` repõe-nos a partir do ficheiro `.json`.
9. **Remoção do `localStorage`.** Só acontece numa etapa futura, após migração verificada e com a sua confirmação.

### Regras de "sem perda" já implementadas no dry-run
- O registo completo vai sempre em `data`.
- Um id em falta passa a `legacy-<chave>-<índice>`; um id duplicado passa a `<id>-dup-<índice>`. Em ambos os casos o original fica em `data`.
- Uma referência a um registo inexistente fica `null` na coluna (para respeitar o FK), mas o valor original fica em `data`.
- JSON ilegível é reportado. O texto bruto continua na cópia de segurança.

---

## 5. Pendências que dependem de si

1. **Acesso ao projeto `zcxnozywfwzgsotvgtad`.** A ligação Supabase desta sessão não tem permissão sobre ele (só vê os projetos *Pratowise* e *BoraMatch*). É preciso ligar a conta ou organização dona desse projeto, ou aplicar o SQL pelo painel ou pela CLI.
2. **Aprovação do esquema** acima, antes de o aplicar.
3. **Método de login:** e-mail com palavra-passe, magic link, ou ambos. Também é preciso configurar, no painel, o *Site URL* e os *Redirect URLs* (localhost e domínio final).
4. **Bucket privado `radar-media`:** confirmar o nome e o limite de 15 MB.
