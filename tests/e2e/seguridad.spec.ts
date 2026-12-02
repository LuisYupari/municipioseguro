import { expect, test } from './fixtures';

test.describe('Seguridad visible desde el navegador (HU-06, despliegue)', () => {
  test('E2E-20 · rutas del panel redirigen al acceso sin sesión', async ({ page }) => {
    for (const ruta of ['/panel', '/panel/usuarios', '/panel/auditoria', '/panel/cuenta']) {
      await page.goto(ruta);
      await expect(page).toHaveURL(/\/acceso$/);
      await expect(page.getByRole('heading', { name: 'Acceso institucional' })).toBeVisible();
    }
  });

  test('E2E-21 · credenciales inválidas: mensaje genérico', async ({ page }, info) => {
    test.skip(info.project.name !== 'escritorio', 'Una vez basta (Supabase Auth limita intentos).');
    await page.goto('/acceso');
    await page.getByLabel('Correo institucional').fill('nadie@municipioseguro.test');
    await page.getByLabel('Contraseña').fill('Incorrecta-12345');
    await page.getByRole('button', { name: 'Iniciar sesión' }).click();
    await expect(page.getByRole('alert')).toHaveText('Correo o contraseña incorrectos.');
  });

  test('E2E-22 · encabezados de seguridad del despliegue', async ({ request, baseURL }) => {
    test.skip(!baseURL?.startsWith('https://'), 'Solo aplica al despliegue en Vercel.');
    const r = await request.get('/');
    const h = r.headers();
    expect(h['content-security-policy']).toContain("script-src 'self'");
    expect(h['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(h['strict-transport-security']).toContain('max-age=');
    expect(h['x-frame-options']).toBe('DENY');
    expect(h['x-content-type-options']).toBe('nosniff');
    expect(h['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(h['permissions-policy']).toContain('camera=()');
  });

  test('E2E-23 · el contenido con HTML se muestra como texto (sin ejecutar scripts)', async ({ page }) => {
    let dialogo = false;
    page.on('dialog', async (d) => {
      dialogo = true;
      await d.dismiss();
    });
    await page.goto('/verificar');
    await page.getByRole('tab', { name: /Solo tengo el texto/ }).click();
    await page.getByLabel('Texto del mensaje recibido').fill('<img src=x onerror="alert(1)"><script>alert(2)</script>');
    await page.getByRole('button', { name: 'Buscar en el registro' }).click();
    await expect(page.locator('[data-resultado]')).toBeVisible();
    expect(dialogo).toBe(false);
  });

  test('E2E-24 · la aplicación no registra errores en la consola', async ({ page, erroresConsola }) => {
    for (const ruta of ['/', '/registro', '/prevencion', '/acceso']) {
      await page.goto(ruta);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page.getByRole('status').filter({ hasText: 'Cargando' })).toHaveCount(0);
    }
    expect(erroresConsola).toEqual([]);
  });
});
