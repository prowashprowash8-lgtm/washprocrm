-- Ajoute un champ texte libre sur les laveries CRM.
-- A exécuter sur le projet Supabase du CRM.

alter table public.laveries
  add column if not exists infos_supplementaires text;
