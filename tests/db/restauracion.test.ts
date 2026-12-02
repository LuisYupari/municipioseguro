// @vitest-environment node
/**
 * HU-12 · Respaldo y restauración: exporta los datos de una base con
 * actividad real (seed + publicaciones, versiones, retiros y auditoría),
 * los restaura en una base NUEVA y comprueba que todo es idéntico.
 */
import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
// @ts-expect-error — módulos JavaScript de los scripts (sin tipos)
import { exportarDatos } from '../../scripts/lib/exportacion.mjs';
// @ts-expect-error — módulos JavaScript de los scripts (sin tipos)
import { generarSqlRestauracion, ordenarComunicados } from '../../scripts/lib/restauracion.mjs';
import { cargarDemo, consultar, crearBaseDeDatos, PROPIETARIO, rpc, usuario } from './helpers';

interface Respaldo {
  formato: string;
  fecha: string;
  migraciones: string[];
  conteos: Record<string, number>;
  datos: Record<string, Record<string, unknown>[]>;
}

let origen: PGlite;
let respaldo: Respaldo;

async function baseNuevaConCuentas(r: Respaldo) {
  const db = await crearBaseDeDatos();
  for (const u of r.datos.auth_users!) await db.query('insert into auth.users (id, email) values ($1, $2)', [u.id, u.email]);
  return db;
}

beforeAll(async () => {
  origen = await crearBaseDeDatos();
  const demo = await cargarDemo(origen);
  // Actividad adicional: publicación, nueva versión y retiro (genera auditoría).
  const v1 = await rpc<{ id_comunicado: string }>(origen, usuario(demo.funcionario), 'crear_comunicado', {
    p_titulo: 'Comunicado para respaldo', p_contenido: 'Texto original para el respaldo.', p_categoria: 'otros', p_publicar: true,
  });
  const v2 = await rpc<{ id_comunicado: string }>(origen, usuario(demo.funcionario), 'crear_nueva_version', {
    p_id_comunicado_anterior: v1.id_comunicado, p_titulo: 'Comunicado para respaldo (v2)', p_contenido: 'Texto corregido para el respaldo.',
    p_categoria: 'otros', p_fecha_vencimiento: null, p_motivo: 'Corrección',
  });
  await rpc(origen, usuario(demo.admin), 'retirar_comunicado', { p_id_comunicado: v2.id_comunicado, p_motivo: 'Fin de la prueba' });

  const { datos, conteos } = await exportarDatos((sql: string) => origen.query(sql));
  respaldo = { formato: 'municipioseguro-respaldo-v1', fecha: new Date().toISOString(), migraciones: [], conteos, datos };
}, 90_000);

describe('Respaldo lógico', () => {
  it('incluye las 5 entidades y las cuentas vinculadas', () => {
    expect(Object.keys(respaldo.datos).sort()).toEqual(['auditoria', 'auth_users', 'comunicados', 'municipalidades', 'roles', 'usuarios']);
    expect(respaldo.conteos.comunicados).toBe(17);
    expect(respaldo.conteos.auditoria).toBeGreaterThan(20);
  });

  it('ordena las versiones de modo que la anterior siempre se inserte primero', () => {
    const orden = ordenarComunicados([...respaldo.datos.comunicados!].reverse()) as { id_comunicado: string; id_comunicado_anterior: string | null }[];
    const posicion = new Map(orden.map((c, i) => [c.id_comunicado, i]));
    for (const c of orden) {
      if (c.id_comunicado_anterior) expect(posicion.get(c.id_comunicado_anterior)!).toBeLessThan(posicion.get(c.id_comunicado)!);
    }
  });
});

describe('Restauración en una base nueva', () => {
  it('restaura datos idénticos: conteos, códigos, hashes y auditoría', async () => {
    const destino = await baseNuevaConCuentas(respaldo);
    await destino.exec(generarSqlRestauracion(respaldo));
    const { datos } = await exportarDatos((sql: string) => destino.query(sql));
    for (const tabla of ['municipalidades', 'roles', 'usuarios', 'comunicados', 'auditoria']) {
      expect(datos[tabla], tabla).toEqual(respaldo.datos[tabla]);
    }
    // El motor de verificación funciona sobre lo restaurado.
    const pub = (respaldo.datos.comunicados as { estado: string; codigo_verificacion: string; contenido: string; fecha_vencimiento: string | null }[])
      .find((c) => c.estado === 'publicado' && !c.fecha_vencimiento)!;
    const r = await consultar<{ r: { resultado: string } }>(destino, PROPIETARIO, 'select public.verificar_comunicado($1, $2) as r', [pub.codigo_verificacion, pub.contenido]);
    expect(r[0]!.r.resultado).toBe('COMUNICADO_VERIFICADO');
    // Tras restaurar, los triggers vuelven a estar activos.
    await expect(destino.exec(`update public.auditoria set accion = 'ALTERADA'`)).rejects.toThrow(/no pueden modificarse/);
    await destino.close();
  }, 90_000);

  it('rechaza un respaldo alterado (hash que no coincide con el contenido)', async () => {
    const alterado = structuredClone(respaldo);
    const c = (alterado.datos.comunicados as { estado: string; contenido: string }[]).find((x) => x.estado === 'publicado')!;
    c.contenido = c.contenido.replace(/\.$/, ' Deposite a la cuenta 123.');
    const destino = await baseNuevaConCuentas(alterado);
    await expect(destino.exec(generarSqlRestauracion(alterado))).rejects.toThrow(/hash no coincide/);
    await destino.exec('rollback'); // la transacción fallida queda abortada hasta cerrarla
    const n = await consultar<{ n: number }>(destino, PROPIETARIO, 'select count(*)::int as n from public.comunicados');
    expect(n[0]!.n).toBe(0); // transacción revertida: nada a medias
    await destino.close();
  }, 90_000);

  it('rechaza restaurar si faltan cuentas de Auth con los identificadores originales', async () => {
    const destino = await crearBaseDeDatos();
    await expect(destino.exec(generarSqlRestauracion(respaldo))).rejects.toThrow(/Faltan cuentas en Supabase Auth/);
    await destino.close();
  }, 90_000);

  it('no sobrescribe una base que ya tiene datos', async () => {
    await expect(origen.exec(generarSqlRestauracion(respaldo))).rejects.toThrow(/ya contiene datos/);
  });
});
