// @vitest-environment node
/**
 * Integridad de datos: restricciones, SHA-256 calculado en el servidor,
 * códigos únicos, inmutabilidad de publicados y auditoría protegida.
 * Se ejecuta como PROPIETARIO de la BD (el rol con más privilegios) para
 * demostrar que las reglas se cumplen incluso sin depender de RLS.
 */
import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import { calcularHash, normalizarContenido } from '@/lib/normalizacion';
import { cargarDemo, consultar, crearBaseDeDatos, PROPIETARIO, sha256Hex, type DatosDemo } from './helpers';

let db: PGlite;
let demo: DatosDemo;

const insertarPublicado = (contenido: string, extra: Record<string, unknown> = {}) =>
  consultar<{ id_comunicado: string; codigo_verificacion: string; hash_sha256: string; contenido: string }>(
    db,
    PROPIETARIO,
    `insert into public.comunicados (id_municipalidad, id_usuario, titulo, contenido, categoria, estado, codigo_verificacion, hash_sha256)
     values ($1, $2, 'Comunicado de prueba', $3, 'otros', 'publicado', $4, $5)
     returning id_comunicado, codigo_verificacion, hash_sha256, contenido`,
    [demo.muni, demo.funcionario, contenido, extra.codigo ?? null, extra.hash ?? null],
  ).then((r) => r[0]!);

beforeAll(async () => {
  db = await crearBaseDeDatos();
  demo = await cargarDemo(db);
}, 60_000);

describe('Estructura', () => {
  it('las cinco entidades existen y todas tienen RLS activado', async () => {
    const r = await consultar<{ relname: string; relrowsecurity: boolean }>(
      db,
      PROPIETARIO,
      `select c.relname, c.relrowsecurity from pg_class c join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'public' and c.relkind = 'r' order by 1`,
    );
    expect(r).toEqual([
      { relname: 'auditoria', relrowsecurity: true },
      { relname: 'comunicados', relrowsecurity: true },
      { relname: 'municipalidades', relrowsecurity: true },
      { relname: 'roles', relrowsecurity: true },
      { relname: 'usuarios', relrowsecurity: true },
    ]);
  });

  it('existen los roles iniciales administrador y funcionario', async () => {
    const r = await consultar<{ nombre_rol: string }>(db, PROPIETARIO, 'select nombre_rol from public.roles order by 1');
    expect(r.map((x) => x.nombre_rol)).toEqual(['administrador', 'funcionario']);
  });

  it('todas las funciones SECURITY DEFINER fijan un search_path seguro', async () => {
    const r = await consultar<{ proname: string; config: string[] | null }>(
      db,
      PROPIETARIO,
      `select p.proname, p.proconfig as config from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname in ('public', 'privado') and p.prosecdef`,
    );
    expect(r.length).toBeGreaterThan(10);
    for (const f of r) expect(f.config, f.proname).toContain('search_path=""');
  });
});

describe('SHA-256 y códigos de verificación', () => {
  it('el hash lo calcula la BD aunque el cliente intente imponer uno', async () => {
    const contenido = 'Aviso oficial: la feria será el sábado a las 10:00 a. m.';
    const r = await insertarPublicado(contenido, { hash: 'f'.repeat(64), codigo: 'MS-AAAA-AAAA-AAAA' });
    expect(r.hash_sha256).not.toBe('f'.repeat(64));
    expect(r.codigo_verificacion).not.toBe('MS-AAAA-AAAA-AAAA');
    expect(r.hash_sha256).toBe(await sha256Hex(contenido));
  });

  it('el hash de la BD coincide con la réplica en TypeScript (paridad de normalización)', async () => {
    const casos = [
      'Línea 1\r\nLínea 2\rLínea 3',
      '  \n Espacios en los extremos \t\n',
      'Café con acento combinante (NFD)',
      'Enlace: https://ejemplo.test/pago?monto=100 y número 987654321',
    ];
    for (const texto of casos) {
      const [fila] = await consultar<{ h: string; n: string }>(
        db,
        PROPIETARIO,
        'select privado.calcular_hash($1) as h, privado.normalizar_contenido($1) as n',
        [texto],
      );
      expect(fila!.n).toBe(normalizarContenido(texto));
      expect(fila!.h).toBe(await calcularHash(texto));
    }
  });

  it('la normalización NO elimina diferencias significativas', async () => {
    const base = 'Pague S/ 50 en la caja municipal.';
    const variantes = [
      'Pague S/ 500 en la caja municipal.',
      'Pague S/ 50 en la caja municipal. https://pago-falso.test',
      'Pague S/ 50  en la caja municipal.',
      'pague S/ 50 en la caja municipal.',
    ];
    const hBase = await calcularHash(base);
    for (const v of variantes) expect(await calcularHash(v)).not.toBe(hBase);
  });

  it('genera códigos únicos con formato MS-XXXX-XXXX-XXXX (Crockford Base32)', async () => {
    const r = await consultar<{ codigo: string }>(
      db,
      PROPIETARIO,
      'select privado.generar_codigo_verificacion() as codigo from generate_series(1, 2000)',
    );
    const codigos = r.map((x) => x.codigo);
    expect(new Set(codigos).size).toBe(codigos.length);
    for (const c of codigos) expect(c).toMatch(/^MS-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$/);
  });

  it('normaliza los códigos escritos por ciudadanos y rechaza formatos inválidos', async () => {
    const casos: [string, string | null][] = [
      ['ms-abcd-efgh-jkmn', 'MS-ABCD-EFGH-JKMN'],
      ['MS ABCD EFGH JKMN', 'MS-ABCD-EFGH-JKMN'],
      ['abcdefghjkmn', 'MS-ABCD-EFGH-JKMN'],
      ['MS-O0IL-0000-0000', 'MS-0011-0000-0000'],
      ['MS-ABCD-EFGH', null],
      ["'; drop table public.comunicados; --", null],
      ['x'.repeat(100), null],
    ];
    for (const [entrada, esperado] of casos) {
      const [f] = await consultar<{ c: string | null }>(db, PROPIETARIO, 'select privado.normalizar_codigo($1) as c', [entrada]);
      expect(f!.c, entrada).toBe(esperado);
    }
  });
});

describe('Restricciones de integridad', () => {
  it('impide que un autor de otra municipalidad publique en esta (FK compuesta)', async () => {
    await expect(
      consultar(
        db,
        PROPIETARIO,
        `insert into public.comunicados (id_municipalidad, id_usuario, titulo, contenido, categoria, estado)
         values ($1, $2, 'Intento cruzado', 'Contenido de prueba cruzado', 'otros', 'borrador')`,
        [demo.muni, demo.funcionarioNorte],
      ),
    ).rejects.toThrow(/comunicados_autor_misma_municipalidad/);
  });

  it('impide enlazar una versión anterior de otra municipalidad', async () => {
    const [norte] = await consultar<{ id: string }>(
      db,
      PROPIETARIO,
      `select id_comunicado as id from public.comunicados where id_municipalidad = $1 and estado = 'publicado' limit 1`,
      [demo.muniNorte],
    );
    await expect(
      consultar(
        db,
        PROPIETARIO,
        `insert into public.comunicados (id_municipalidad, id_usuario, titulo, contenido, categoria, estado, id_comunicado_anterior)
         values ($1, $2, 'Versión cruzada', 'Contenido de prueba cruzado', 'otros', 'publicado', $3)`,
        [demo.muni, demo.funcionario, norte!.id],
      ),
    ).rejects.toThrow(/comunicados_anterior_misma_municipalidad/);
  });

  it('rechaza categorías, estados y longitudes inválidos', async () => {
    const intentar = (titulo: string, contenido: string, categoria: string, estado = 'borrador') =>
      consultar(
        db,
        PROPIETARIO,
        `insert into public.comunicados (id_municipalidad, id_usuario, titulo, contenido, categoria, estado)
         values ($1, $2, $3, $4, $5, $6)`,
        [demo.muni, demo.funcionario, titulo, contenido, categoria, estado],
      );
    await expect(intentar('Título válido', 'Contenido válido de prueba', 'phishing')).rejects.toThrow(/categoria_valida/);
    await expect(intentar('Hi', 'Contenido válido de prueba', 'otros')).rejects.toThrow(/titulo_longitud/);
    await expect(intentar('Título válido', 'corto', 'otros')).rejects.toThrow(/contenido_longitud/);
    await expect(intentar('Título válido', 'x'.repeat(5001), 'otros')).rejects.toThrow(/contenido_longitud/);
    await expect(intentar('Título\u0007 válido', 'Contenido válido de prueba', 'otros')).rejects.toThrow(/titulo_sin_control/);
    await expect(intentar('Título válido', 'Contenido válido de prueba', 'otros', 'retirado')).rejects.toThrow(
      /solo puede crearse como borrador o como publicado/,
    );
  });
});

describe('Inmutabilidad de comunicados publicados', () => {
  it('no permite modificar silenciosamente el contenido de un publicado', async () => {
    const c = await insertarPublicado('Contenido original del comunicado publicado.');
    await expect(
      consultar(db, PROPIETARIO, `update public.comunicados set contenido = 'Contenido alterado maliciosamente' where id_comunicado = $1`, [
        c.id_comunicado,
      ]),
    ).rejects.toThrow(/no puede modificarse/);
    await expect(
      consultar(db, PROPIETARIO, `update public.comunicados set hash_sha256 = $2 where id_comunicado = $1`, [
        c.id_comunicado,
        '0'.repeat(64),
      ]),
    ).rejects.toThrow(/no puede modificarse/);
  });

  it('no permite eliminar físicamente un publicado', async () => {
    const c = await insertarPublicado('Comunicado que alguien intentará eliminar.');
    await expect(
      consultar(db, PROPIETARIO, 'delete from public.comunicados where id_comunicado = $1', [c.id_comunicado]),
    ).rejects.toThrow(/no pueden eliminarse/);
  });

  it('retirado y reemplazado son estados finales', async () => {
    const c = await insertarPublicado('Comunicado que será retirado y luego reactivado.');
    await consultar(db, PROPIETARIO, `update public.comunicados set estado = 'retirado', motivo_estado = 'Prueba' where id_comunicado = $1`, [
      c.id_comunicado,
    ]);
    await expect(
      consultar(db, PROPIETARIO, `update public.comunicados set estado = 'publicado' where id_comunicado = $1`, [c.id_comunicado]),
    ).rejects.toThrow(/Cambio de estado no permitido/);
  });
});

describe('Auditoría', () => {
  it('registra automáticamente las operaciones del seed', async () => {
    const r = await consultar<{ accion: string; n: number }>(
      db,
      PROPIETARIO,
      `select accion, count(*)::int as n from public.auditoria where id_municipalidad = $1 group by 1 order by 1`,
      [demo.muni],
    );
    const acciones = Object.fromEntries(r.map((x) => [x.accion, x.n]));
    expect(acciones.MUNICIPALIDAD_CREADA).toBe(1);
    expect(acciones.USUARIO_CREADO).toBe(2);
    expect(acciones.COMUNICADO_RETIRADO).toBeGreaterThanOrEqual(1);
    expect(acciones.COMUNICADO_REEMPLAZADO).toBeGreaterThanOrEqual(1);
    expect(acciones.COMUNICADO_NUEVA_VERSION).toBe(1);
  });

  it('es inmutable incluso para el propietario de la BD (UPDATE, DELETE, TRUNCATE)', async () => {
    await expect(consultar(db, PROPIETARIO, `update public.auditoria set accion = 'FALSO'`)).rejects.toThrow(
      /no pueden modificarse ni eliminarse/,
    );
    await expect(consultar(db, PROPIETARIO, 'delete from public.auditoria')).rejects.toThrow(
      /no pueden modificarse ni eliminarse/,
    );
    await expect(consultar(db, PROPIETARIO, 'truncate public.auditoria')).rejects.toThrow(
      /no pueden modificarse ni eliminarse/,
    );
  });
});
