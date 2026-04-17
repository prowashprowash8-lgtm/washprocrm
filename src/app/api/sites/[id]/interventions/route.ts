import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseAdmin } from '@/lib/supabaseAdmin';
import { isWashproApiAuthorized } from '@/lib/washproApiAuth';

type HistoriqueRow = {
  id: number;
  laverie_id: string;
  technicien_nom: string;
  date_intervention: string;
  motif: string;
  description: string;
  pieces_changees: string | null;
  compte_rendu: string;
  photos: string[] | null;
  created_at: string;
};

type InterventionRow = {
  id: number;
  user_id: string;
  laverie_id: string;
  laverie_name: string;
  laverie_ville: string;
  motif: string;
  description: string;
  date: string;
  statut: string;
  created_at: string;
};

function toBoardRow(
  kind: 'historique' | 'planifiee',
  row: HistoriqueRow | InterventionRow
): Record<string, unknown> {
  if (kind === 'historique') {
    const h = row as HistoriqueRow;
    const title = [h.motif, h.technicien_nom].filter(Boolean).join(' — ') || h.description?.slice(0, 120) || 'Intervention';
    return {
      id: `hist-${h.id}`,
      source: 'historique',
      title,
      name: title,
      statut: 'clôturé',
      status: 'clôturé',
      state: 'clôturé',
      date: h.date_intervention,
      created_at: h.date_intervention,
      completed_at: h.date_intervention,
      technicien_nom: h.technicien_nom,
      motif: h.motif,
      description: h.description,
      compte_rendu: h.compte_rendu,
    };
  }
  const p = row as InterventionRow;
  const title =
    [p.motif, p.laverie_name].filter(Boolean).join(' — ') || p.description?.slice(0, 120) || 'Intervention planifiée';
  return {
    id: `plan-${p.id}`,
    source: 'planifiee',
    title,
    name: title,
    statut: p.statut,
    status: p.statut,
    state: p.statut,
    date: p.date,
    created_at: p.created_at,
    motif: p.motif,
    description: p.description,
  };
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!isWashproApiAuthorized(_req)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  const siteId = String(id ?? '').trim();
  if (!siteId) {
    return NextResponse.json({ error: 'invalid_id' }, { status: 400 });
  }

  const supabase = createSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ error: 'server_misconfigured' }, { status: 500 });
  }

  const { data: historique, error: errH } = await supabase
    .from('historique')
    .select('*')
    .eq('laverie_id', siteId)
    .order('date_intervention', { ascending: false });

  if (errH) {
    return NextResponse.json({ error: errH.message }, { status: 500 });
  }

  const { data: planned, error: errP } = await supabase
    .from('interventions')
    .select('*')
    .eq('laverie_id', siteId)
    .order('date', { ascending: false });

  if (errP) {
    return NextResponse.json({ error: errP.message }, { status: 500 });
  }

  const rows: Record<string, unknown>[] = [
    ...(historique ?? []).map((r) => toBoardRow('historique', r as HistoriqueRow)),
    ...(planned ?? []).map((r) => toBoardRow('planifiee', r as InterventionRow)),
  ];

  rows.sort((a, b) => {
    const da = new Date(String(a.date ?? a.created_at ?? 0)).getTime();
    const db = new Date(String(b.date ?? b.created_at ?? 0)).getTime();
    return db - da;
  });

  return NextResponse.json({ interventions: rows });
}
