-- UNIQUEMENT environnement local / staging avec NEXT_PUBLIC_CRM_SKIP_AUTH=true.
-- Sans session, PostgREST utilise le rôle anon : il faut des politiques explicites sur commandes.
-- Ne pas exécuter sur un CRM exposé publiquement sans authentification réelle.
-- ---------------------------------------------------------------------------

alter table if exists public.commandes enable row level security;

drop policy if exists "commandes_select_anon" on public.commandes;
drop policy if exists "commandes_insert_anon" on public.commandes;
drop policy if exists "commandes_update_anon" on public.commandes;
drop policy if exists "commandes_delete_anon" on public.commandes;

create policy "commandes_select_anon" on public.commandes for select to anon using (true);
create policy "commandes_insert_anon" on public.commandes for insert to anon with check (true);
create policy "commandes_update_anon" on public.commandes for update to anon using (true) with check (true);
create policy "commandes_delete_anon" on public.commandes for delete to anon using (true);
