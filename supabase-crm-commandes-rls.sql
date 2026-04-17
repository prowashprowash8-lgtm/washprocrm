-- Politiques RLS pour public.commandes (onglet Commande du CRM).
-- À exécuter après la création de la table (voir supabase-crm-schema.sql).
--
-- Symptômes sans politiques alors que RLS est activé : erreur PostgREST du type
-- « permission denied for table commandes » ou « new row violates row-level security policy ».
--
-- Utilisateurs connectés (JWT role authenticated) : accès complet.
-- ---------------------------------------------------------------------------

alter table if exists public.commandes enable row level security;

drop policy if exists "commandes_select_authenticated" on public.commandes;
drop policy if exists "commandes_insert_authenticated" on public.commandes;
drop policy if exists "commandes_update_authenticated" on public.commandes;
drop policy if exists "commandes_delete_authenticated" on public.commandes;

create policy "commandes_select_authenticated"
  on public.commandes for select
  to authenticated
  using (true);

create policy "commandes_insert_authenticated"
  on public.commandes for insert
  to authenticated
  with check (true);

create policy "commandes_update_authenticated"
  on public.commandes for update
  to authenticated
  using (true)
  with check (true);

create policy "commandes_delete_authenticated"
  on public.commandes for delete
  to authenticated
  using (true);

-- ---------------------------------------------------------------------------
-- Mode dev : NEXT_PUBLIC_CRM_SKIP_AUTH=true (session absente → rôle anon).
-- Décommenter UNIQUEMENT en local / staging si besoin ; jamais si la clé anon
-- est exposée publiquement sans autre garde-fou.
-- ---------------------------------------------------------------------------
-- drop policy if exists "commandes_select_anon" on public.commandes;
-- drop policy if exists "commandes_insert_anon" on public.commandes;
-- drop policy if exists "commandes_update_anon" on public.commandes;
-- drop policy if exists "commandes_delete_anon" on public.commandes;
--
-- create policy "commandes_select_anon" on public.commandes for select to anon using (true);
-- create policy "commandes_insert_anon" on public.commandes for insert to anon with check (true);
-- create policy "commandes_update_anon" on public.commandes for update to anon using (true) with check (true);
-- create policy "commandes_delete_anon" on public.commandes for delete to anon using (true);
