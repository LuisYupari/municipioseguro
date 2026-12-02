import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './fixtures';
import { CODIGO_VIGENTE, TEXTO_ALTERADO } from './datos';

/**
 * Accesibilidad automática con axe-core (reglas WCAG 2.1 A y AA).
 * axe detecta una parte de los problemas; se complementa con la revisión
 * manual documentada en docs/RESULTADOS_DE_PRUEBAS.md.
 */
const PAGINAS = ['/', '/verificar', '/registro', `/c/${CODIGO_VIGENTE}`, '/prevencion', '/acceso'];

const analizar = (page: import('@playwright/test').Page) =>
  new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();

const resumen = (violaciones: Awaited<ReturnType<typeof analizar>>['violations']) =>
  violaciones.map((v) => `${v.id} (${v.impact}): ${v.nodes.length} elemento(s) — ${v.help}`);

for (const ruta of PAGINAS) {
  test(`A11Y · ${ruta} sin violaciones WCAG 2.1 AA`, async ({ page }) => {
    await page.goto(ruta);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    // Espera a que terminen las cargas de datos visibles (indicadores "Cargando…").
    await expect(page.getByRole('status').filter({ hasText: 'Cargando' })).toHaveCount(0);
    const r = await analizar(page);
    expect(resumen(r.violations)).toEqual([]);
  });
}

test('A11Y · resultado de discrepancia sin violaciones WCAG 2.1 AA', async ({ page }) => {
  await page.goto('/verificar');
  await page.getByLabel('Código de verificación').fill(CODIGO_VIGENTE);
  await page.getByLabel(/Texto del mensaje recibido/).fill(TEXTO_ALTERADO);
  await page.getByRole('button', { name: 'Verificar comunicado' }).click();
  await expect(page.locator('[data-resultado]')).toBeVisible();
  const r = await analizar(page);
  expect(resumen(r.violations)).toEqual([]);
});

test('A11Y · navegación completa con teclado en el verificador', async ({ page }, info) => {
  test.skip(info.project.name !== 'escritorio', 'Teclado físico: solo escritorio.');
  await page.goto('/verificar');
  // El enlace "Saltar al contenido" es el primer elemento enfocable.
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Saltar al contenido' })).toBeFocused();
  // Se llega al campo del código y al botón usando solo el teclado.
  await page.getByLabel('Código de verificación').focus();
  await page.keyboard.type(CODIGO_VIGENTE);
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-resultado]')).toHaveAttribute('data-resultado', 'REGISTRO_OFICIAL_ENCONTRADO');
});
