import { expect, test } from './fixtures';
import type { Page } from '@playwright/test';
import {
  CODIGO_INEXISTENTE, CODIGO_REEMPLAZADO, CODIGO_VENCIDO, CODIGO_VERSION_VIGENTE, CODIGO_VIGENTE,
  MENSAJE_WHATSAPP, TEXTO_ALTERADO, TEXTO_OFICIAL,
} from './datos';

const resultado = (page: Page) => page.locator('[data-resultado]');

async function verificar(page: Page, codigo: string, texto?: string) {
  await page.goto('/verificar');
  await page.getByLabel('Código de verificación').fill(codigo);
  if (texto) await page.getByLabel(/Texto del mensaje recibido/).fill(texto);
  await page.getByRole('button', { name: 'Verificar comunicado' }).click();
  await expect(resultado(page)).toBeVisible();
}

test.describe('Portal ciudadano (HU-01, HU-02, HU-03, HU-04, HU-05, HU-11)', () => {
  test('E2E-01 · la portada muestra comunicados vigentes y el verificador', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Compruébalo aquí');
    await expect(page.getByRole('heading', { name: 'Comunicados oficiales vigentes' })).toBeVisible();
    const tarjetas = page.locator('article');
    await expect(tarjetas.first()).toBeVisible();
    await expect(tarjetas.filter({ hasText: /Retirado|Vencido|Reemplazado/ })).toHaveCount(0);
    await expect(page.getByText('Entorno de demostración académica')).toBeVisible();
  });

  test('E2E-02 · código válido sin texto → REGISTRO OFICIAL ENCONTRADO', async ({ page }) => {
    await verificar(page, CODIGO_VIGENTE.toLowerCase().replace(/-/g, ' '));
    await expect(resultado(page)).toHaveAttribute('data-resultado', 'REGISTRO_OFICIAL_ENCONTRADO');
    await expect(resultado(page)).toContainText('NO confirma que el mensaje que recibiste sea idéntico');
  });

  test('E2E-03 · texto idéntico → COMUNICADO VERIFICADO', async ({ page }) => {
    await verificar(page, CODIGO_VIGENTE, TEXTO_OFICIAL);
    await expect(resultado(page)).toHaveAttribute('data-resultado', 'COMUNICADO_VERIFICADO');
  });

  test('E2E-04 · mensaje de WhatsApp completo pegado, sin escribir el código → VERIFICADO', async ({ page }) => {
    await page.goto('/verificar');
    await page.getByRole('tab', { name: /Solo tengo el texto/ }).click();
    await page.getByLabel('Texto del mensaje recibido').fill(MENSAJE_WHATSAPP);
    await page.getByRole('button', { name: 'Buscar en el registro' }).click();
    await expect(resultado(page)).toHaveAttribute('data-resultado', 'COMUNICADO_VERIFICADO');
    await expect(page.getByText(`Encontramos el código ${CODIGO_VIGENTE}`)).toBeVisible();
  });

  test('E2E-05 · texto alterado → DISCREPANCIA y muestra el original', async ({ page }) => {
    await verificar(page, CODIGO_VIGENTE, TEXTO_ALTERADO);
    await expect(resultado(page)).toHaveAttribute('data-resultado', 'DISCREPANCIA_DETECTADA');
    await expect(resultado(page)).toContainText('No realices pagos');
    await expect(resultado(page)).toContainText('Texto oficial registrado');
  });

  test('E2E-06 · código inexistente → NO REGISTRADO (sin acusar de phishing)', async ({ page }) => {
    await verificar(page, CODIGO_INEXISTENTE);
    await expect(resultado(page)).toHaveAttribute('data-resultado', 'COMUNICADO_NO_REGISTRADO');
    await expect(resultado(page)).toContainText('no significa necesariamente que sea fraudulento');
  });

  test('E2E-07 · comunicado vencido → NO VIGENTE', async ({ page }) => {
    await verificar(page, CODIGO_VENCIDO);
    await expect(resultado(page)).toHaveAttribute('data-resultado', 'COMUNICADO_NO_VIGENTE');
    await expect(resultado(page)).toContainText('Su periodo de vigencia terminó');
  });

  test('E2E-08 · formato inválido: se valida antes de consultar', async ({ page }) => {
    await page.goto('/verificar');
    await page.getByLabel('Código de verificación').fill("' OR 1=1 --");
    await page.getByRole('button', { name: 'Verificar comunicado' }).click();
    await expect(page.getByRole('alert')).toContainText('MS-XXXX-XXXX-XXXX');
  });

  test('E2E-09 · registro: búsqueda y filtro de vigencia en el servidor', async ({ page }) => {
    await page.goto('/registro?q=predial&vigencia=vigentes');
    const tarjetas = page.locator('article');
    await expect(tarjetas).toHaveCount(1);
    await expect(tarjetas.first()).toContainText('(actualizado)');
    await page.goto('/registro?vigencia=no_vigentes');
    await expect(page.locator('article').first()).toBeVisible();
    await expect(page.locator('article').filter({ hasText: 'Vigente' }).filter({ hasNotText: /Retirado|Vencido|Reemplazado/ })).toHaveCount(0);
  });

  test('E2E-10 · detalle de un comunicado reemplazado: aviso, versión vigente y QR', async ({ page }) => {
    await page.goto(`/c/${CODIGO_REEMPLAZADO}`);
    await expect(page.getByRole('alert')).toContainText('no está vigente');
    await page.getByRole('link', { name: CODIGO_VERSION_VIGENTE }).click();
    await expect(page).toHaveURL(new RegExp(`/c/${CODIGO_VERSION_VIGENTE}$`));
    await expect(page.locator('svg[role="img"] title', { hasText: 'Código QR' })).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Copiar enlace oficial' })).toBeVisible();
  });

  test('E2E-11 · centro de prevención y página 404', async ({ page }) => {
    await page.goto('/prevencion');
    await expect(page.getByRole('heading', { name: 'Centro de prevención del phishing' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2 })).toHaveCount(6);
    await page.goto('/ruta-inexistente');
    await expect(page.getByRole('heading', { name: 'Página no encontrada' })).toBeVisible();
  });
});
