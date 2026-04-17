import { NextRequest } from 'next/server';

/** Secrets acceptés (webhook / Edge Function board) — aligné avec les vars Vercel courantes. */
function acceptedSyncSecrets(): string[] {
  return [
    process.env.WASHPRO_BOARD_SYNC_SECRET,
    process.env.CRM_API_KEY,
    process.env.WASHPRO_API_KEY,
  ].filter((s): s is string => Boolean(s?.length));
}

/**
 * Auth machine-à-machine : board Supabase (webhook / Edge Function) → API CRM.
 * En-tête : `Authorization: Bearer <clé>` ou `x-washpro-sync-key`.
 * La clé doit correspondre à l’une des variables : CRM_API_KEY, WASHPRO_API_KEY ou WASHPRO_BOARD_SYNC_SECRET.
 */
export function isWashproApiAuthorized(req: NextRequest): boolean {
  const secrets = acceptedSyncSecrets();
  if (secrets.length === 0) return false;

  const auth = req.headers.get('authorization');
  const bearer = auth?.startsWith('Bearer ') ? auth.slice(7).trim() : null;
  const headerKey = req.headers.get('x-washpro-sync-key')?.trim();
  const token = bearer ?? headerKey ?? '';
  if (!token) return false;

  return secrets.includes(token);
}
