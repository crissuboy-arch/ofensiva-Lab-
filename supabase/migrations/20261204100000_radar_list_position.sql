-- =============================================================================
-- RADAR · Etapa 3 — ordem das listas
--
-- Alteração ADITIVA: acrescenta a coluna "position" (ordem do item na lista
-- da app) às 6 tabelas de listas. Não altera nem apaga dados existentes.
-- Sem ela, o restauro noutro dispositivo não consegue repor a ordem original.
-- Pode ser corrida mais de uma vez (if not exists).
-- =============================================================================
alter table public.products        add column if not exists position integer;
alter table public.built_offers    add column if not exists position integer;
alter table public.sales_pages     add column if not exists position integer;
alter table public.creative_briefs add column if not exists position integer;
alter table public.creatives       add column if not exists position integer;
alter table public.deliverables    add column if not exists position integer;

create index if not exists products_position_idx        on public.products        (owner_id, position);
create index if not exists built_offers_position_idx    on public.built_offers    (owner_id, position);
create index if not exists sales_pages_position_idx     on public.sales_pages     (owner_id, position);
create index if not exists creative_briefs_position_idx on public.creative_briefs (owner_id, position);
create index if not exists creatives_position_idx       on public.creatives       (owner_id, position);
create index if not exists deliverables_position_idx    on public.deliverables    (owner_id, position);

-- Atualiza a cache do PostgREST para a API ver a coluna nova de imediato.
notify pgrst, 'reload schema';
