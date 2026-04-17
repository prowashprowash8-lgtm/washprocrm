import { createClient, SupabaseClient } from '@supabase/supabase-js';

function normalizeSupabaseUrl(u: string): string {
  return u.replace(/\/+$/, '');
}

/**
 * Client service_role pour lire `emplacements` et `crm_laverie_links`.
 *
 * 1) Si `WASHPRO_BOARD_SUPABASE_URL` + `WASHPRO_BOARD_SERVICE_ROLE_KEY` sont définis → projet board dédié.
 * 2) Sinon → même URL + `SUPABASE_SERVICE_ROLE_KEY` que le CRM (board et CRM sur le même projet Supabase).
 *    Sans ce repli, `/api/laveries/sync` ne lit jamais `emplacements` tant que les variables WASHPRO ne sont pas remplies.
 *
 * Si board et CRM sont sur deux projets distincts, il faut obligatoirement les variables WASHPRO_BOARD_*.
 */
export function createBoardSupabaseAdmin(): SupabaseClient | null {
  const rawBoardUrl = process.env.WASHPRO_BOARD_SUPABASE_URL?.trim() ?? '';
  const boardKey = process.env.WASHPRO_BOARD_SERVICE_ROLE_KEY?.trim() ?? '';
  const crmUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? '';
  const crmServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? '';

  let url = normalizeSupabaseUrl(rawBoardUrl);
  let key = boardKey;

  if (!url || !key) {
    if (!crmUrl || !crmServiceKey) return null;
    url = normalizeSupabaseUrl(crmUrl);
    key = crmServiceKey;
  }

  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
