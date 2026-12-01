import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { readPublicEnv } from './env';

/**
 * Cliente único de Supabase para el navegador.
 * Usa exclusivamente la clave publicable; la autorización real la imponen
 * las políticas RLS y las funciones del servidor.
 */
const envResult = readPublicEnv();

export const supabaseConfigError: string[] | null = envResult.ok ? null : envResult.missing;

export const supabase: SupabaseClient | null = envResult.ok
  ? createClient(envResult.env.supabaseUrl, envResult.env.supabasePublishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce',
      },
    })
  : null;

/** Devuelve el cliente o lanza un error comprensible si falta configuración. */
export function getSupabase(): SupabaseClient {
  if (!supabase) {
    throw new Error(
      'La aplicación no está conectada a la base de datos. Falta configurar: ' +
        (supabaseConfigError ?? []).join(', '),
    );
  }
  return supabase;
}
