import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL!;
const supabasePublishableKey = process.env.SUPABASE_PUBLISHABLE_KEY!;
const supabaseSecretKey = process.env.SUPABASE_SECRET_KEY!;

if (!supabaseUrl || !supabaseSecretKey) {
  throw new Error('Faltan SUPABASE_URL o SUPABASE_SECRET_KEY en el .env');
}

const serverAuthOptions = {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
};

/**
 * Cliente administrativo de Supabase para operaciones de servidor.
 */
export const supabase = createClient(supabaseUrl, supabaseSecretKey, serverAuthOptions);

/**
 * Crea un cliente efímero con publishable key para flujos de sign-in y refresh de sesión.
 */
export function createPublicSupabaseClient() {
  if (!supabasePublishableKey) {
    throw new Error('Falta SUPABASE_PUBLISHABLE_KEY en el .env');
  }
  return createClient(supabaseUrl, supabasePublishableKey, serverAuthOptions);
}
