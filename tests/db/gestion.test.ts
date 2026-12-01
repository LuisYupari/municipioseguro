// @vitest-environment node
/**
 * Flujos del personal municipal mediante las funciones RPC reales:
 * publicación, versionado, retiro, borradores, gestión de usuarios y
 * usuarios desactivados. Cada operación debe quedar auditada.
 */
import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import { calcularHash } from '@/lib/normalizacion';
import { anon, cargarDemo, consultar, crearBaseDeDatos, PROPIETARIO, rpc, usuario, type DatosDemo } from './helpers';

interface Resumen {
  id_comunicado: string;
  estado: string;
  codigo_verificacion: string | null;
  hash_sha256: string | null;
  id_comunicado_anterior: string | null;
}

let db: PGlite;
let demo: DatosDemo;

beforeAll(async () => {
  db = await crearBaseDeDatos();
  demo = await cargarDemo(db);
}, 60_000);

const auditoriaDe = (idComunicado: string) =>
  consultar<{ accion: string; id_usuario: string | null }>(
    db,
    PROPIETARIO,
    'select accion, id_usuario from public.auditoria where id_comunicado = $1 order by fecha, accion',
    [idComunicado],
  );

const manana = () => new Date(Date.now() + 86_400_000).toISOString();

describe('Publicación de comunicados', () => {
  it('publica directamente: genera código y hash en el servidor y audita al autor', async () => {
    const contenido = 'La municipalidad informa que el mercado atenderá en horario especial.';
    const r = await rpc<Resumen>(db, usuario(demo.funcionario), 'crear_comunicado', {
      p_titulo: '  Horario especial del mercado  ',
      p_contenido: contenido,
      p_categoria: 'actividades',
      p_fecha_vencimiento: manana(),
      p_publicar: true,
    });
    expect(r.estado).toBe('publicado');
    expect(r.codigo_verificacion).toMatch(/^MS-/);
    expect(r.hash_sha256).toBe(await calcularHash(contenido));

    const aud = await auditoriaDe(r.id_comunicado);
    expect(aud).toEqual([{ accion: 'COMUNICADO_PUBLICADO', id_usuario: demo.funcionario }]);

    // Visible inmediatamente para el ciudadano.
    const v = await rpc<{ resultado: string }>(db, anon('203.0.113.200'), 'verificar_comunicado', {
      p_codigo: r.codigo_verificacion,
      p_contenido: contenido,
    });
    expect(v.resultado).toBe('COMUNICADO_VERIFICADO');
  });

  it('flujo de borrador: crear → editar → publicar (no es público hasta publicarse)', async () => {
    const f = usuario(demo.funcionario);
    const b = await rpc<Resumen>(db, f, 'crear_comunicado', {
      p_titulo: 'Borrador de prueba',
      p_contenido: 'Texto inicial del borrador.',
      p_categoria: 'otros',
    });
    expect(b.estado).toBe('borrador');
    expect(b.codigo_verificacion).toBeNull();

    const publico = await consultar(db, anon(), 'select 1 from public.comunicados where id_comunicado = $1', [b.id_comunicado]);
    expect(publico).toHaveLength(0);

    await rpc(db, f, 'actualizar_borrador', {
      p_id_comunicado: b.id_comunicado,
      p_titulo: 'Borrador de prueba (corregido)',
      p_contenido: 'Texto corregido del borrador.',
      p_categoria: 'otros',
    });
    const p = await rpc<Resumen>(db, f, 'publicar_borrador', { p_id_comunicado: b.id_comunicado });
    expect(p.estado).toBe('publicado');
    expect(p.hash_sha256).toBe(await calcularHash('Texto corregido del borrador.'));

    const aud = (await auditoriaDe(b.id_comunicado)).map((a) => a.accion).sort();
    expect(aud).toEqual(['COMUNICADO_BORRADOR_ACTUALIZADO', 'COMUNICADO_BORRADOR_CREADO', 'COMUNICADO_PUBLICADO']);
  });

  it('valida los datos de entrada con mensajes comprensibles', async () => {
    const f = usuario(demo.funcionario);
    await expect(
      rpc(db, f, 'crear_comunicado', { p_titulo: 'abc', p_contenido: 'Contenido válido', p_categoria: 'otros' }),
    ).rejects.toThrow('El título debe tener entre 5 y 200 caracteres.');
    await expect(
      rpc(db, f, 'crear_comunicado', { p_titulo: 'Título válido', p_contenido: 'Contenido válido', p_categoria: 'inventada' }),
    ).rejects.toThrow('La categoría seleccionada no es válida.');
    await expect(
      rpc(db, f, 'crear_comunicado', {
        p_titulo: 'Título válido',
        p_contenido: 'Contenido válido',
        p_categoria: 'otros',
        p_fecha_vencimiento: '2020-01-01T00:00:00Z',
      }),
    ).rejects.toThrow('La fecha de vigencia debe ser posterior al momento actual.');
  });

  it('almacena HTML/JS como texto plano (no lo interpreta)', async () => {
    const malicioso = '<img src=x onerror="alert(1)"> Aviso con <script>robar()</script>';
    const r = await rpc<Resumen>(db, usuario(demo.funcionario), 'crear_comunicado', {
      p_titulo: 'Prueba de texto con etiquetas',
      p_contenido: malicioso,
      p_categoria: 'otros',
      p_publicar: true,
    });
    const [fila] = await consultar<{ contenido: string }>(db, PROPIETARIO, 'select contenido from public.comunicados where id_comunicado = $1', [
      r.id_comunicado,
    ]);
    expect(fila!.contenido).toBe(malicioso);
  });

  it('la municipalidad la decide el servidor, no el cliente', async () => {
    // crear_comunicado no acepta id_municipalidad: siempre usa la del perfil.
    await expect(
      rpc(db, usuario(demo.funcionario), 'crear_comunicado', {
        p_titulo: 'Intento de manipulación',
        p_contenido: 'Contenido de prueba de manipulación',
        p_categoria: 'otros',
        p_id_municipalidad: demo.muniNorte,
      }),
    ).rejects.toThrow(/function public.crear_comunicado.*does not exist/);
  });
});

describe('Versionado y retiro', () => {
  it('nueva versión: conserva la anterior como reemplazada y genera nuevo código/hash', async () => {
    const a = usuario(demo.admin);
    const v1 = await rpc<Resumen>(db, a, 'crear_comunicado', {
      p_titulo: 'Convocatoria a audiencia pública',
      p_contenido: 'La audiencia será el día 10 a las 6:00 p. m.',
      p_categoria: 'actividades',
      p_publicar: true,
    });
    const v2 = await rpc<Resumen>(db, a, 'crear_nueva_version', {
      p_id_comunicado_anterior: v1.id_comunicado,
      p_titulo: 'Convocatoria a audiencia pública',
      p_contenido: 'La audiencia será el día 12 a las 6:00 p. m.',
      p_categoria: 'actividades',
      p_fecha_vencimiento: null,
      p_motivo: 'Cambio de fecha',
    });
    expect(v2.id_comunicado_anterior).toBe(v1.id_comunicado);
    expect(v2.codigo_verificacion).not.toBe(v1.codigo_verificacion);
    expect(v2.hash_sha256).not.toBe(v1.hash_sha256);

    const [antigua] = await consultar<{ estado: string; contenido: string }>(
      db,
      PROPIETARIO,
      'select estado, contenido from public.comunicados where id_comunicado = $1',
      [v1.id_comunicado],
    );
    expect(antigua).toEqual({ estado: 'reemplazado', contenido: 'La audiencia será el día 10 a las 6:00 p. m.' });

    expect((await auditoriaDe(v1.id_comunicado)).map((x) => x.accion)).toContain('COMUNICADO_REEMPLAZADO');
    expect((await auditoriaDe(v2.id_comunicado)).map((x) => x.accion)).toEqual(['COMUNICADO_NUEVA_VERSION']);

    // Una versión reemplazada no puede versionarse otra vez.
    await expect(
      rpc(db, a, 'crear_nueva_version', {
        p_id_comunicado_anterior: v1.id_comunicado,
        p_titulo: 'Otra versión',
        p_contenido: 'Otra versión del contenido.',
        p_categoria: 'actividades',
        p_fecha_vencimiento: null,
        p_motivo: 'Intento duplicado',
      }),
    ).rejects.toThrow(/Solo puede crearse una nueva versión de un comunicado publicado/);
  });

  it('retira un comunicado con motivo obligatorio y queda auditado', async () => {
    const f = usuario(demo.funcionario);
    const c = await rpc<Resumen>(db, f, 'crear_comunicado', {
      p_titulo: 'Comunicado a retirar',
      p_contenido: 'Este comunicado será retirado.',
      p_categoria: 'otros',
      p_publicar: true,
    });
    await expect(rpc(db, f, 'retirar_comunicado', { p_id_comunicado: c.id_comunicado, p_motivo: '' })).rejects.toThrow(
      /motivo de retiro/,
    );
    const r = await rpc<Resumen>(db, f, 'retirar_comunicado', { p_id_comunicado: c.id_comunicado, p_motivo: 'Información desactualizada' });
    expect(r.estado).toBe('retirado');
    expect((await auditoriaDe(c.id_comunicado)).map((x) => x.accion)).toContain('COMUNICADO_RETIRADO');
  });

  it('un funcionario no puede retirar comunicados de otro autor; el administrador sí', async () => {
    const delAdmin = await rpc<Resumen>(db, usuario(demo.admin), 'crear_comunicado', {
      p_titulo: 'Comunicado del administrador',
      p_contenido: 'Contenido publicado por el administrador.',
      p_categoria: 'otros',
      p_publicar: true,
    });
    await expect(
      rpc(db, usuario(demo.funcionario), 'retirar_comunicado', { p_id_comunicado: delAdmin.id_comunicado, p_motivo: 'Sin permiso' }),
    ).rejects.toThrow(/Solo el autor o un administrador/);

    const delFunc = await rpc<Resumen>(db, usuario(demo.funcionario), 'crear_comunicado', {
      p_titulo: 'Comunicado del funcionario',
      p_contenido: 'Contenido publicado por el funcionario.',
      p_categoria: 'otros',
      p_publicar: true,
    });
    const r = await rpc<Resumen>(db, usuario(demo.admin), 'retirar_comunicado', {
      p_id_comunicado: delFunc.id_comunicado,
      p_motivo: 'Supervisión administrativa',
    });
    expect(r.estado).toBe('retirado');
  });

  it('elimina borradores (con auditoría) pero nunca publicados', async () => {
    const f = usuario(demo.funcionario);
    const b = await rpc<Resumen>(db, f, 'crear_comunicado', {
      p_titulo: 'Borrador a eliminar',
      p_contenido: 'Este borrador será eliminado.',
      p_categoria: 'otros',
    });
    await rpc(db, f, 'eliminar_borrador', { p_id_comunicado: b.id_comunicado });
    const [aud] = await consultar<{ n: number }>(
      db,
      PROPIETARIO,
      `select count(*)::int as n from public.auditoria where accion = 'COMUNICADO_BORRADOR_ELIMINADO' and detalles->>'id_comunicado' = $1`,
      [b.id_comunicado],
    );
    expect(aud!.n).toBe(1);

    const p = await rpc<Resumen>(db, f, 'crear_comunicado', {
      p_titulo: 'Publicado no eliminable',
      p_contenido: 'Este comunicado publicado no se puede eliminar.',
      p_categoria: 'otros',
      p_publicar: true,
    });
    await expect(rpc(db, f, 'eliminar_borrador', { p_id_comunicado: p.id_comunicado })).rejects.toThrow(/no pueden eliminarse/);
  });
});

describe('Gestión de usuarios y cuentas desactivadas', () => {
  it('el administrador cambia rol y estado de un funcionario de su municipalidad (auditado)', async () => {
    const a = usuario(demo.admin);
    await rpc(db, a, 'admin_cambiar_rol_usuario', { p_id_usuario: demo.funcionario, p_nombre_rol: 'administrador' });
    await rpc(db, a, 'admin_cambiar_rol_usuario', { p_id_usuario: demo.funcionario, p_nombre_rol: 'funcionario' });
    const acciones = await consultar<{ accion: string; id_usuario: string }>(
      db,
      PROPIETARIO,
      `select accion, id_usuario from public.auditoria where accion = 'USUARIO_ROL_CAMBIADO' and detalles->>'id_usuario_afectado' = $1`,
      [demo.funcionario],
    );
    expect(acciones).toHaveLength(2);
    expect(acciones.every((x) => x.id_usuario === demo.admin)).toBe(true);
    await expect(
      rpc(db, a, 'admin_cambiar_rol_usuario', { p_id_usuario: demo.funcionario, p_nombre_rol: 'superusuario' }),
    ).rejects.toThrow('El rol indicado no existe.');
  });

  it('un usuario desactivado pierde inmediatamente sus permisos', async () => {
    const a = usuario(demo.admin);
    const f = usuario(demo.funcionario);
    await rpc(db, a, 'admin_cambiar_estado_usuario', { p_id_usuario: demo.funcionario, p_estado: 'inactivo' });
    try {
      await expect(
        rpc(db, f, 'crear_comunicado', { p_titulo: 'Desde cuenta inactiva', p_contenido: 'No debería publicarse.', p_categoria: 'otros' }),
      ).rejects.toThrow(/desactivada/);
      const borradores = await consultar(db, f, `select 1 from public.comunicados where estado = 'borrador'`);
      expect(borradores).toHaveLength(0);
      // Puede ver su propio perfil para entender por qué no puede operar.
      const perfil = await rpc<{ estado: string }>(db, f, 'mi_perfil');
      expect(perfil.estado).toBe('inactivo');
    } finally {
      await rpc(db, a, 'admin_cambiar_estado_usuario', { p_id_usuario: demo.funcionario, p_estado: 'activo' });
    }
  });

  it('registrar_usuario_institucional: solo service_role y solo con un administrador activo como actor', async () => {
    const [nuevo] = await consultar<{ id: string }>(db, PROPIETARIO, `insert into auth.users (email) values ('nuevo@municipioseguro.test') returning id`);
    const args = { p_id_auth: nuevo!.id, p_nombre: 'Nuevo Funcionario', p_correo: 'nuevo@municipioseguro.test', p_nombre_rol: 'funcionario' };
    // Un administrador autenticado NO puede llamarla directamente (solo la Edge Function).
    await expect(rpc(db, usuario(demo.admin), 'registrar_usuario_institucional', { ...args, p_id_administrador: demo.admin })).rejects.toThrow(
      /permission denied/,
    );
    // service_role con un actor que no es administrador → rechazado.
    const comoServicio = (actor: string) =>
      db.transaction(async (tx) => {
        await tx.exec('set local role service_role');
        return (await tx.query<{ r: unknown }>(
          'select public.registrar_usuario_institucional($1, $2, $3, $4, $5) as r',
          [args.p_id_auth, args.p_nombre, args.p_correo, args.p_nombre_rol, actor],
        )).rows[0]!.r;
      });
    await expect(comoServicio(demo.funcionario)).rejects.toThrow(/Solo un administrador activo/);
    await comoServicio(demo.admin);
    const [perfil] = await consultar<{ id_municipalidad: string }>(db, PROPIETARIO, 'select id_municipalidad from public.usuarios where id_usuario = $1', [nuevo!.id]);
    expect(perfil!.id_municipalidad).toBe(demo.muni);
    const [aud] = await consultar<{ id_usuario: string }>(
      db, PROPIETARIO, `select id_usuario from public.auditoria where accion = 'USUARIO_CREADO' and detalles->>'id_usuario_afectado' = $1`, [nuevo!.id],
    );
    expect(aud!.id_usuario).toBe(demo.admin);
  });

  it('las estadísticas son conteos reales de la municipalidad del usuario', async () => {
    const e = await rpc<Record<string, number>>(db, usuario(demo.admin), 'estadisticas_municipalidad');
    const [real] = await consultar<{ n: number }>(db, PROPIETARIO, 'select count(*)::int as n from public.comunicados where id_municipalidad = $1', [
      demo.muni,
    ]);
    expect(e.total).toBe(real!.n);
    expect(e.usuarios_activos).toBe(3); // 2 del seed + 1 registrado en la prueba anterior
    const eNorte = await rpc<Record<string, number>>(db, usuario(demo.funcionarioNorte), 'estadisticas_municipalidad');
    expect(eNorte.total).toBe(2);
    expect(eNorte.usuarios_activos).toBeUndefined(); // un funcionario no ve datos de usuarios
  });
});
