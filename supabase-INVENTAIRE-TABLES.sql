-- =============================================================================
-- INVENTAIRE : tables attendues par les apps (déduit du code, pas de la BDD).
-- Je ne peux pas « voir » ton Supabase ; exécute la requête en bas pour comparer.
-- =============================================================================
--
-- CRM (washprocrm) — schéma public
--   users                 Connexion / rôle (id = auth.users)
--   laveries              Fiches laveries
--   interventions         Planning / tournée (non terminées)
--   historique            Interventions clôturées
--   commandes             Commandes pièces
--   prospects             Prospection
--   photos_laverie        Photos secondaires (hors Storage)
--
-- Board + CRM sur le MÊME projet (synchro laveries)
--   emplacements          Laveries côté board (nom, adresse…)
--   crm_laverie_links     Lien emplacement_id → crm_site_id (id laverie)
--
-- Board (washprobox-board) — même schéma public si une seule base
--   machines
--   profiles              Profils utilisateurs (souvent liés auth)
--   transactions
--   machine_commands
--   board_account_roles
--   board_account_emplacements
--   refund_requests
--   promo_codes
--   missions
--   mission_emplacements
--   mission_submissions
--
-- Ce ne sont PAS des tables Postgres (Storage Supabase) :
--   bucket « laveries-photos »  — photos laveries CRM
--
-- Fonctions RPC utilisées par le board (ex.) :
--   get_all_transactions
--
-- =============================================================================
-- Vérification : quelles tables manquent dans public ?
-- =============================================================================

with expected (name) as (
  values
    -- CRM
    ('users'),
    ('laveries'),
    ('interventions'),
    ('historique'),
    ('commandes'),
    ('prospects'),
    ('photos_laverie'),
    -- lien board / CRM
    ('emplacements'),
    ('crm_laverie_links'),
    -- board
    ('machines'),
    ('profiles'),
    ('transactions'),
    ('machine_commands'),
    ('board_account_roles'),
    ('board_account_emplacements'),
    ('refund_requests'),
    ('promo_codes'),
    ('missions'),
    ('mission_emplacements'),
    ('mission_submissions')
)
select
  e.name as table_name,
  case when t.table_name is not null then 'oui' else 'MANQUANT' end as presente_dans_public
from expected e
left join information_schema.tables t
  on t.table_schema = 'public'
  and t.table_name = e.name
order by presente_dans_public desc, e.name;
