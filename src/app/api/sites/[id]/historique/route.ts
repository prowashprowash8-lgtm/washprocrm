import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseAdmin } from '@/lib/supabaseAdmin';
import { isWashproApiAuthorized } from '@/lib/washproApiAuth';

/** CORS : le board (Vite) appelle cette route depuis le navigateur avec Bearer CRM_API_KEY. */
const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type, x-washpro-sync-key',
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: corsHeaders });
}

/**
 * Historique brut des interventions clôturées pour une laverie CRM (`laverie_id` = id dans `laveries`).
 * Auth : même clé que les autres routes machine-à-machine (CRM_API_KEY, etc.).
 */
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!isWashproApiAuthorized(req)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401, headers: corsHeaders });
  }

  const { id } = await context.params;
  const siteId = String(id ?? '').trim();
  if (!siteId) {
    return NextResponse.json({ error: 'invalid_id' }, { status: 400, headers: corsHeaders });
  }

  const supabase = createSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ error: 'server_misconfigured' }, { status: 500, headers: corsHeaders });
  }

  const { data, error } = await supabase
    .from('historique')
    .select('*')
    .eq('laverie_id', siteId)
    .order('date_intervention', { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500, headers: corsHeaders });
  }

  return NextResponse.json({ rows: data ?? [] }, { headers: corsHeaders });
}
