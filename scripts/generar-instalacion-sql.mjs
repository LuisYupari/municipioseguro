// Genera supabase/dist/instalacion.sql: une todas las migraciones en orden
// para pegarlas de una sola vez en el SQL Editor de Supabase.
// Uso: npm run db:paquete
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const dirMigraciones = join(raiz, 'supabase', 'migrations');
const salida = join(raiz, 'supabase', 'dist', 'instalacion.sql');

const archivos = readdirSync(dirMigraciones).filter((f) => f.endsWith('.sql')).sort();
const partes = [
  '-- =====================================================================',
  '-- MunicipioSeguro · Instalación completa de la base de datos',
  `-- Generado automáticamente a partir de ${archivos.length} migraciones.`,
  '-- Pegue TODO este archivo en Supabase → SQL Editor → New query → Run.',
  '-- Ejecútelo UNA sola vez sobre un proyecto nuevo.',
  '-- =====================================================================',
  '',
];
for (const archivo of archivos) {
  partes.push(`-- >>> ${archivo}`, readFileSync(join(dirMigraciones, archivo), 'utf8'), '');
}
partes.push(
  '-- >>> Comprobación de la instalación',
  `select
  (select count(*) from pg_tables where schemaname = 'public'
     and tablename in ('municipalidades','roles','usuarios','comunicados','auditoria')) as tablas_creadas,
  (select bool_and(rowsecurity) from pg_tables where schemaname = 'public'
     and tablename in ('municipalidades','roles','usuarios','comunicados','auditoria')) as rls_activado,
  (select count(*) from public.roles) as roles,
  (select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname in ('verificar_comunicado','crear_comunicado','crear_nueva_version')) as funciones_clave;`,
  '',
);

mkdirSync(dirname(salida), { recursive: true });
writeFileSync(salida, partes.join('\n'), 'utf8');
console.log(`Archivo generado: ${salida}`);
