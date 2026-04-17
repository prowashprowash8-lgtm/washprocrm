-- A exécuter sur le projet Supabase du CRM.
-- Crée les tables nécessaires pour l'onglet Comptes + Planning/Tournée.

create table if not exists public.crm_users (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  first_name text,
  role text not null check (role in ('patron', 'salarie')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_crm_users_role on public.crm_users (role);
create index if not exists idx_crm_users_active on public.crm_users (is_active);

-- Vue compatibilité si le code lit encore public.users
drop view if exists public.users;
create view public.users as
select id, email, first_name, role
from public.crm_users
where is_active = true;

-- Planning / tournée
create table if not exists public.interventions (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.crm_users (id) on delete cascade,
  laverie_id uuid not null references public.laveries (id) on delete cascade,
  laverie_name text not null,
  laverie_ville text not null,
  motif text not null,
  description text not null default '',
  date date not null,
  statut text not null check (statut in ('planifie', 'en-cours', 'termine')),
  created_at timestamptz not null default now()
);

create index if not exists idx_interventions_user_id on public.interventions (user_id);
create index if not exists idx_interventions_laverie_id on public.interventions (laverie_id);
create index if not exists idx_interventions_date on public.interventions (date);

