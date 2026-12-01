import { describe, expect, it } from 'vitest';
import { readPublicEnv } from '@/lib/env';

const fakeJwt = (payload: object) =>
  `xx.${btoa(JSON.stringify(payload)).replace(/=+$/, '')}.yy`;

describe('readPublicEnv', () => {
  it('informa las variables faltantes', () => {
    const r = readPublicEnv({});
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.missing).toContain('VITE_SUPABASE_URL');
      expect(r.missing).toContain('VITE_SUPABASE_PUBLISHABLE_KEY');
    }
  });

  it('acepta una configuración pública válida y normaliza la URL', () => {
    const r = readPublicEnv({
      VITE_SUPABASE_URL: 'https://demo.supabase.co/',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_abc',
      VITE_SITE_URL: 'https://municipioseguro.vercel.app/',
    });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.env.supabaseUrl).toBe('https://demo.supabase.co');
      expect(r.env.siteUrl).toBe('https://municipioseguro.vercel.app');
    }
  });

  it('rechaza una clave secreta (sb_secret_) en el frontend', () => {
    const r = readPublicEnv({
      VITE_SUPABASE_URL: 'https://demo.supabase.co',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_abc',
    });
    expect(r.ok).toBe(false);
  });

  it('rechaza un JWT con rol service_role en el frontend', () => {
    const r = readPublicEnv({
      VITE_SUPABASE_URL: 'https://demo.supabase.co',
      VITE_SUPABASE_PUBLISHABLE_KEY: fakeJwt({ role: 'service_role' }),
    });
    expect(r.ok).toBe(false);
  });

  it('acepta un JWT anon legado', () => {
    const r = readPublicEnv({
      VITE_SUPABASE_URL: 'https://demo.supabase.co',
      VITE_SUPABASE_PUBLISHABLE_KEY: fakeJwt({ role: 'anon' }),
    });
    expect(r.ok).toBe(true);
  });
});
