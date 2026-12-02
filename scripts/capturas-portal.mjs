// Capturas del portal ciudadano (celular Pixel 7) para el manual de usuario.
// Uso: node scripts/capturas-portal.mjs [URL_BASE]   (por defecto, producción)
// No requiere sesión: solo visita páginas públicas y usa los códigos de demostración.
// Hace 5 verificaciones, por debajo del límite de 20 por minuto.
// Salida: docs/img/ciudadano/*.png
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('@playwright/test');

const BASE = process.argv[2] || 'https://municipioseguro.vercel.app';
const SALIDA = fileURLToPath(new URL('../docs/img/ciudadano', import.meta.url));
mkdirSync(SALIDA, { recursive: true });

// El antivirus del equipo inyecta scripts: se bloquea todo host ajeno a la aplicación.
const permitido = (url) => /(^https:\/\/municipioseguro\.vercel\.app)|(^http:\/\/localhost:5173)|(\.supabase\.co)/.test(url) || url.startsWith('data:') || url.startsWith('blob:');

const TEXTO_OFICIAL = [
  'Los contribuyentes que paguen sus arbitrios municipales hasta el día 15 obtendrán un descuento del 10 %.',
  '',
  'El pago se realiza ÚNICAMENTE en la caja municipal o en los agentes bancarios autorizados publicados en este registro.',
  '',
  'La Municipalidad NUNCA solicita depósitos a cuentas personales ni pagos por WhatsApp.',
].join('\n');
const TEXTO_FALSO = 'Los contribuyentes que paguen sus arbitrios municipales hasta el día 15 obtendrán un descuento del 50 %. Deposite a la cuenta 191-99999999-0-99.';

const navegador = await chromium.launch({ channel: 'msedge' });
const contexto = await navegador.newContext({ ...devices['Pixel 7'], locale: 'es-PE' });
await contexto.route('**/*', (r) => (permitido(r.request().url()) ? r.continue() : r.abort()));
const page = await contexto.newPage();

async function listo() {
  await page.waitForLoadState('domcontentloaded');
  await page.getByText('Cargando…').first().waitFor({ state: 'detached', timeout: 20000 }).catch(() => {});
  await page.locator('h1').first().waitFor({ state: 'visible', timeout: 20000 });
  await page.waitForTimeout(800);
}
async function capturar(nombre, completa = false) {
  await page.screenshot({ path: `${SALIDA}/${nombre}.png`, fullPage: completa });
  console.log(`✔ ${nombre}.png`);
}
async function verificar(nombre, codigo, texto, esperado) {
  await page.goto(`${BASE}/verificar`);
  await listo();
  await page.getByLabel('Código de verificación').fill(codigo);
  if (texto) await page.getByLabel(/Texto del mensaje recibido/).fill(texto);
  await page.getByRole('button', { name: 'Verificar comunicado' }).click();
  await page.getByText(esperado, { exact: false }).first().waitFor({ timeout: 20000 });
  // Se captura solo la tarjeta del resultado (section[data-resultado]).
  const tarjeta = page.locator('section[data-resultado]').first();
  await tarjeta.scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);
  await tarjeta.screenshot({ path: `${SALIDA}/${nombre}.png` });
  console.log(`✔ ${nombre}.png`);
}

await page.goto(BASE + '/'); await listo(); await capturar('01-inicio');
await page.goto(BASE + '/verificar'); await listo(); await capturar('02-verificar');
await verificar('03-registro-encontrado', 'MS-GRKD-KJZ0-ABNM', null, 'Registro oficial encontrado');
await verificar('04-verificado', 'MS-GRKD-KJZ0-ABNM', TEXTO_OFICIAL, 'Comunicado verificado');
await verificar('05-discrepancia', 'MS-GRKD-KJZ0-ABNM', TEXTO_FALSO, 'Discrepancia detectada');
await verificar('06-no-registrado', 'MS-ZZZZ-ZZZZ-ZZZZ', null, 'Comunicado no registrado');
await verificar('07-no-vigente', 'MS-K3MA-GQDX-4PB4', null, 'Comunicado no vigente');
await page.goto(BASE + '/registro'); await listo(); await capturar('08-registro');
await page.goto(BASE + '/c/MS-T600-697A-BXS2'); await listo(); await capturar('09-reemplazado', true);
await page.goto(BASE + '/prevencion'); await listo(); await capturar('10-prevencion');

await navegador.close();
