-- Schéma CRM Wash Pro (tables attendues par washprocrm)
-- À exécuter dans Supabase → SQL Editor sur le projet CRM (souvent le même que le board).
--
-- laveries.id est en UUID (aligné sur les projets Supabase typiques). Toutes les FK laverie_id sont uuid.
--
-- Inclut : users, laveries, interventions, historique, commandes, prospects, photos_laverie
-- Ne crée pas : emplacements, crm_laverie_links (board) — voir supabase-crm-laverie-links.sql + triggers board.
--
-- Si tu as déjà créé des tables avec la mauvaise typologie (bigint pour laverie_id), voir la fin du fichier.

-- ---------------------------------------------------------------------------
-- Utilisateurs CRM (profil lié à auth.users)
-- ---------------------------------------------------------------------------
create table if not exists public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  first_name text,
  role text not null check (role in ('patron', 'salarie'))
);

create index if not exists idx_users_role on public.users (role);

-- ---------------------------------------------------------------------------
-- Laveries
-- ---------------------------------------------------------------------------
create table if not exists public.laveries (
  id uuid primary key default gen_random_uuid(),
  nom text not null,
  adresse text not null,
  code_postal text not null,
  ville text not null,
  telephone text,
  email text,
  latitude double precision,
  longitude double precision,
  photo_principale text,
  created_at timestamptz not null default now()
);

create index if not exists idx_laveries_nom on public.laveries (nom, ville);

-- ---------------------------------------------------------------------------
-- Interventions planifiées (planning / tournée)
-- ---------------------------------------------------------------------------
create table if not exists public.interventions (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.users (id) on delete cascade,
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

-- ---------------------------------------------------------------------------
-- Historique (interventions clôturées depuis la tournée)
-- ---------------------------------------------------------------------------
create table if not exists public.historique (
  id bigint generated always as identity primary key,
  laverie_id uuid not null references public.laveries (id) on delete cascade,
  technicien_nom text not null,
  date_intervention timestamptz not null,
  motif text not null,
  description text not null default '',
  pieces_changees text,
  compte_rendu text not null,
  photos jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_historique_laverie_id on public.historique (laverie_id);
create index if not exists idx_historique_date on public.historique (date_intervention desc);

-- ---------------------------------------------------------------------------
-- Commandes (articles en jsonb)
-- ---------------------------------------------------------------------------
create table if not exists public.commandes (
  id uuid primary key default gen_random_uuid(),
  laverie_id uuid not null references public.laveries (id) on delete cascade,
  statut text not null,
  date_commande timestamptz not null default now(),
  date_livraison_prevue timestamptz,
  notes text,
  articles jsonb not null default '[]'::jsonb
);

create index if not exists idx_commandes_laverie_id on public.commandes (laverie_id);
create index if not exists idx_commandes_date on public.commandes (date_commande desc);

-- ---------------------------------------------------------------------------
-- Prospection
-- ---------------------------------------------------------------------------
create table if not exists public.prospects (
  id bigint generated always as identity primary key,
  titre text not null,
  adresse text not null,
  telephone text,
  email text,
  latitude double precision,
  longitude double precision,
  etat text not null,
  notes text,
  infos_generales text
);

create index if not exists idx_prospects_etat on public.prospects (etat);

-- ---------------------------------------------------------------------------
-- Photos secondaires (fiche laverie ajoutée depuis le CRM)
-- ---------------------------------------------------------------------------
create table if not exists public.photos_laverie (
  id bigint generated always as identity primary key,
  laverie_id uuid not null references public.laveries (id) on delete cascade,
  url text not null,
  est_principale boolean not null default false,
  created_at timestamptz default now()
);

create index if not exists idx_photos_laverie_laverie_id on public.photos_laverie (laverie_id);

-- ---------------------------------------------------------------------------
-- Réparation si une table a été créée avec bigint au lieu d’uuid (erreur 42804)
-- À exécuter seulement si besoin, puis relancer la section correspondante ci-dessus.
-- ---------------------------------------------------------------------------
-- drop table if exists public.photos_laverie cascade;
-- puis relancer le bloc "Photos secondaires" uniquement.
