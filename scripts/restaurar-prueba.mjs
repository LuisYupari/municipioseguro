// =====================================================================
// MunicipioSeguro · Prueba de restauración (HU-12)
//
// Uso:  node scripts/restaurar-prueba.mjs backups/respaldo-<fecha>.json
//
// 1. Comprueba la huella SHA-256 del archivo de respaldo.
// 2. Crea una base PostgreSQL NUEVA y vacía en memoria (PGlite), le aplica
//    las migraciones del repositorio y genera el SQL de restauración.
// 3. Restaura con ese SQL (el mismo que se usaría en un proyecto nuevo).
// 4. Verifica: conteos, integridad de TODOS los hashes, claves foráneas,
//    auditoría inmutable y el motor de verificación sobre los datos restaurados.
// Escribe backups/restaurar-<fecha>.sql y el informe en docs/evidencias/.
// =====================================================================
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { RAIZ, hoy } from './lib/entorno.mjs';
import { generarSqlRestauracion } from './lib/restauracion.mjs';

const archivo = process.argv[2];
if (!archivo || !existsSync(archivo)) {
  console.error('Uso: node scripts/restaurar-prueba.mjs backups/respaldo-<fecha>.json');
  process.exit(1);
}

const pasos = [];
const paso = (nombre, ok, detalle) => {
  pasos.push({ nombre, ok, detalle });
  console.log(`${ok ? '✔' : '✘'} ${nombre}${detalle ? `: ${detalle}` : ''}`);
};

// 1. Integridad del archivo
const contenido = readFileSync(archivo, 'utf8');
const huella = createHash('sha256').update(contenido).digest('hex');
const rutaHuella = `${archivo}.sha256`;
if (existsSync(rutaHuella)) {
  const esperada = readFileSync(rutaHuella, 'utf8').split(/\s+/)[0];
  paso('Huella SHA-256 del archivo de respaldo', esperada === huella, esperada === huella ? huella.slice(0, 16) + '…' : 'NO coincide: archivo modificado');
} else {
  paso('Huella SHA-256 del archivo de respaldo', false, 'no se encontró el archivo .sha256');
}
const respaldo = JSON.parse(contenido);

// 2. Base nueva con el esquema de las migraciones actuales
const db = new PGlite();
await db.exec(readFileSync(join(RAIZ, 'tests', 'db', 'supabase-stub.sql'), 'utf8'));
const migraciones = readdirSync(join(RAIZ, 'supabase', 'migrations')).filter((f) => f.endsWith('.sql')).sort();
for (const m of migraciones) await db.exec(readFileSync(join(RAIZ, 'supabase', 'migrations', m), 'utf8'));
const faltantes = respaldo.migraciones.filter((m) => !migraciones.includes(m));
paso('Esquema creado desde las migraciones del repositorio', faltantes.length === 0,
  `${migraciones.length} migraciones${faltantes.length ? `; faltan: ${faltantes.join(', ')}` : ''}`);

// Cuentas Auth con los identificadores originales (en Supabase: Admin API).
for (const u of respaldo.datos.auth_users) {
  await db.query('insert into auth.users (id, email) values ($1, $2)', [u.id, u.email]);
}

// 3. Restauración con el SQL generado
const sql = generarSqlRestauracion(respaldo);
const rutaSql = join(RAIZ, 'backups', basename(archivo).replace(/^respaldo-/, 'restaurar-').replace(/\.json$/, '.sql'));
writeFileSync(rutaSql, sql, 'utf8');
try {
  await db.exec(sql);
  paso('Restauración en una sola transacción', true, `SQL en backups/${basename(rutaSql)}`);
} catch (e) {
  paso('Restauración en una sola transacción', false, e.message);
}

// 4. Verificaciones sobre la base restaurada
const uno = async (q, p = []) => (await db.query(q, p)).rows[0];
for (const t of ['municipalidades', 'roles', 'usuarios', 'comunicados', 'auditoria']) {
  const { n } = await uno(`select count(*)::int as n from public.${t}`);
  paso(`Conteo de ${t}`, n === respaldo.conteos[t], `${n} de ${respaldo.conteos[t]}`);
}
const h = await uno(`select count(*) filter (where estado <> 'borrador')::int as publicados,
                            count(*) filter (where estado <> 'borrador' and hash_sha256 = privado.calcular_hash(contenido))::int as integros
                     from public.comunicados`);
paso('Integridad SHA-256 de todos los comunicados publicados', h.publicados === h.integros, `${h.integros} de ${h.publicados}`);

const fk = await uno(`select
  (select count(*) from public.comunicados c where not exists (select 1 from public.usuarios u where u.id_usuario = c.id_usuario and u.id_municipalidad = c.id_municipalidad))::int as autores,
  (select count(*) from public.comunicados c where c.id_comunicado_anterior is not null and not exists (select 1 from public.comunicados a where a.id_comunicado = c.id_comunicado_anterior))::int as versiones,
  (select count(*) from public.auditoria a where a.id_usuario is not null and not exists (select 1 from public.usuarios u where u.id_usuario = a.id_usuario))::int as actores`);
paso('Relaciones consistentes (autores, versiones, actores de auditoría)', fk.autores + fk.versiones + fk.actores === 0,
  `huérfanos: ${fk.autores} autores, ${fk.versiones} versiones, ${fk.actores} actores`);

try {
  await db.exec(`update public.auditoria set accion = 'ALTERADA'`);
  paso('La auditoría restaurada sigue siendo inmutable', false, 'se pudo modificar');
} catch {
  paso('La auditoría restaurada sigue siendo inmutable', true, 'UPDATE rechazado');
}

const muestra = await uno(`select codigo_verificacion, contenido from public.comunicados
                           where estado = 'publicado' and (fecha_vencimiento is null or fecha_vencimiento > now()) limit 1`);
if (muestra) {
  const r = await uno('select public.verificar_comunicado($1, $2) as r', [muestra.codigo_verificacion, muestra.contenido]);
  paso('El motor de verificación funciona sobre los datos restaurados', r.r.resultado === 'COMUNICADO_VERIFICADO',
    `${muestra.codigo_verificacion} → ${r.r.resultado}`);
}

try {
  await db.exec(generarSqlRestauracion(respaldo));
  paso('La restauración se niega a sobrescribir una base con datos', false, 'se ejecutó dos veces');
} catch (e) {
  paso('La restauración se niega a sobrescribir una base con datos', /ya contiene datos/.test(e.message), e.message);
}
await db.close();

// Informe
const ok = pasos.filter((p) => p.ok).length;
console.log(`\n${ok}/${pasos.length} comprobaciones superadas.`);
const informe = `# Evidencia: prueba de restauración del respaldo (HU-12)

- **Fecha de la prueba:** ${new Date().toISOString()}
- **Respaldo:** \`${basename(resolve(archivo))}\`, tomado el ${respaldo.fecha} de \`${respaldo.origen}\`
- **Huella SHA-256 del respaldo:** \`${huella}\`
- **Destino:** base PostgreSQL nueva y vacía (PGlite), con el esquema creado desde las ${migraciones.length} migraciones del repositorio
- **Método:** \`scripts/restaurar-prueba.mjs\`, con el mismo SQL de restauración que se usaría en un proyecto Supabase nuevo
- **Resultado:** ${ok} de ${pasos.length} comprobaciones superadas.

| Comprobación | Resultado | Detalle |
|---|---|---|
${pasos.map((p) => `| ${p.nombre} | ${p.ok ? '✅' : '❌'} | ${String(p.detalle ?? '').replace(/\|/g, '/')} |`).join('\n')}
`;
const salida = join(RAIZ, 'docs', 'evidencias', `${hoy()}_restauracion.md`);
writeFileSync(salida, informe, 'utf8');
console.log(`Informe: ${salida}`);
process.exit(ok === pasos.length ? 0 : 1);
