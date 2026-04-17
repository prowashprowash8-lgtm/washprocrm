/**
 * Mode développement : accès au CRM sans session Supabase.
 * Active avec NEXT_PUBLIC_CRM_SKIP_AUTH=true dans .env.local — jamais en production.
 */
export function isCrmAuthSkipped(): boolean {
  return process.env.NEXT_PUBLIC_CRM_SKIP_AUTH === 'true';
}
