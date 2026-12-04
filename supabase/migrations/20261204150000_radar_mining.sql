-- =============================================================================
-- RADAR · Etapa 5 — mineração guardada na conta
--
-- Alteração ADITIVA: cria 2 tabelas novas. Não altera nem apaga nada existente.
-- Pode ser corrida mais de uma vez (if not exists / drop policy if exists).
--
--   radar_mined_offers_v1    ->  mined_offers    (ofertas analisadas/adicionadas pelo utilizador)
--   radar_mining_history_v1  ->  mining_history  (histórico de análises e pesquisas)
--
-- Mesmo modelo das outras listas: registo completo em "data" (jsonb), colunas
-- extraídas para filtros, "position" para a ordem, RLS por owner_id.
-- =============================================================================

create table if not exists public.mined_offers (
  owner_id           uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id                 text not null,
  title              text not null default '',
  source_url         text,
  is_fictional_demo  boolean not null default false,
  is_watched         boolean not null default false,
  ai_provider        text,
  position           integer,
  data               jsonb not null,
  schema_version     integer not null default 1,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  primary key (owner_id, id)
);

create table if not exists public.mining_history (
  owner_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id              text not null,
  entry_type      text,
  query           text,
  mode_label      text,
  -- Sem FK de propósito: a entrada do histórico mantém-se se a oferta for removida.
  offer_id        text,
  position        integer,
  data            jsonb not null,
  schema_version  integer not null default 1,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  primary key (owner_id, id)
);

create index if not exists mined_offers_position_idx   on public.mined_offers   (owner_id, position);
create index if not exists mining_history_position_idx on public.mining_history (owner_id, position);

drop trigger if exists set_updated_at on public.mined_offers;
drop trigger if exists set_updated_at on public.mining_history;
create trigger set_updated_at before update on public.mined_offers   for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.mining_history for each row execute function public.set_updated_at();

alter table public.mined_offers   enable row level security;
alter table public.mining_history enable row level security;

revoke all on public.mined_offers, public.mining_history from anon;
grant select, insert, update, delete on public.mined_offers, public.mining_history to authenticated;

do $$
declare
  t text;
begin
  foreach t in array array['mined_offers', 'mining_history']
  loop
    execute format('drop policy if exists "owner: select" on public.%I', t);
    execute format('drop policy if exists "owner: insert" on public.%I', t);
    execute format('drop policy if exists "owner: update" on public.%I', t);
    execute format('drop policy if exists "owner: delete" on public.%I', t);
    execute format('create policy "owner: select" on public.%I for select to authenticated using ((select auth.uid()) = owner_id)', t);
    execute format('create policy "owner: insert" on public.%I for insert to authenticated with check ((select auth.uid()) = owner_id)', t);
    execute format('create policy "owner: update" on public.%I for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id)', t);
    execute format('create policy "owner: delete" on public.%I for delete to authenticated using ((select auth.uid()) = owner_id)', t);
  end loop;
end;
$$;

-- Atualiza a cache do PostgREST para a API ver as tabelas novas de imediato.
notify pgrst, 'reload schema';
