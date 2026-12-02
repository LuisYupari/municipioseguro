// Lectura de archivos .env locales (sin dependencias). Nunca imprime valores.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

export function leerEnv(...archivos) {
  const valores = {};
  for (const archivo of archivos) {
    const ruta = join(RAIZ, archivo);
    if (!existsSync(ruta)) continue;
    for (const linea of readFileSync(ruta, 'utf8').split(/\r?\n/)) {
      const m = linea.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (!m || linea.trim().startsWith('#')) continue;
      valores[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  }
  return valores;
}

export function exigir(valores, claves, archivoAyuda) {
  const faltan = claves.filter((k) => !valores[k]);
  if (faltan.length) {
    console.error(`\nFaltan variables: ${faltan.join(', ')}`);
    console.error(`Complétalas en el archivo indicado (ver ${archivoAyuda}).\n`);
    process.exit(1);
  }
}

export const hoy = () => new Date().toISOString().slice(0, 10);
