import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseAdmin } from '@/lib/supabaseAdmin';
import { createBoardSupabaseAdmin } from '@/lib/boardSupabaseAdmin';
import { isWashproApiAuthorized } from '@/lib/washproApiAuth';
import { mapBoardAddressToLaverieFields } from '@/lib/boardLaverieMapping';

type BodyDirect = {
  emplacement_id?: string;
  name?: string;
  address?: string | null;
};

/** Payload envoyé par le webhook Supabase (Database Webhooks) */
type WebhookBody = {
  type?: string;
  table?: string;
  record?: { id?: string; name?: string; address?: string | null };
};

function parseBody(json: BodyDirect & WebhookBody): {
  emplacementId: string;
  name: string;
  address: string | null | undefined;
} | null {
  const emplacementId = String(
    json.emplacement_id ?? json.record?.id ?? ''
  ).trim();
  const name = String(json.name ?? json.record?.name ?? '').trim();
  const address = json.address ?? json.record?.address;
  if (!emplacementId || !name) return null;
  return { emplacementId, name, address };
}

export async function POST(req: NextRequest) {
  if (!isWashproApiAuthorized(req)) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  let json: BodyDirect & WebhookBody;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 });
  }

  const parsed = parseBody(json);
  if (!parsed) {
    return NextResponse.json(
      { error: 'missing_fields', hint: 'emplacement_id + name requis (ou record.id + record.name depuis un webhook)' },
      { status: 400 }
    );
  }

  const { emplacementId, name, address } = parsed;
  const { adresse, code_postal, ville } = mapBoardAddressToLaverieFields(address);

  const boardAdmin = createBoardSupabaseAdmin();
  if (boardAdmin) {
    const { data: existing } = await boardAdmin
      .from('crm_laverie_links')
      .select('crm_site_id')
      .eq('emplacement_id', emplacementId)
      .maybeSingle();
    if (existing?.crm_site_id) {
      return NextResponse.json({
        ok: true,
        crm_site_id: String(existing.crm_site_id),
        already_linked: true,
      });
    }
  }

  const supabase = createSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ error: 'server_misconfigured' }, { status: 500 });
  }

  const { data: inserted, error: insErr } = await supabase
    .from('laveries')
    .insert({
      nom: name,
      adresse,
      code_postal,
      ville,
      telephone: null,
      email: null,
      latitude: null,
      longitude: null,
    })
    .select('id')
    .single();

  if (insErr) {
    return NextResponse.json({ error: insErr.message }, { status: 500 });
  }

  const crmSiteId = String(inserted.id);

  if (boardAdmin) {
    const { error: upErr } = await boardAdmin.from('crm_laverie_links').upsert(
      {
        emplacement_id: emplacementId,
        crm_site_id: crmSiteId,
        sync_status: 'synced',
        synced_at: new Date().toISOString(),
        last_error: null,
      },
      { onConflict: 'emplacement_id' }
    );
    if (upErr) {
      return NextResponse.json(
        {
          ok: true,
          crm_site_id: crmSiteId,
          board_link_warning: upErr.message,
        },
        { status: 200 }
      );
    }
  }

  return NextResponse.json({
    ok: true,
    crm_site_id: crmSiteId,
    board_link_updated: Boolean(boardAdmin),
  });
}
