// Capturas del panel (escritorio y celular) para los manuales.
// Uso: node scripts/capturas-panel.mjs [URL_BASE]   (por defecto, producción)
// Se abre una ventana de Edge y el AUTOR inicia sesión en ella (el script no
// recibe ni guarda contraseñas). La sesión solo vive en memoria y se descarta
// al final. Salida: entregables/capturas/{escritorio,movil} (ignorado por Git).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('@playwright/test');

const BASE = process.argv[2] || 'https://municipioseguro.vercel.app';
const SALIDA = fileURLToPath(new URL('../entregables/capturas', import.meta.url));
const permitido = (url) => /(^https:\/\/municipioseguro\.vercel\.app)|(^http:\/\/localhost:5173)|(\.supabase\.co)/.test(url) || url.startsWith('data:') || url.startsWith('blob:');

const navegador = await chromium.launch({ channel: 'msedge', headless: false });

async function preparar(contexto) {
  await contexto.route('**/*', (r) => (permitido(r.request().url()) ? r.continue() : r.abort()));
}

async function listo(page) {
  await page.waitForLoadState('domcontentloaded');
  await page.getByText('Cargando…').first().waitFor({ state: 'detached', timeout: 20000 }).catch(() => {});
  await page.locator('h1').first().waitFor({ state: 'visible', timeout: 20000 });
  await page.waitForTimeout(800);
}

async function capturar(page, carpeta, nombre) {
  mkdirSync(`${SALIDA}/${carpeta}`, { recursive: true });
  await page.screenshot({ path: `${SALIDA}/${carpeta}/${nombre}.png`, fullPage: true });
  console.log(`✔ ${carpeta}/${nombre}.png`);
}

async function recorrer(page, carpeta) {
  const ir = async (ruta, nombre) => { await page.goto(BASE + ruta); await listo(page); await capturar(page, carpeta, nombre); };
  await ir('/panel', '01-resumen');
  await ir('/panel/comunicados', '02-comunicados');
  await ir('/panel/comunicados/nuevo', '03-nuevo-comunicado');
  await page.goto(BASE + '/panel/comunicados'); await listo(page);
  await page.getByText('Descuento de arbitrios por pago puntual').first().click();
  await listo(page);
  await page.getByText('Difusión oficial').first().waitFor({ timeout: 15000 }).catch(() => console.log('  (sin sección de difusión)'));
  await page.waitForTimeout(800);
  await capturar(page, carpeta, '04-detalle-y-difusion');
  await ir('/panel/usuarios', '05-usuarios');
  await page.getByRole('button', { name: 'Registrar funcionario' }).click();
  await page.waitForTimeout(600);
  await capturar(page, carpeta, '06-usuarios-alta');
  await ir('/panel/auditoria', '07-auditoria');
  await ir('/panel/cuenta', '08-mi-cuenta');
}

// 1) Escritorio: el autor inicia sesión
const escritorio = await navegador.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.5, locale: 'es-PE' });
await preparar(escritorio);
const page = await escritorio.newPage();
await page.goto(BASE + '/acceso'); await listo(page);
await capturar(page, 'escritorio', '00-acceso');
console.log('>>> Inicia sesión en la ventana de Edge (tienes 5 minutos)…');
await page.waitForURL((u) => u.pathname.startsWith('/panel'), { timeout: 5 * 60 * 1000 });
await listo(page);
console.log('Sesión iniciada. Capturando escritorio…');
await recorrer(page, 'escritorio');

// 2) Celular (Pixel 7) con la misma sesión, solo en memoria
const estado = await escritorio.storageState();
const movil = await navegador.newContext({ ...devices['Pixel 7'], storageState: estado, locale: 'es-PE' });
await preparar(movil);
const pm = await movil.newPage();
console.log('Capturando celular…');
await recorrer(pm, 'movil');
const desborde = [];
for (const ruta of ['/panel', '/panel/comunicados', '/panel/comunicados/nuevo', '/panel/usuarios', '/panel/auditoria', '/panel/cuenta']) {
  await pm.goto(BASE + ruta); await listo(pm);
  const r = await pm.evaluate(() => ({ cw: document.documentElement.clientWidth, sw: document.documentElement.scrollWidth }));
  desborde.push(`${ruta}: ancho visible ${r.cw}, ancho del contenido ${r.sw}${r.sw > r.cw ? '  ⚠ DESBORDA' : ''}`);
}
console.log('Desborde horizontal en celular:\n  ' + desborde.join('\n  '));

await navegador.close();
console.log('Listo. La sesión de esta ventana se descartó.');
