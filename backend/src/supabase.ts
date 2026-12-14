import { createClient } from '@supabase/supabase-js';

const url = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.');
const options = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
export const supabase = createClient(url, serviceKey, options);

export function createAuthClient() {
  const anonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !anonKey) throw new Error('Supabase public key is not configured.');
  return createClient(url, anonKey, options);
}
