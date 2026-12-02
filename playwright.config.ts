import { defineConfig, devices } from '@playwright/test';

/**
 * Pruebas de punta a punta (E2E) del portal ciudadano.
 * - Por defecto contra producción; E2E_URL permite apuntar a otro entorno
 *   (p. ej. E2E_URL=http://localhost:4173 tras `npm run build && npm run preview`).
 * - Usa el Microsoft Edge instalado en el equipo (canal "msedge"): no
 *   descarga navegadores adicionales.
 * - Un solo trabajador: el verificador público limita a 20 consultas/minuto.
 */
const URL_BASE = process.env.E2E_URL ?? 'https://municipioseguro.vercel.app';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { outputFolder: 'playwright-report', open: 'never' }]],
  use: {
    baseURL: URL_BASE,
    channel: 'msedge',
    locale: 'es-PE',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'escritorio', use: { ...devices['Desktop Edge'], channel: 'msedge' } },
    { name: 'movil', use: { ...devices['Pixel 7'], channel: 'msedge' } },
  ],
});
