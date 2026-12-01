// @vitest-environment node
/**
 * Control de acceso real (RLS + privilegios) con los roles de la API de
 * Supabase: anon (ciudadano) y authenticated (funcionario/administrador),
 * de dos municipalidades distintas.
 */
import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import { anon, cargarDemo, consultar, crearBaseDeDatos, PROPIETARIO, rpc, usuario, type DatosDemo } from './helpers';

let db: PGlite;
let demo: DatosDemo;
let idSinPerfil: string;

beforeAll(async () => {
  db = await crearBaseDeDatos();
  demo = await cargarDemo(db);
  // Usuario autenticado en Supabase Auth pero SIN perfil institucional.
  const r = await consultar<{ id: string }>(db, PROPIETARIO, `insert into auth.users (email) values ('intruso@ejemplo.test') returning id`);
  idSinPerfil = r[0]!.id;
}, 60_000);

const PERMISO_DENEGADO = /permission denied|permiso denegado/i;

describe('Ciudadano (anon)', () => {
  it('consulta comunicados públicos pero NUNCA borradores', async () => {
    const r = await consultar<{ estado: string }>(db, anon(), 'select estado from public.comunicados');
    expect(r.length).toBe(13);
    expect(r.some((x) => x.estado === 'borrador')).toBe(false);
  });

  it('no puede leer el identificador interno del autor', async () => {
    await expect(consultar(db, anon(), 'select id_usuario from public.comunicados')).rejects.toThrow(PERMISO_DENEGADO);
  });

  it('no puede leer usuarios, roles ni auditoría', async () => {
    for (const tabla of ['usuarios', 'roles', 'auditoria']) {
      await expect(consultar(db, anon(), `select * from public.${tabla}`), tabla).rejects.toThrow(PERMISO_DENEGADO);
    }
  });

  it('no puede insertar, modificar ni eliminar comunicados', async () => {
    await expect(
      consultar(db, anon(), `insert into public.comunicados (id_municipalidad, id_usuario, titulo, contenido, categoria)
        values ($1, $2, 'Falso', 'Comunicado falso', 'otros')`, [demo.muni, demo.funcionario]),
    ).rejects.toThrow(PERMISO_DENEGADO);
    await expect(consultar(db, anon(), `update public.comunicados set titulo = 'Hackeado'`)).rejects.toThrow(PERMISO_DENEGADO);
    await expect(consultar(db, anon(), 'delete from public.comunicados')).rejects.toThrow(PERMISO_DENEGADO);
  });

  it('no puede ejecutar funciones del personal ni del administrador', async () => {
    await expect(
      rpc(db, anon(), 'crear_comunicado', { p_titulo: 'Falso', p_contenido: 'Comunicado falso', p_categoria: 'otros' }),
    ).rejects.toThrow(PERMISO_DENEGADO);
    await expect(
      rpc(db, anon(), 'admin_cambiar_rol_usuario', { p_id_usuario: demo.funcionario, p_nombre_rol: 'administrador' }),
    ).rejects.toThrow(PERMISO_DENEGADO);
  });

  it('no puede acceder al esquema privado (tabla de límites ni funciones internas)', async () => {
    await expect(consultar(db, anon(), 'select * from privado.limites_solicitudes')).rejects.toThrow(PERMISO_DENEGADO);
    await expect(consultar(db, anon(), `select privado.calcular_hash('x')`)).rejects.toThrow(PERMISO_DENEGADO);
  });
});

describe('Funcionario', () => {
  it('ve los borradores de SU municipalidad, pero no los de otra', async () => {
    const r = await consultar<{ titulo: string; id_municipalidad: string }>(
      db,
      usuario(demo.funcionario),
      `select titulo, id_municipalidad from public.comunicados where estado = 'borrador'`,
    );
    expect(r.length).toBe(1);
    expect(r[0]!.id_municipalidad).toBe(demo.muni);
  });

  it('no puede modificar comunicados ni su propio rol mediante la API directa', async () => {
    const f = usuario(demo.funcionario);
    await expect(consultar(db, f, `update public.comunicados set titulo = 'Alterado'`)).rejects.toThrow(PERMISO_DENEGADO);
    await expect(
      consultar(db, f, `update public.usuarios set id_rol = (select id_rol from public.roles where nombre_rol = 'administrador')
        where id_usuario = $1`, [demo.funcionario]),
    ).rejects.toThrow(PERMISO_DENEGADO);
    await expect(
      consultar(db, f, `insert into public.usuarios (id_usuario, id_municipalidad, id_rol, nombre, correo) values ($1, $2, 1, 'X', 'x@x.test')`, [
        demo.funcionario,
        demo.muniNorte,
      ]),
    ).rejects.toThrow(PERMISO_DENEGADO);
  });

  it('no puede usar funciones de administrador (escalada de privilegios)', async () => {
    await expect(
      rpc(db, usuario(demo.funcionario), 'admin_cambiar_rol_usuario', {
        p_id_usuario: demo.admin,
        p_nombre_rol: 'funcionario',
      }),
    ).rejects.toThrow(/Solo un administrador/);
  });

  it('no puede ver auditoría ni la lista de usuarios', async () => {
    const f = usuario(demo.funcionario);
    expect(await consultar(db, f, 'select * from public.auditoria')).toHaveLength(0);
    const us = await consultar<{ id_usuario: string }>(db, f, 'select id_usuario from public.usuarios');
    expect(us.map((u) => u.id_usuario)).toEqual([demo.funcionario]); // solo su propio perfil
  });

  it('no puede gestionar comunicados de otra municipalidad', async () => {
    const [norte] = await consultar<{ id: string }>(
      db,
      PROPIETARIO,
      `select id_comunicado as id from public.comunicados where id_municipalidad = $1 and estado = 'publicado' limit 1`,
      [demo.muniNorte],
    );
    await expect(
      rpc(db, usuario(demo.funcionario), 'retirar_comunicado', { p_id_comunicado: norte!.id, p_motivo: 'Intento cruzado' }),
    ).rejects.toThrow(/no encontrado en tu municipalidad/);
  });
});

describe('Administrador', () => {
  it('ve los usuarios y la auditoría SOLO de su municipalidad', async () => {
    const a = usuario(demo.admin);
    const us = await consultar<{ id_municipalidad: string }>(db, a, 'select id_municipalidad from public.usuarios');
    expect(us.length).toBe(2);
    expect(us.every((u) => u.id_municipalidad === demo.muni)).toBe(true);
    const au = await consultar<{ id_municipalidad: string }>(db, a, 'select id_municipalidad from public.auditoria');
    expect(au.length).toBeGreaterThan(0);
    expect(au.every((x) => x.id_municipalidad === demo.muni)).toBe(true);
  });

  it('no puede alterar ni borrar la auditoría mediante la API', async () => {
    const a = usuario(demo.admin);
    await expect(consultar(db, a, `update public.auditoria set accion = 'BORRADO'`)).rejects.toThrow(PERMISO_DENEGADO);
    await expect(consultar(db, a, 'delete from public.auditoria')).rejects.toThrow(PERMISO_DENEGADO);
    await expect(
      consultar(db, a, `insert into public.auditoria (id_municipalidad, accion) values ($1, 'FALSO')`, [demo.muni]),
    ).rejects.toThrow(PERMISO_DENEGADO);
  });

  it('no puede gestionar usuarios de otra municipalidad', async () => {
    await expect(
      rpc(db, usuario(demo.admin), 'admin_cambiar_estado_usuario', { p_id_usuario: demo.funcionarioNorte, p_estado: 'inactivo' }),
    ).rejects.toThrow(/no encontrado en tu municipalidad/);
  });

  it('no puede cambiarse su propio rol ni desactivarse', async () => {
    await expect(
      rpc(db, usuario(demo.admin), 'admin_cambiar_estado_usuario', { p_id_usuario: demo.admin, p_estado: 'inactivo' }),
    ).rejects.toThrow(/propio rol ni tu propio estado/);
  });
});

describe('Usuario autenticado sin perfil institucional', () => {
  it('no obtiene ningún privilegio del personal', async () => {
    const x = usuario(idSinPerfil);
    const borradores = await consultar(db, x, `select * from public.comunicados where estado = 'borrador'`);
    expect(borradores).toHaveLength(0);
    await expect(
      rpc(db, x, 'crear_comunicado', { p_titulo: 'Intruso', p_contenido: 'Contenido del intruso', p_categoria: 'otros' }),
    ).rejects.toThrow(/no está autorizada o se encuentra desactivada/);
  });

  it('un JWT con metadatos manipulados (role=administrador) no concede privilegios', async () => {
    // La autorización ignora claims/metadata del token: solo cuenta public.usuarios.
    const r = await db.transaction(async (tx) => {
      await tx.query("select set_config('request.jwt.claims', $1, true)", [
        JSON.stringify({ sub: idSinPerfil, role: 'authenticated', user_metadata: { rol: 'administrador' }, app_metadata: { rol: 'administrador' } }),
      ]);
      await tx.exec('set local role authenticated');
      return (await tx.query('select count(*)::int as n from public.auditoria')).rows[0] as { n: number };
    });
    expect(r.n).toBe(0);
  });
});
