-- Table public.commandes (onglet Commande du CRM).
--
-- Erreur typique si cette table n’existe pas : PGRST205 — Could not find the table
-- 'public.commandes' in the schema cache.
--
-- Prérequis : public.laveries existe et la colonne laveries.id est de type uuid
-- (comme dans supabase-crm-schema.sql). Si laveries.id est bigint, adapte laverie_id
-- avant de créer cette table.
--
-- Après exécution : attendre quelques secondes ou, si besoin, Dashboard → Settings → API
-- → « Reload schema » / recharger le schéma pour que PostgREST voie la nouvelle table.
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
