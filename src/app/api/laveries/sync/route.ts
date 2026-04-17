import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { createSupabaseAdmin } from '@/lib/supabaseAdmin';
import { createBoardSupabaseAdmin } from '@/lib/boardSupabaseAdmin';
import { mapBoardAddressToLaverieFields } from '@/lib/boardLaverieMapping';
import { isCrmAuthSkipped } from '@/lib/crmSkipAuth';
import type { CookieOptions } from '@supabase/ssr';
import type { User } from '@supabase/supabase-js';

type LaverieRow = Record<string, unknown>;

function isMissingRelationError(message: string, code?: string): boolean {
  const m = message.toLowerCase();
  return (
    code === '42P01' ||
    m.includes('does not exist') ||
    m.includes('relation') ||
    m.includes('schema cache') ||
    m.includes('could not find the table')
  );
}

function hasBoardEnv(): boolean {
  return Boolean(
    process.env.WASHPRO_BOARD_SUPABASE_URL?.trim() && process.env.WASHPRO_BOARD_SERVICE_ROLE_KEY?.trim()
  );
}

function hintEmplacementsReadError(message: string, code?: string): string {
  const m = message.toLowerCase();
  if (m.includes('jwt') || m.includes('invalid api key') || m.includes('invalid')) {
    return 'La clé `WASHPRO_BOARD_SERVICE_ROLE_KEY` doit être la clé « service_role » du **même** projet Supabase que `WASHPRO_BOARD_SUPABASE_URL` (projet BOARD). Ne pas réutiliser la clé du CRM si le board est un autre projet.';
  }
  if (
    m.includes('schema cache') ||
    m.includes('could not find the table') ||
    m.includes('does not exist') ||
    m.includes('relation') ||
    code === '42P01'
  ) {
    return (
      'Sur CE projet Supabase, il n’y a pas de table `emplacements` (c’est la base du **board**, pas celle du CRM). ' +
      'Ouvre le fichier `.env` du **projet washprobox-board** : copie `VITE_SUPABASE_URL` dans `WASHPRO_BOARD_SUPABASE_URL` du CRM, ' +
      'et la clé **service_role** du **même** projet (board) dans `WASHPRO_BOARD_SERVICE_ROLE_KEY`. ' +
      'Si les deux sont identiques à `NEXT_PUBLIC_SUPABASE_URL` / CRM, alors board et CRM utilisent le même projet : dans Table Editor, la table doit s’appeler `emplacements` ; sinon tu pointes sur le mauvais projet.'
    );
  }
  return 'Vérifie dans Supabase (projet BOARD) : Settings → API → Project URL + service_role secret. Redémarre `npm run dev` après modification du `.env.local`.';
}

async function getSessionUserFromCookies() {
  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            /* lecture seule dans certaines routes */
          }
        },
      },
    }
  );
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
}

/**
 * Cookies (SSR) ou en-tête Authorization: Bearer &lt;access_token&gt; (session navigateur).
 * Sans ça, la synchro échoue souvent en 401 alors que l’utilisateur est connecté côté client
 * (session en mémoire mais cookies mal propagés / domaine / Safari).
 */
async function getAuthenticatedUser(request: NextRequest): Promise<User | null> {
  const fromCookies = await getSessionUserFromCookies();
  if (fromCookies) return fromCookies;

  const auth = request.headers.get('authorization');
  const token = auth?.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token) return null;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return null;

  const supabase = createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser(token);
  if (error || !user) return null;
  return user;
}

/**
 * Synchronise les emplacements du board vers la table CRM `laveries`
 * (via `crm_laverie_links`), puis renvoie la liste à jour.
 */
export async function POST(request: NextRequest) {
  const user = await getAuthenticatedUser(request);
  if (!user && !isCrmAuthSkipped()) {
    return NextResponse.json(
      {
        error: 'unauthorized',
        hint:
          'Session Supabase absente (cookies). La page Laveries appelle POST /api/laveries/sync : il faut une vraie connexion (signInWithPassword) pour que les cookies soient envoyés. ' +
          'Déconnecte-toi, reconnecte-toi, ou mets NEXT_PUBLIC_CRM_SKIP_AUTH=true en local uniquement.',
      },
      { status: 401 }
    );
  }

  const admin = createSupabaseAdmin();
  if (!admin) {
    return NextResponse.json(
      { error: 'server_misconfigured', hint: 'SUPABASE_SERVICE_ROLE_KEY ou NEXT_PUBLIC_SUPABASE_URL manquant côté serveur.' },
      { status: 500 }
    );
  }

  const boardAdmin = createBoardSupabaseAdmin();
  if (!boardAdmin) {
    const { data, error } = await admin
      .from('laveries')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({
      laveries: (data ?? []) as LaverieRow[],
      syncedFromBoard: 0,
      boardSkipped: true,
      boardSkippedReason: hasBoardEnv()
        ? 'Client board invalide (vérifie WASHPRO_BOARD_SUPABASE_URL et WASHPRO_BOARD_SERVICE_ROLE_KEY).'
        : 'Variables board manquantes : WASHPRO_BOARD_SUPABASE_URL et WASHPRO_BOARD_SERVICE_ROLE_KEY.',
    });
  }

  const { data: emplacements, error: empErr } = await boardAdmin
    .from('emplacements')
    .select('id, name, address')
    .order('name');

  if (empErr) {
    let boardHost = '';
    try {
      const u = process.env.WASHPRO_BOARD_SUPABASE_URL?.trim() ?? '';
      if (u) boardHost = new URL(u.startsWith('http') ? u : `https://${u}`).hostname;
    } catch {
      boardHost = '';
    }
    return NextResponse.json(
      {
        error: empErr.message,
        code: empErr.code,
        hint: hintEmplacementsReadError(empErr.message, empErr.code),
        boardHost: boardHost || undefined,
      },
      { status: 500 }
    );
  }

  const { data: links, error: linkReadErr } = await boardAdmin
    .from('crm_laverie_links')
    .select('emplacement_id, crm_site_id');

  const linksUnavailable = Boolean(linkReadErr);
  const canWriteLinks = !linksUnavailable;
  const linksWarning =
    linksUnavailable && isMissingRelationError(linkReadErr?.message ?? '', linkReadErr?.code)
      ? 'Table `crm_laverie_links` absente : import effectué sans table de liaison (anti-doublon basé sur nom+adresse).'
      : linksUnavailable
        ? `Lecture crm_laverie_links impossible: ${linkReadErr?.message}`
        : null;

  const linked = new Map<string, string>(
    ((links ?? []) as { emplacement_id: string; crm_site_id: string }[]).map((l) => [
      l.emplacement_id,
      String(l.crm_site_id),
    ])
  );

  let syncedFromBoard = 0;
  const syncWarnings: string[] = [];
  if (linksWarning) syncWarnings.push(linksWarning);

  const { data: existingLaveries, error: existingErr } = await admin
    .from('laveries')
    .select('id, nom, adresse');
  if (existingErr) {
    return NextResponse.json({ error: existingErr.message }, { status: 500 });
  }
  const existingByNameAddress = new Set(
    (existingLaveries ?? []).map((l) => `${String(l.nom ?? '').trim().toLowerCase()}|${String(l.adresse ?? '').trim().toLowerCase()}`)
  );

  for (const emp of emplacements ?? []) {
    const eid = String(emp.id);
    if (linked.has(eid)) continue;

    const { adresse, code_postal, ville } = mapBoardAddressToLaverieFields(emp.address);
    const dedupeKey = `${String(emp.name ?? '').trim().toLowerCase()}|${String(adresse ?? '').trim().toLowerCase()}`;
    if (existingByNameAddress.has(dedupeKey)) {
      continue;
    }

    const { data: inserted, error: insErr } = await admin
      .from('laveries')
      .insert({
        nom: emp.name,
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
      syncWarnings.push(`Laverie non créée pour "${emp.name}": ${insErr.message}`);
      continue;
    }

    const crmSiteId = String(inserted.id);

    if (canWriteLinks) {
      const { error: upErr } = await boardAdmin.from('crm_laverie_links').upsert(
        {
          emplacement_id: eid,
          crm_site_id: crmSiteId,
          sync_status: 'synced',
          synced_at: new Date().toISOString(),
          last_error: null,
        },
        { onConflict: 'emplacement_id' }
      );

      if (upErr) {
        syncWarnings.push(`Lien CRM pour "${emp.name}": ${upErr.message}`);
        await admin.from('laveries').delete().eq('id', inserted.id);
        continue;
      }
    }

    linked.set(eid, crmSiteId);
    existingByNameAddress.add(dedupeKey);
    syncedFromBoard += 1;
  }

  const { data: laveries, error: listErr } = await admin
    .from('laveries')
    .select('*')
    .order('created_at', { ascending: false });

  if (listErr) {
    return NextResponse.json({ error: listErr.message }, { status: 500 });
  }

  return NextResponse.json({
    laveries: (laveries ?? []) as LaverieRow[],
    syncedFromBoard,
    emplacementsOnBoard: (emplacements ?? []).length,
    syncWarnings: syncWarnings.length ? syncWarnings : undefined,
  });
}

/** GET : vérifie que la route est bien déployée (ouvre `/api/laveries/sync` dans le navigateur). */
export async function GET() {
  return NextResponse.json({
    ok: true,
    message: 'Route active. La synchro des laveries utilise POST depuis la page Laveries.',
    path: '/api/laveries/sync',
  });
}
