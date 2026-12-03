-- =============================================================================
-- RADAR — Fábrica de Ofertas IA · Esquema inicial (Etapa 2)
--
-- ESTADO: PROPOSTA. Este ficheiro NÃO foi aplicado em nenhum projeto Supabase.
-- Só deve ser aplicado depois de aprovação explícita.
--
-- Modelo: cada registo do frontend vai inteiro para `data jsonb` (sem perda),
-- com algumas colunas relacionais extraídas para FKs, filtros e índices.
-- Chave primária composta (owner_id, id): os ids atuais são strings geradas
-- no cliente (ex.: "prod-..."), e os exemplos demo repetem-se entre utilizadores.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Utilitários
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Perfis (1:1 com auth.users)
-- -----------------------------------------------------------------------------
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- -----------------------------------------------------------------------------
-- Entidades principais
-- -----------------------------------------------------------------------------

-- radar_products_hub_v1  ->  ProductHubRecord[]
create table public.products (
  owner_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id              text not null,
  name            text not null default '',
  linked_offer_id text,
  is_demo         boolean not null default false,
  data            jsonb not null,
  schema_version  integer not null default 1,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  primary key (owner_id, id)
);

-- radar_built_offers_v1  ->  OfferRecord[]
create table public.built_offers (
  owner_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id              text not null,
  name            text not null default '',
  status          text,
  is_demo         boolean not null default false,
  data            jsonb not null,
  schema_version  integer not null default 1,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  primary key (owner_id, id)
);

-- radar_sales_pages_v1  ->  SalesPageRecord[]
create table public.sales_pages (
  owner_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id              text not null,
  product_id      text,
  slug            text,
  status          text,
  data            jsonb not null,
  schema_version  integer not null default 1,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  primary key (owner_id, id),
  foreign key (owner_id, product_id) references public.products (owner_id, id)
    on delete set null (product_id)
);

-- radar_creative_briefs_v1  ->  CreativeBriefFromPage[]
create table public.creative_briefs (
  owner_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id              text not null,
  product_id      text,
  sales_page_id   text,
  data            jsonb not null,
  schema_version  integer not null default 1,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  primary key (owner_id, id),
  foreign key (owner_id, product_id) references public.products (owner_id, id)
    on delete set null (product_id),
  foreign key (owner_id, sales_page_id) references public.sales_pages (owner_id, id)
    on delete set null (sales_page_id)
);

-- radar_creatives_v1  ->  CreativeAsset[]
create table public.creatives (
  owner_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id              text not null,
  product_id      text,
  sales_page_id   text,
  project_id      text,  -- projetos de produção ainda não são persistidos (sem FK)
  status          text,
  data            jsonb not null,
  schema_version  integer not null default 1,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  primary key (owner_id, id),
  foreign key (owner_id, product_id) references public.products (owner_id, id)
    on delete set null (product_id),
  foreign key (owner_id, sales_page_id) references public.sales_pages (owner_id, id)
    on delete set null (sales_page_id)
);

-- radar_deliverables_v1  ->  DeliverableItem[]
create table public.deliverables (
  owner_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id              text not null,
  product_id      text,
  project_id      text,
  data            jsonb not null,
  schema_version  integer not null default 1,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  primary key (owner_id, id),
  foreign key (owner_id, product_id) references public.products (owner_id, id)
    on delete set null (product_id)
);

-- radar_offer_draft_v1 / radar_conception_workspace_v1 / radar_seasonal_idea_form_v1
-- Estados únicos por utilizador (rascunhos e áreas de trabalho).
create table public.workspace_state (
  owner_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  key             text not null check (key in ('offer_builder_draft', 'conception_workspace', 'seasonal_idea_form')),
  data            jsonb not null,
  schema_version  integer not null default 1,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  primary key (owner_id, key)
);

-- Ficheiros enviados para o Storage (imagens que hoje são data URLs).
create table public.media_assets (
  id             uuid primary key default gen_random_uuid(),
  owner_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  bucket         text not null default 'radar-media',
  object_path    text not null,
  mime_type      text not null,
  size_bytes     bigint not null check (size_bytes >= 0),
  sha256         text not null,
  source_table   text,
  source_row_id  text,
  json_path      text,  -- ex.: visualAssets/0/imageUrl
  created_at     timestamptz not null default now(),
  unique (owner_id, object_path)
);

-- Registo de cada execução da migração (auditoria e retoma).
create table public.migration_runs (
  id               uuid primary key default gen_random_uuid(),
  owner_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  snapshot_sha256  text not null,
  status           text not null default 'started' check (status in ('started', 'completed', 'failed', 'rolled_back')),
  counts           jsonb not null default '{}'::jsonb,
  warnings         jsonb not null default '[]'::jsonb,
  error            text,
  started_at       timestamptz not null default now(),
  finished_at      timestamptz
);

-- -----------------------------------------------------------------------------
-- Índices (FKs e filtros mais comuns)
-- -----------------------------------------------------------------------------
create index sales_pages_product_idx      on public.sales_pages (owner_id, product_id);
create index sales_pages_slug_idx         on public.sales_pages (owner_id, slug);
create index creative_briefs_product_idx  on public.creative_briefs (owner_id, product_id);
create index creative_briefs_page_idx     on public.creative_briefs (owner_id, sales_page_id);
create index creatives_product_idx        on public.creatives (owner_id, product_id);
create index creatives_page_idx           on public.creatives (owner_id, sales_page_id);
create index deliverables_product_idx     on public.deliverables (owner_id, product_id);
create index media_assets_owner_idx       on public.media_assets (owner_id, sha256);
create index migration_runs_owner_idx     on public.migration_runs (owner_id, started_at desc);

-- -----------------------------------------------------------------------------
-- updated_at automático
-- -----------------------------------------------------------------------------
create trigger set_updated_at before update on public.profiles        for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.products        for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.built_offers    for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.sales_pages     for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.creative_briefs for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.creatives       for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.deliverables    for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.workspace_state for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- RLS: cada utilizador só vê e altera as suas próprias linhas.
-- anon não tem acesso nenhum.
-- -----------------------------------------------------------------------------
alter table public.profiles        enable row level security;
alter table public.products        enable row level security;
alter table public.built_offers    enable row level security;
alter table public.sales_pages     enable row level security;
alter table public.creative_briefs enable row level security;
alter table public.creatives       enable row level security;
alter table public.deliverables    enable row level security;
alter table public.workspace_state enable row level security;
alter table public.media_assets    enable row level security;
alter table public.migration_runs  enable row level security;

revoke all on public.profiles, public.products, public.built_offers, public.sales_pages,
  public.creative_briefs, public.creatives, public.deliverables, public.workspace_state,
  public.media_assets, public.migration_runs from anon;

grant select, insert, update, delete on public.products, public.built_offers, public.sales_pages,
  public.creative_briefs, public.creatives, public.deliverables, public.workspace_state,
  public.media_assets, public.migration_runs to authenticated;
grant select, update on public.profiles to authenticated;

create policy "profiles: ler o próprio"      on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "profiles: alterar o próprio"  on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

do $$
declare
  t text;
begin
  foreach t in array array[
    'products', 'built_offers', 'sales_pages', 'creative_briefs', 'creatives',
    'deliverables', 'workspace_state', 'media_assets', 'migration_runs'
  ]
  loop
    execute format('create policy "owner: select" on public.%I for select to authenticated using ((select auth.uid()) = owner_id)', t);
    execute format('create policy "owner: insert" on public.%I for insert to authenticated with check ((select auth.uid()) = owner_id)', t);
    execute format('create policy "owner: update" on public.%I for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id)', t);
    execute format('create policy "owner: delete" on public.%I for delete to authenticated using ((select auth.uid()) = owner_id)', t);
  end loop;
end;
$$;

-- -----------------------------------------------------------------------------
-- Storage: bucket privado, uma pasta por utilizador: {auth.uid()}/...
-- SVG excluído de propósito (pode conter scripts).
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'radar-media', 'radar-media', false, 15728640,
  array['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif', 'application/pdf']
)
on conflict (id) do nothing;

create policy "radar-media: ler a própria pasta" on storage.objects for select to authenticated
  using (bucket_id = 'radar-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "radar-media: enviar para a própria pasta" on storage.objects for insert to authenticated
  with check (bucket_id = 'radar-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "radar-media: alterar na própria pasta" on storage.objects for update to authenticated
  using (bucket_id = 'radar-media' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'radar-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "radar-media: apagar na própria pasta" on storage.objects for delete to authenticated
  using (bucket_id = 'radar-media' and (storage.foldername(name))[1] = (select auth.uid())::text);
