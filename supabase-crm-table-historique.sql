-- Table seule : historique (interventions clôturées depuis la tournée CRM)
-- Exécuter sur le projet où existe déjà public.laveries avec id uuid.
--
-- Si erreur FK : vérifie le type de laveries.id (Table Editor → laveries → colonne id).
--   - Si c'est uuid → ce script est le bon.
--   - Si c'est bigint / int → remplace uuid par bigint sur laverie_id ci-dessous.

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
