-- À exécuter sur le projet Supabase du BOARD (table `emplacements`).
-- Lie chaque emplacement à une ligne `laveries` du CRM (`crm_site_id` = id côté CRM).

create table if not exists public.crm_laverie_links (
  emplacement_id uuid not null primary key references public.emplacements (id) on delete cascade,
  crm_site_id text,
  sync_status text default 'pending',
  synced_at timestamptz,
  last_error text
);

create index if not exists idx_crm_laverie_links_crm_site on public.crm_laverie_links (crm_site_id);
