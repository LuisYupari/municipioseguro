import { test as base, expect } from '@playwright/test';

/**
 * Página de prueba aislada del entorno: solo se permiten solicitudes a los
 * dominios propios de la aplicación (sitio y Supabase). Cualquier otra —por
 * ejemplo, scripts que inyecta un antivirus que intercepta HTTPS— se bloquea.
 * Así las pruebas no dependen del equipo y además demuestran que la
 * aplicación no necesita servicios de terceros.
 */
const PERMITIDOS = [/\.vercel\.app$/, /\.supabase\.co$/, /^localhost$/, /^127\.0\.0\.1$/];
const permitido = (url: string) => {
  try {
    const { hostname, protocol } = new URL(url);
    return protocol === 'data:' || protocol === 'blob:' || PERMITIDOS.some((p) => p.test(hostname));
  } catch {
    return true;
  }
};

export const test = base.extend<{ erroresConsola: string[] }>({
  page: async ({ page }, usar) => {
    await page.route('**/*', (ruta) => (permitido(ruta.request().url()) ? ruta.continue() : ruta.abort()));
    await usar(page);
  },
  erroresConsola: async ({ page }, usar) => {
    const errores: string[] = [];
    page.on('console', (m) => {
      // Se ignoran los errores de solicitudes externas bloqueadas por la regla anterior.
      if (m.type() === 'error' && permitido(m.location().url || 'https://municipioseguro.vercel.app')) errores.push(m.text());
    });
    page.on('pageerror', (e) => errores.push(e.message));
    await usar(errores);
  },
});

export { expect };
