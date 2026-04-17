import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import type { CookieOptions } from '@supabase/ssr';
import { createSupabaseAdmin } from '@/lib/supabaseAdmin';
import { isCrmAuthSkipped } from '@/lib/crmSkipAuth';

type Role = 'patron' | 'salarie';

async function getSessionUser() {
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
            cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            /* readonly in some contexts */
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

async function assertPatron() {
  const admin = createSupabaseAdmin();
  if (!admin) {
    return { error: NextResponse.json({ error: 'server_misconfigured' }, { status: 500 }) };
  }
  if (isCrmAuthSkipped()) return { admin };
  const user = await getSessionUser();
  if (!user) {
    return { error: NextResponse.json({ error: 'unauthorized' }, { status: 401 }) };
  }
  const { data, error } = await admin
    .from('crm_users')
    .select('role, is_active')
    .eq('id', user.id)
    .single();
  if (error) {
    return {
      error: NextResponse.json(
        { error: error.message, hint: 'Crée la table crm_users puis ajoute ton compte en role patron.' },
        { status: 500 }
      ),
    };
  }
  if (!data?.is_active || data.role !== 'patron') {
    return { error: NextResponse.json({ error: 'forbidden' }, { status: 403 }) };
  }
  return { admin };
}

export async function GET() {
  const checked = await assertPatron();
  if ('error' in checked) return checked.error;
  const { admin } = checked;
  const { data, error } = await admin
    .from('crm_users')
    .select('id, email, first_name, role, is_active, created_at')
    .order('created_at', { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ rows: data ?? [] });
}

export async function POST(req: NextRequest) {
  const checked = await assertPatron();
  if ('error' in checked) return checked.error;
  const { admin } = checked;

  const body = (await req.json().catch(() => ({}))) as {
    email?: string;
    password?: string;
    first_name?: string;
    role?: Role;
  };
  const email = String(body.email ?? '').trim().toLowerCase();
  const password = String(body.password ?? '').trim();
  const firstName = String(body.first_name ?? '').trim() || 'Utilisateur';
  const role: Role = body.role === 'salarie' ? 'salarie' : 'patron';

  if (!email || !password) {
    return NextResponse.json({ error: 'email_and_password_required' }, { status: 400 });
  }

  const { data: created, error: createErr } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { first_name: firstName },
  });
  if (createErr || !created.user) {
    return NextResponse.json({ error: createErr?.message ?? 'create_user_failed' }, { status: 400 });
  }

  const { error: upErr } = await admin.from('crm_users').upsert(
    {
      id: created.user.id,
      email,
      first_name: firstName,
      role,
      is_active: true,
    },
    { onConflict: 'id' }
  );
  if (upErr) {
    return NextResponse.json({ error: upErr.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true, id: created.user.id });
}

export async function PATCH(req: NextRequest) {
  const checked = await assertPatron();
  if ('error' in checked) return checked.error;
  const { admin } = checked;
  const body = (await req.json().catch(() => ({}))) as {
    id?: string;
    first_name?: string;
    role?: Role;
    is_active?: boolean;
  };
  const id = String(body.id ?? '').trim();
  if (!id) return NextResponse.json({ error: 'id_required' }, { status: 400 });

  const payload: Record<string, unknown> = {};
  if (typeof body.first_name === 'string') payload.first_name = body.first_name.trim() || 'Utilisateur';
  if (body.role === 'patron' || body.role === 'salarie') payload.role = body.role;
  if (typeof body.is_active === 'boolean') payload.is_active = body.is_active;

  const { error } = await admin.from('crm_users').update(payload).eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

