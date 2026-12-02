// =====================================================================
// MunicipioSeguro · Pruebas de integración contra Supabase REAL
// con usuarios autenticados de dos municipalidades.
//
// Uso (desde la carpeta del proyecto):
//   node scripts/pruebas-supabase-real.mjs                    # sin publicar nada
//   node scripts/pruebas-supabase-real.mjs --con-publicacion  # además publica,
//        versiona y retira un comunicado de prueba (queda en el registro como
//        "reemplazado"/"retirado": los comunicados publicados no se borran).
//
// Credenciales: .env.pruebas.local (ver .env.pruebas.example). El script
// nunca imprime contraseñas ni tokens. Escribe el informe en docs/evidencias/.
// =====================================================================
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { RAIZ, exigir, hoy, leerEnv } from './lib/entorno.mjs';

const env = leerEnv('.env.local', '.env.pruebas.local');
exigir(env, ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY', 'PRUEBA_ADMIN_CORREO', 'PRUEBA_ADMIN_CLAVE',
  'PRUEBA_FUNC_CORREO', 'PRUEBA_FUNC_CLAVE', 'PRUEBA_NORTE_CORREO', 'PRUEBA_NORTE_CLAVE'], '.env.pruebas.example');

const URL_SB = env.VITE_SUPABASE_URL.replace(/\/+$/, '');
const CLAVE = env.VITE_SUPABASE_PUBLISHABLE_KEY;
const CON_PUBLICACION = process.argv.includes('--con-publicacion');
const SELLO = new Date().toISOString().replace(/[:.]/g, '-');

const cliente = () => createClient(URL_SB, CLAVE, { auth: { persistSession: false, autoRefreshToken: false } });

// ------------------------------------------------------------------ utilidades
const resultados = [];
async function prueba(id, hu, descripcion, esperado, fn) {
  let observado;
  let ok = false;
  try {
    const r = await fn();
    ok = r.ok;
    observado = r.observado;
  } catch (e) {
    observado = `Excepción: ${e.message}`;
  }
  resultados.push({ id, hu, descripcion, esperado, observado, ok });
  console.log(`${ok ? '✔' : '✘'} ${id.padEnd(7)} ${descripcion}${ok ? '' : `  →  ${observado}`}`);
}
const err = (r) => r.error?.message ?? 'sin error';
const rechazado = (r, patron = /permission denied|42501|no está autorizada|Solo|no encontrado|propio/i) => ({
  ok: Boolean(r.error) && patron.test(`${r.error.message} ${r.error.code ?? ''}`),
  observado: r.error ? `Rechazado: ${r.error.message}` : 'Permitido (no se esperaba)',
});

async function iniciar(correo, clave) {
  const c = cliente();
  const { error } = await c.auth.signInWithPassword({ email: correo, password: clave });
  if (error) throw new Error(`No se pudo iniciar sesión con ${correo}: ${error.message}`);
  const { data: perfil } = await c.rpc('mi_perfil');
  return { c, perfil };
}

// ------------------------------------------------------------------ sesiones
console.log(`\nMunicipioSeguro · pruebas contra ${URL_SB}${CON_PUBLICACION ? ' (con publicación)' : ''}\n`);
const anon = cliente();
let admin, func, norte;

await prueba('AUT-01', 'HU-06', 'Inicio de sesión del administrador', 'Sesión iniciada y perfil administrador', async () => {
  admin = await iniciar(env.PRUEBA_ADMIN_CORREO, env.PRUEBA_ADMIN_CLAVE);
  return { ok: admin.perfil?.rol === 'administrador' && admin.perfil?.estado === 'activo', observado: `rol=${admin.perfil?.rol}, estado=${admin.perfil?.estado}` };
});
await prueba('AUT-02', 'HU-06', 'Inicio de sesión del funcionario', 'Sesión iniciada y perfil funcionario', async () => {
  func = await iniciar(env.PRUEBA_FUNC_CORREO, env.PRUEBA_FUNC_CLAVE);
  return { ok: func.perfil?.rol === 'funcionario', observado: `rol=${func.perfil?.rol}, municipalidad=${func.perfil?.municipalidad?.nombre}` };
});
await prueba('AUT-03', 'HU-06', 'Inicio de sesión del funcionario de otra municipalidad', 'Municipalidad distinta a la del administrador', async () => {
  norte = await iniciar(env.PRUEBA_NORTE_CORREO, env.PRUEBA_NORTE_CLAVE);
  const distinta = norte.perfil?.municipalidad?.id_municipalidad !== admin.perfil?.municipalidad?.id_municipalidad;
  return { ok: distinta, observado: `municipalidad=${norte.perfil?.municipalidad?.nombre}` };
});
await prueba('AUT-04', 'HU-06', 'Contraseña incorrecta', 'Rechazado sin revelar detalles', async () => {
  const { error } = await cliente().auth.signInWithPassword({ email: env.PRUEBA_ADMIN_CORREO, password: `incorrecta-${SELLO}` });
  return { ok: Boolean(error) && error.status === 400, observado: error ? `HTTP ${error.status}: ${error.message}` : 'Aceptada' };
});
await prueba('AUT-05', 'HU-06', 'Registro público de cuentas deshabilitado', 'signUp rechazado', async () => {
  const { data, error } = await cliente().auth.signUp({ email: `intruso-${SELLO}@municipioseguro.test`, password: `Intruso-${SELLO}-9` });
  return { ok: Boolean(error), observado: error ? `Rechazado: ${error.message}` : `Cuenta creada (${data.user?.id ? 'id asignado' : 'sin id'})` };
});

const idMuniA = admin.perfil.municipalidad.id_municipalidad;
const idMuniB = norte.perfil.municipalidad.id_municipalidad;

// ------------------------------------------------------------------ RLS y aislamiento
await prueba('RLS-01', 'HU-07', 'El funcionario ve borradores de su municipalidad y ninguno ajeno', 'Solo borradores de su municipalidad', async () => {
  const { data, error } = await func.c.from('comunicados').select('id_municipalidad').eq('estado', 'borrador');
  const ajenos = (data ?? []).filter((d) => d.id_municipalidad !== idMuniA).length;
  return { ok: !error && ajenos === 0, observado: `${data?.length ?? 0} borradores propios, ${ajenos} ajenos${error ? `, error: ${err({ error })}` : ''}` };
});
await prueba('RLS-02', 'HU-07', 'El funcionario de otra municipalidad no ve los borradores de la primera', '0 borradores ajenos', async () => {
  const { data } = await norte.c.from('comunicados').select('id').eq('estado', 'borrador').eq('id_municipalidad', idMuniA);
  return { ok: (data ?? []).length === 0, observado: `${(data ?? []).length} visibles` };
});
await prueba('RLS-03', 'HU-10', 'El funcionario no puede leer la auditoría', '0 filas', async () => {
  const { data } = await func.c.from('auditoria').select('id_auditoria').limit(5);
  return { ok: (data ?? []).length === 0, observado: `${(data ?? []).length} filas` };
});
await prueba('RLS-04', 'HU-09', 'El funcionario solo ve su propio perfil', '1 usuario (él mismo)', async () => {
  const { data } = await func.c.from('usuarios').select('id_usuario');
  return { ok: data?.length === 1 && data[0].id_usuario === func.perfil.id_usuario, observado: `${data?.length ?? 0} usuarios visibles` };
});
await prueba('RLS-05', 'HU-09', 'El administrador ve usuarios y auditoría solo de su municipalidad', 'Ningún registro ajeno', async () => {
  const u = await admin.c.from('usuarios').select('id_usuario, correo');
  const a = await admin.c.from('auditoria').select('id_municipalidad').limit(500);
  const ajenosA = (a.data ?? []).filter((x) => x.id_municipalidad !== idMuniA).length;
  const verNorte = (u.data ?? []).some((x) => x.id_usuario === norte.perfil.id_usuario);
  return { ok: !verNorte && ajenosA === 0 && (a.data ?? []).length > 0, observado: `${u.data?.length} usuarios, ${a.data?.length} eventos, ajenos: ${ajenosA + (verNorte ? 1 : 0)}` };
});
await prueba('RLS-06', 'HU-07', 'Inserción directa en comunicados (sin RPC)', 'Rechazada', async () =>
  rechazado(await func.c.from('comunicados').insert({ id_municipalidad: idMuniA, id_usuario: func.perfil.id_usuario, titulo: 'Directo', contenido: 'Inserción directa', categoria: 'otros' })));
await prueba('RLS-07', 'HU-09', 'Escalada: el funcionario se asigna rol de administrador por la API', 'Rechazada', async () =>
  rechazado(await func.c.from('usuarios').update({ id_rol: 1 }).eq('id_usuario', func.perfil.id_usuario).select()));
await prueba('RLS-08', 'HU-09', 'Escalada: el funcionario usa una función de administrador', 'Rechazada', async () =>
  rechazado(await func.c.rpc('admin_cambiar_rol_usuario', { p_id_usuario: func.perfil.id_usuario, p_nombre_rol: 'administrador' })));
await prueba('RLS-09', 'HU-09', 'El administrador no puede cambiar su propio rol', 'Rechazado', async () =>
  rechazado(await admin.c.rpc('admin_cambiar_rol_usuario', { p_id_usuario: admin.perfil.id_usuario, p_nombre_rol: 'funcionario' })));
await prueba('RLS-10', 'HU-09', 'El administrador no puede desactivar a un usuario de otra municipalidad', 'Rechazado', async () =>
  rechazado(await admin.c.rpc('admin_cambiar_estado_usuario', { p_id_usuario: norte.perfil.id_usuario, p_estado: 'inactivo' })));
await prueba('RLS-11', 'HU-08', 'El funcionario no puede retirar un comunicado de otra municipalidad', 'Rechazado', async () => {
  const { data } = await norte.c.from('comunicados').select('id_comunicado').eq('id_municipalidad', idMuniB).eq('estado', 'publicado').limit(1);
  if (!data?.length) return { ok: false, observado: 'No hay comunicado publicado en la otra municipalidad para probar' };
  return rechazado(await func.c.rpc('retirar_comunicado', { p_id_comunicado: data[0].id_comunicado, p_motivo: 'Intento cruzado' }));
});
await prueba('RLS-12', 'HU-10', 'Borrado de la auditoría por el administrador', 'Sin efecto (0 filas borradas)', async () => {
  const antes = await admin.c.from('auditoria').select('*', { count: 'exact', head: true });
  const r = await admin.c.from('auditoria').delete().eq('id_municipalidad', idMuniA).select();
  const despues = await admin.c.from('auditoria').select('*', { count: 'exact', head: true });
  return { ok: (r.error || (r.data ?? []).length === 0) && antes.count === despues.count, observado: r.error ? `Rechazado: ${r.error.message}` : `${(r.data ?? []).length} borradas; total ${antes.count}→${despues.count}` };
});
await prueba('RLS-13', 'HU-09', 'Función reservada al servidor (registrar_usuario_institucional)', 'Rechazada', async () =>
  rechazado(await admin.c.rpc('registrar_usuario_institucional', { p_id_auth: admin.perfil.id_usuario, p_nombre: 'X', p_correo: 'x@x.test', p_nombre_rol: 'funcionario', p_id_administrador: admin.perfil.id_usuario })));

// ------------------------------------------------------------------ ciclo de borrador
let idBorrador;
await prueba('GES-01', 'HU-07', 'El funcionario crea un borrador (sin código ni hash)', 'estado=borrador, código nulo', async () => {
  const { data, error } = await func.c.rpc('crear_comunicado', { p_titulo: `Borrador de prueba automatizada ${SELLO}`, p_contenido: 'Contenido de prueba automatizada (ficticio).', p_categoria: 'otros' });
  idBorrador = data?.id_comunicado;
  return { ok: !error && data?.estado === 'borrador' && !data?.codigo_verificacion, observado: error ? err({ error }) : `estado=${data.estado}, código=${data.codigo_verificacion}` };
});
await prueba('GES-02', 'HU-01', 'El borrador no es visible para el ciudadano', '0 filas', async () => {
  const { data } = await anon.from('comunicados').select('id_comunicado').eq('id_comunicado', idBorrador);
  return { ok: (data ?? []).length === 0, observado: `${(data ?? []).length} filas` };
});
await prueba('GES-03', 'HU-07', 'Validación del servidor: título demasiado corto', 'Rechazado con mensaje en español', async () => {
  const r = await func.c.rpc('actualizar_borrador', { p_id_comunicado: idBorrador, p_titulo: 'abc', p_contenido: 'Contenido válido de prueba', p_categoria: 'otros' });
  return { ok: /título debe tener/.test(r.error?.message ?? ''), observado: r.error?.message ?? 'Aceptado' };
});
await prueba('GES-04', 'HU-08', 'El funcionario de otra municipalidad no puede eliminar el borrador', 'Rechazado', async () =>
  rechazado(await norte.c.rpc('eliminar_borrador', { p_id_comunicado: idBorrador })));
await prueba('GES-05', 'HU-08', 'El autor elimina su borrador', 'Eliminado', async () => {
  const { data, error } = await func.c.rpc('eliminar_borrador', { p_id_comunicado: idBorrador });
  return { ok: !error && data?.eliminado === true, observado: error ? err({ error }) : 'eliminado' };
});
await prueba('GES-06', 'HU-10', 'La auditoría registra creación y eliminación del borrador con el actor', 'BORRADOR_CREADO y BORRADOR_ELIMINADO del funcionario', async () => {
  const { data } = await admin.c.from('auditoria').select('accion, id_usuario, detalles').in('accion', ['COMUNICADO_BORRADOR_CREADO', 'COMUNICADO_BORRADOR_ELIMINADO']).order('fecha', { ascending: false }).limit(20);
  const propios = (data ?? []).filter((x) => String(x.detalles?.titulo ?? '').includes(SELLO) && x.id_usuario === func.perfil.id_usuario);
  const acciones = new Set(propios.map((x) => x.accion));
  return { ok: acciones.has('COMUNICADO_BORRADOR_CREADO') && acciones.has('COMUNICADO_BORRADOR_ELIMINADO'), observado: [...acciones].join(', ') || 'sin registros' };
});

// ------------------------------------------------------------------ desactivación
await prueba('DES-01', 'HU-09', 'Un funcionario desactivado pierde el acceso de inmediato', 'Operación rechazada', async () => {
  const d = await admin.c.rpc('admin_cambiar_estado_usuario', { p_id_usuario: func.perfil.id_usuario, p_estado: 'inactivo' });
  if (d.error) return { ok: false, observado: `No se pudo desactivar: ${d.error.message}` };
  try {
    const r = await func.c.rpc('crear_comunicado', { p_titulo: 'Intento desactivado', p_contenido: 'No debería crearse.', p_categoria: 'otros' });
    return rechazado(r, /desactivada/);
  } finally {
    await admin.c.rpc('admin_cambiar_estado_usuario', { p_id_usuario: func.perfil.id_usuario, p_estado: 'activo' });
  }
});
await prueba('DES-02', 'HU-09', 'Al reactivarlo recupera el acceso', 'Perfil activo', async () => {
  const { data } = await func.c.rpc('mi_perfil');
  return { ok: data?.estado === 'activo', observado: `estado=${data?.estado}` };
});
await prueba('DES-03', 'HU-10', 'La auditoría registra la desactivación y reactivación', 'USUARIO_DESACTIVADO y USUARIO_ACTIVADO por el administrador', async () => {
  const { data } = await admin.c.from('auditoria').select('accion, id_usuario').in('accion', ['USUARIO_DESACTIVADO', 'USUARIO_ACTIVADO']).order('fecha', { ascending: false }).limit(2);
  const ok = (data ?? []).length === 2 && data.every((x) => x.id_usuario === admin.perfil.id_usuario);
  return { ok, observado: (data ?? []).map((x) => x.accion).join(', ') };
});

// ------------------------------------------------------------------ Edge Function
const urlFn = `${URL_SB}/functions/v1/crear-funcionario`;
const llamarFn = async (sesion, cuerpo, origen) => {
  const { data } = await sesion.c.auth.getSession();
  const h = { apikey: CLAVE, Authorization: `Bearer ${data.session.access_token}`, 'Content-Type': 'application/json' };
  if (origen) h.Origin = origen;
  const r = await fetch(urlFn, { method: 'POST', headers: h, body: JSON.stringify(cuerpo) });
  return { status: r.status, cuerpo: await r.json().catch(() => ({})), cors: r.headers.get('access-control-allow-origin') };
};
await prueba('EDG-01', 'HU-09', 'Un funcionario no puede crear cuentas (Edge Function)', 'HTTP 403', async () => {
  const r = await llamarFn(func, { nombre: 'Intruso', correo: `x-${SELLO}@municipioseguro.test`, rol: 'administrador' });
  return { ok: r.status === 403, observado: `HTTP ${r.status}: ${r.cuerpo.error ?? ''}` };
});
await prueba('EDG-02', 'HU-09', 'La Edge Function valida los datos del administrador', 'HTTP 400 (correo inválido), sin crear cuenta', async () => {
  const r = await llamarFn(admin, { nombre: 'Prueba', correo: 'no-es-un-correo', rol: 'funcionario' });
  return { ok: r.status === 400, observado: `HTTP ${r.status}: ${r.cuerpo.error ?? ''}` };
});
await prueba('EDG-03', 'HU-09', 'CORS: un sitio ajeno no recibe permiso de origen', 'Sin Access-Control-Allow-Origin', async () => {
  const r = await llamarFn(admin, { nombre: 'Prueba', correo: 'no-es-un-correo', rol: 'funcionario' }, 'https://sitio-ajeno.example');
  return { ok: !r.cors, observado: r.cors ? `Allow-Origin: ${r.cors} (¿falta redesplegar la función?)` : 'Sin cabecera' };
});

// ------------------------------------------------------------------ publicación (opcional)
if (CON_PUBLICACION) {
  const contenido = `Comunicado de PRUEBA AUTOMATIZADA (ficticio) ${SELLO}. No requiere ninguna acción ciudadana.`;
  let v1, v2;
  await prueba('PUB-01', 'HU-07', 'El funcionario publica: código y hash generados por el servidor', 'Código MS-… y hash de 64 hex', async () => {
    const { data, error } = await func.c.rpc('crear_comunicado', { p_titulo: `Prueba automatizada de publicación ${SELLO.slice(0, 10)}`, p_contenido: contenido, p_categoria: 'otros', p_publicar: true });
    v1 = data;
    return { ok: !error && /^MS-/.test(data?.codigo_verificacion ?? '') && /^[0-9a-f]{64}$/.test(data?.hash_sha256 ?? ''), observado: error ? err({ error }) : `código=${data.codigo_verificacion}` };
  });
  await prueba('PUB-02', 'HU-03', 'El ciudadano verifica el mensaje con el pie oficial', 'COMUNICADO_VERIFICADO', async () => {
    const msg = `${contenido}\n\nCódigo de verificación: ${v1.codigo_verificacion}\nVerifícalo en: https://municipioseguro.vercel.app/c/${v1.codigo_verificacion}`;
    const { data } = await anon.rpc('verificar_comunicado', { p_codigo: v1.codigo_verificacion, p_contenido: msg });
    return { ok: data?.resultado === 'COMUNICADO_VERIFICADO', observado: data?.resultado };
  });
  await prueba('PUB-03', 'HU-08', 'Nueva versión: la anterior pasa a "reemplazado" y queda enlazada', 'Nuevo código; anterior reemplazado', async () => {
    const { data, error } = await func.c.rpc('crear_nueva_version', { p_id_comunicado_anterior: v1.id_comunicado, p_titulo: `Prueba automatizada (versión 2) ${SELLO.slice(0, 10)}`, p_contenido: `${contenido} Versión 2.`, p_categoria: 'otros', p_fecha_vencimiento: null, p_motivo: 'Prueba automatizada de versionado' });
    v2 = data;
    const { data: ant } = await anon.from('comunicados').select('estado').eq('id_comunicado', v1.id_comunicado).single();
    return { ok: !error && data?.codigo_verificacion !== v1.codigo_verificacion && ant?.estado === 'reemplazado', observado: error ? err({ error }) : `nuevo=${data.codigo_verificacion}, anterior=${ant?.estado}` };
  });
  await prueba('PUB-04', 'HU-08', 'Retiro con motivo: el ciudadano ve "no vigente"', 'COMUNICADO_NO_VIGENTE (retirado)', async () => {
    const r = await func.c.rpc('retirar_comunicado', { p_id_comunicado: v2.id_comunicado, p_motivo: 'Fin de la prueba automatizada' });
    const { data } = await anon.rpc('verificar_comunicado', { p_codigo: v2.codigo_verificacion });
    return { ok: !r.error && data?.resultado === 'COMUNICADO_NO_VIGENTE' && data?.vigencia === 'retirado', observado: r.error ? err(r) : `${data?.resultado} (${data?.vigencia})` };
  });
  await prueba('PUB-05', 'HU-08', 'Un comunicado publicado no puede editarse directamente', 'Rechazado', async () =>
    rechazado(await func.c.rpc('actualizar_borrador', { p_id_comunicado: v2.id_comunicado, p_titulo: 'Edición indebida', p_contenido: 'Texto alterado', p_categoria: 'otros' }), /Solo los borradores|42501/));
  await prueba('PUB-06', 'HU-10', 'La auditoría registra publicación, nueva versión, reemplazo y retiro', '4 acciones del funcionario', async () => {
    const { data } = await admin.c.from('auditoria').select('accion, id_usuario').in('id_comunicado', [v1.id_comunicado, v2.id_comunicado]);
    const acciones = new Set((data ?? []).filter((x) => x.id_usuario === func.perfil.id_usuario).map((x) => x.accion));
    const esperadas = ['COMUNICADO_PUBLICADO', 'COMUNICADO_NUEVA_VERSION', 'COMUNICADO_REEMPLAZADO', 'COMUNICADO_RETIRADO'];
    return { ok: esperadas.every((a) => acciones.has(a)), observado: [...acciones].join(', ') };
  });
}

// ------------------------------------------------------------------ cierre e informe
await Promise.all([admin, func, norte].filter(Boolean).map((s) => s.c.auth.signOut()));
const aprobadas = resultados.filter((r) => r.ok).length;
console.log(`\n${aprobadas}/${resultados.length} pruebas superadas.\n`);

const fila = (r) => `| ${r.id} | ${r.hu} | ${r.descripcion} | ${r.esperado} | ${String(r.observado).replace(/\|/g, '/')} | ${r.ok ? '✅ Superada' : '❌ Fallida'} |`;
const informe = `# Evidencia: pruebas autenticadas contra Supabase real

- **Fecha de ejecución:** ${new Date().toISOString()}
- **Proyecto:** \`${URL_SB.replace(/^https:\/\//, '')}\` (datos ficticios)
- **Script:** \`scripts/pruebas-supabase-real.mjs\`${CON_PUBLICACION ? ' con `--con-publicacion`' : ''}
- **Ejecutado por:** el autor, con las credenciales de 3 cuentas de demostración (admin y funcionario de una municipalidad, y un funcionario de otra). Este informe no contiene contraseñas ni tokens.
- **Resultado:** ${aprobadas} de ${resultados.length} pruebas superadas.

| ID | HU | Prueba | Resultado esperado | Resultado observado | Estado |
|---|---|---|---|---|---|
${resultados.map(fila).join('\n')}
`;
const salida = join(RAIZ, 'docs', 'evidencias', `${hoy()}_pruebas_autenticadas.md`);
writeFileSync(salida, informe, 'utf8');
console.log(`Informe guardado en ${salida}`);
process.exit(aprobadas === resultados.length ? 0 : 1);
