import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

let client: SupabaseClient | null = null;

if (supabaseUrl && supabaseAnonKey) {
  try {
    const isWidget = window.location.search.includes('mode=widget');
    const authOptions: any = {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: !isWidget
    };
    
    // Only set a custom storage key if we are in widget mode to avoid session conflicts
    if (isWidget) {
      authOptions.storageKey = 'sb-widget-token';
    }

    client = createClient(supabaseUrl, supabaseAnonKey, {
      auth: authOptions
    });
  } catch (err) {
    console.error('Failed to initialize Supabase client:', err);
  }
} else {
  console.warn('Supabase credentials (VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY) are missing. Auth features will be disabled.');
}

export const supabase = client as SupabaseClient;
