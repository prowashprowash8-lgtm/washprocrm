import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_WASHPRO_URL || '';
const supabaseKey = process.env.NEXT_PUBLIC_WASHPRO_ANON_KEY || '';

export const supabaseWashPro = createClient(supabaseUrl, supabaseKey);