/**
 * Cliente Supabase oficial (@supabase/supabase-js), criado de forma preguiçosa.
 *
 * Etapa 2: este módulo ainda NÃO é importado pela aplicação. Enquanto
 * VITE_SUPABASE_ENABLED não estiver a "true", getSupabaseClient() devolve null
 * e a app continua a usar apenas localStorage.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { resolveSupabaseConfig, type SupabaseConfigResult } from './config';

let cachedClient: SupabaseClient | null = null;
let cachedConfig: SupabaseConfigResult | null = null;

export function getSupabaseConfig(): SupabaseConfigResult {
  if (!cachedConfig) {
    cachedConfig = resolveSupabaseConfig({
      VITE_SUPABASE_URL: import.meta.env.VITE_SUPABASE_URL,
      VITE_SUPABASE_PUBLISHABLE_KEY: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
      VITE_SUPABASE_ENABLED: import.meta.env.VITE_SUPABASE_ENABLED,
    });
  }
  return cachedConfig;
}

export function isSupabaseReady(): boolean {
  return getSupabaseConfig().status === 'ready';
}

export function getSupabaseClient(): SupabaseClient | null {
  const config = getSupabaseConfig();
  if (config.status !== 'ready') return null;
  if (!cachedClient) {
    cachedClient = createClient(config.url, config.publishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce',
        // Chave própria para não colidir com as chaves radar_*_v1 existentes.
        storageKey: 'radar_supabase_auth',
      },
    });
  }
  return cachedClient;
}
