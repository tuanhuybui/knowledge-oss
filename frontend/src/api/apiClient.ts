import { supabase } from '../lib/supabase';
import { withAppClientKey } from './appHeaders';
const BASE_URL = import.meta.env.DEV ? '' : (import.meta.env.VITE_API_URL || '');

export class ApiClient {
  static async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const headers: Record<string, string> = { ...options.headers as Record<string, string> };
    
    if (options.body && !(options.body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
    }

    if (supabase) {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.access_token) {
        headers['Authorization'] = `Bearer ${session.access_token}`;
      }
    }

    const res = await fetch(`${BASE_URL}${endpoint}`, {   // 👈 FIX Ở ĐÂY
      ...options,
      headers: withAppClientKey(headers)
    });

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(errorData.error || `Request failed with status ${res.status}`);
    }

    if (res.status === 204) return {} as T;
    
    return res.json();
  }
}
