import { createBrowserClient } from '@supabase/ssr';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const hasSupabaseEnv = Boolean(supabaseUrl && supabaseKey);

if (!hasSupabaseEnv) {
  console.warn(
    '[supabase] Variables manquantes. Le build continue avec un client fallback.'
  );
}

// On utilise createBrowserClient pour gérer les cookies automatiquement
export const supabase = createBrowserClient(
  supabaseUrl ?? 'http://localhost:54321',
  supabaseKey ?? 'public-anon-key'
);

/**
 * Fonctions utilitaires pour le stockage (Storage)
 */

export async function uploadLaveriePhoto(file: File, laverieId: string): Promise<string> {
  const fileExt = file.name.split('.').pop();
  const fileName = `${laverieId}/${Date.now()}.${fileExt}`;
  
  const { error } = await supabase.storage
    .from('laveries-photos')
    .upload(fileName, file);

  if (error) throw error;

  const { data } = supabase.storage
    .from('laveries-photos')
    .getPublicUrl(fileName);

  return data.publicUrl;
}

export async function deleteLaveriePhoto(photoUrl: string): Promise<void> {
  // On récupère le chemin après le nom du bucket
  const path = photoUrl.split('/laveries-photos/')[1];
  if (!path) return;

  const { error } = await supabase.storage
    .from('laveries-photos')
    .remove([path]);

  if (error) throw error;
}