/**
 * Lectura y validación de variables de entorno públicas.
 *
 * IMPORTANTE (seguridad): todo lo que empieza con VITE_ se incrusta en el
 * JavaScript que descarga el navegador. Aquí SOLO deben existir valores aptos
 * para ser públicos: la URL del proyecto Supabase y su clave publicable (anon).
 * Nunca coloques la service_role key en una variable VITE_.
 */
export interface PublicEnv {
  supabaseUrl: string;
  supabasePublishableKey: string;
  siteUrl: string;
}

export type EnvResult = { ok: true; env: PublicEnv } | { ok: false; missing: string[] };

type RawEnv = Record<string, string | boolean | undefined>;

export function readPublicEnv(raw: RawEnv = import.meta.env): EnvResult {
  const url = typeof raw.VITE_SUPABASE_URL === 'string' ? raw.VITE_SUPABASE_URL.trim() : '';
  const key =
    typeof raw.VITE_SUPABASE_PUBLISHABLE_KEY === 'string'
      ? raw.VITE_SUPABASE_PUBLISHABLE_KEY.trim()
      : '';
  const site = typeof raw.VITE_SITE_URL === 'string' ? raw.VITE_SITE_URL.trim() : '';

  const missing: string[] = [];
  if (!url || !/^https?:\/\/.+/.test(url)) missing.push('VITE_SUPABASE_URL');
  if (!key) missing.push('VITE_SUPABASE_PUBLISHABLE_KEY');

  // Defensa: rechazar claves de servicio colocadas por error en el frontend.
  if (key.startsWith('sb_secret_') || looksLikeServiceRoleJwt(key)) {
    missing.push('VITE_SUPABASE_PUBLISHABLE_KEY (se detectó una clave secreta: no la uses en el frontend)');
  }

  if (missing.length > 0) return { ok: false, missing };

  const fallbackSite = typeof window !== 'undefined' ? window.location.origin : '';
  return {
    ok: true,
    env: {
      supabaseUrl: url.replace(/\/+$/, ''),
      supabasePublishableKey: key,
      siteUrl: (site || fallbackSite).replace(/\/+$/, ''),
    },
  };
}

function looksLikeServiceRoleJwt(key: string): boolean {
  const parts = key.split('.');
  if (parts.length !== 3 || !parts[1]) return false;
  try {
    const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/'))) as {
      role?: string;
    };
    return payload.role === 'service_role';
  } catch {
    return false;
  }
}
