// =====================================================================
// MunicipioSeguro · Respaldo lógico de la base de datos (HU-12)
//
// Uso:  node scripts/respaldo.mjs
// Requiere SUPABASE_DB_URL en .env.pruebas.local (cadena "Session pooler").
//
// Genera en backups/ (carpeta ignorada por Git):
//   respaldo-<fecha>.json         datos de las 5 entidades + cuentas Auth (id, correo)
//   respaldo-<fecha>.json.sha256  huella del archivo para comprobar su integridad
//
// El esquema NO se respalda aquí: su fuente de verdad son las migraciones
// versionadas en supabase/migrations (el respaldo registra cuáles había).
// La contraseña nunca se imprime ni se guarda en el respaldo.
// =====================================================================
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import pg from 'pg';
import { RAIZ, exigir, leerEnv } from './lib/entorno.mjs';
import { exportarDatos } from './lib/exportacion.mjs';

const env = leerEnv('.env.pruebas.local');
exigir(env, ['SUPABASE_DB_URL'], '.env.pruebas.example');

// TLS obligatorio. Si se indica SUPABASE_DB_CA (ruta al certificado raíz que
// ofrece Supabase en Project Settings → Database), se verifica el servidor.
const ssl = env.SUPABASE_DB_CA
  ? { ca: readFileSync(env.SUPABASE_DB_CA, 'utf8'), rejectUnauthorized: true }
  : { rejectUnauthorized: false };

const cliente = new pg.Client({ connectionString: env.SUPABASE_DB_URL, ssl });
try {
  await cliente.connect();
} catch (e) {
  console.error(`No se pudo conectar a la base de datos: ${e.message}`);
  console.error('Revisa SUPABASE_DB_URL (usa la cadena "Session pooler" y tu contraseña de la BD).');
  process.exit(1);
}

try {
  // Instantánea consistente: todas las lecturas ven el mismo momento.
  await cliente.query('begin isolation level repeatable read read only');
  const { datos, conteos } = await exportarDatos((sql) => cliente.query(sql));
  const version = (await cliente.query('select version() as v')).rows[0].v;
  await cliente.query('commit');

  const respaldo = {
    formato: 'municipioseguro-respaldo-v1',
    fecha: new Date().toISOString(),
    origen: new URL(env.SUPABASE_DB_URL).hostname,
    postgres: version,
    migraciones: readdirSync(join(RAIZ, 'supabase', 'migrations')).filter((f) => f.endsWith('.sql')).sort(),
    conteos,
    datos,
  };

  mkdirSync(join(RAIZ, 'backups'), { recursive: true });
  const nombre = `respaldo-${respaldo.fecha.replace(/[:.]/g, '-')}.json`;
  const ruta = join(RAIZ, 'backups', nombre);
  const contenido = JSON.stringify(respaldo, null, 2);
  writeFileSync(ruta, contenido, 'utf8');
  const huella = createHash('sha256').update(contenido).digest('hex');
  writeFileSync(`${ruta}.sha256`, `${huella}  ${nombre}\n`, 'utf8');

  console.log('\nRespaldo completado.');
  console.table(conteos);
  console.log(`Archivo: backups/${nombre}`);
  console.log(`SHA-256: ${huella}`);
  console.log('\nGuárdalo fuera del repositorio (por ejemplo, en una unidad cifrada). Contiene correos de las cuentas.');
} catch (e) {
  await cliente.query('rollback').catch(() => {});
  console.error(`Error durante el respaldo: ${e.message}`);
  process.exitCode = 1;
} finally {
  await cliente.end();
}
