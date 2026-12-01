// @vitest-environment node
/**
 * Motor de verificación (lado servidor): todos los estados exigidos y
 * control de abuso del endpoint público.
 */
import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import { anon, cargarDemo, consultar, crearBaseDeDatos, PROPIETARIO, rpc } from './helpers';

interface Resultado {
  resultado: string;
  vigencia?: string;
  contenido_coincide?: boolean | null;
  comunicado?: { titulo: string; contenido: string; codigo_version_vigente: string | null; motivo_estado: string | null };
  coincidencias?: unknown[];
}

let db: PGlite;
const codigos: Record<string, { codigo: string; contenido: string }> = {};
let ipSecuencia = 0;
// Cada prueba usa una IP distinta para no consumir la cuota de otra.
const ciudadano = () => anon(`203.0.113.${++ipSecuencia}`);

beforeAll(async () => {
  db = await crearBaseDeDatos();
  await cargarDemo(db);
  const filas = await consultar<{ titulo: string; codigo_verificacion: string; contenido: string }>(
    db,
    PROPIETARIO,
    'select titulo, codigo_verificacion, contenido from public.comunicados where codigo_verificacion is not null',
  );
  for (const f of filas) codigos[f.titulo] = { codigo: f.codigo_verificacion, contenido: f.contenido };
}, 60_000);

const arbitrios = () => codigos['Descuento de arbitrios por pago puntual']!;

describe('Estados de verificación', () => {
  it('REGISTRO_OFICIAL_ENCONTRADO: código válido sin contenido', async () => {
    const r = await rpc<Resultado>(db, ciudadano(), 'verificar_comunicado', { p_codigo: arbitrios().codigo });
    expect(r.resultado).toBe('REGISTRO_OFICIAL_ENCONTRADO');
    expect(r.contenido_coincide).toBeNull();
    expect(r.comunicado?.titulo).toBe('Descuento de arbitrios por pago puntual');
  });

  it('COMUNICADO_VERIFICADO: contenido idéntico', async () => {
    const r = await rpc<Resultado>(db, ciudadano(), 'verificar_comunicado', {
      p_codigo: arbitrios().codigo,
      p_contenido: arbitrios().contenido,
    });
    expect(r.resultado).toBe('COMUNICADO_VERIFICADO');
    expect(r.contenido_coincide).toBe(true);
  });

  it('COMUNICADO_VERIFICADO: tolera saltos de línea de Windows, espacios extremos y código en minúsculas', async () => {
    const copiado = `\n  ${arbitrios().contenido.replace(/\n/g, '\r\n')}  \n`;
    const r = await rpc<Resultado>(db, ciudadano(), 'verificar_comunicado', {
      p_codigo: arbitrios().codigo.toLowerCase().replace(/-/g, ' '),
      p_contenido: copiado,
    });
    expect(r.resultado).toBe('COMUNICADO_VERIFICADO');
  });

  it('DISCREPANCIA_DETECTADA: contenido modificado (cuenta bancaria añadida) y muestra el original', async () => {
    const alterado = arbitrios().contenido.replace(
      'en los agentes bancarios autorizados',
      'depositando a la cuenta 191-99999999-0-99',
    );
    const r = await rpc<Resultado>(db, ciudadano(), 'verificar_comunicado', {
      p_codigo: arbitrios().codigo,
      p_contenido: alterado,
    });
    expect(r.resultado).toBe('DISCREPANCIA_DETECTADA');
    expect(r.contenido_coincide).toBe(false);
    expect(r.comunicado?.contenido).toBe(arbitrios().contenido);
  });

  it('DISCREPANCIA_DETECTADA: un solo dígito distinto', async () => {
    const r = await rpc<Resultado>(db, ciudadano(), 'verificar_comunicado', {
      p_codigo: arbitrios().codigo,
      p_contenido: arbitrios().contenido.replace('10 %', '50 %'),
    });
    expect(r.resultado).toBe('DISCREPANCIA_DETECTADA');
  });

  it('COMUNICADO_NO_REGISTRADO: código con formato válido pero inexistente', async () => {
    const r = await rpc<Resultado>(db, ciudadano(), 'verificar_comunicado', { p_codigo: 'MS-ZZZZ-ZZZZ-ZZZZ' });
    expect(r.resultado).toBe('COMUNICADO_NO_REGISTRADO');
  });

  it('CODIGO_INVALIDO: entrada maliciosa o con formato incorrecto', async () => {
    for (const p_codigo of ["' OR 1=1 --", '<script>alert(1)</script>', '', 'MS-123']) {
      const r = await rpc<Resultado>(db, ciudadano(), 'verificar_comunicado', { p_codigo });
      expect(r.resultado, p_codigo).toBe('CODIGO_INVALIDO');
    }
  });

  it('COMUNICADO_NO_VIGENTE: vencido', async () => {
    const r = await rpc<Resultado>(db, ciudadano(), 'verificar_comunicado', {
      p_codigo: codigos['Campaña de salud visual gratuita']!.codigo,
    });
    expect(r.resultado).toBe('COMUNICADO_NO_VIGENTE');
    expect(r.vigencia).toBe('vencido');
  });

  it('COMUNICADO_NO_VIGENTE: retirado, con motivo', async () => {
    const r = await rpc<Resultado>(db, ciudadano(), 'verificar_comunicado', {
      p_codigo: codigos['Jornada de limpieza comunitaria en el parque central']!.codigo,
    });
    expect(r.resultado).toBe('COMUNICADO_NO_VIGENTE');
    expect(r.vigencia).toBe('retirado');
    expect(r.comunicado?.motivo_estado).toMatch(/cancelada/);
  });

  it('COMUNICADO_NO_VIGENTE: reemplazado, e indica el código de la versión vigente', async () => {
    const r = await rpc<Resultado>(db, ciudadano(), 'verificar_comunicado', {
      p_codigo: codigos['Cronograma de pago del impuesto predial']!.codigo,
    });
    expect(r.resultado).toBe('COMUNICADO_NO_VIGENTE');
    expect(r.vigencia).toBe('reemplazado');
    expect(r.comunicado?.codigo_version_vigente).toBe(codigos['Cronograma de pago del impuesto predial (actualizado)']!.codigo);
  });

  it('CONTENIDO_DEMASIADO_LARGO: rechaza textos de más de 10 000 caracteres', async () => {
    const r = await rpc<Resultado>(db, ciudadano(), 'verificar_comunicado', {
      p_codigo: arbitrios().codigo,
      p_contenido: 'a'.repeat(10_001),
    });
    expect(r.resultado).toBe('CONTENIDO_DEMASIADO_LARGO');
  });
});

describe('Búsqueda por contenido (sin código)', () => {
  it('encuentra el comunicado por coincidencia exacta de hash', async () => {
    const r = await rpc<Resultado>(db, ciudadano(), 'buscar_comunicado_por_contenido', {
      p_contenido: arbitrios().contenido,
    });
    expect(r.resultado).toBe('COINCIDENCIA_ENCONTRADA');
    expect(r.coincidencias).toHaveLength(1);
  });

  it('informa SIN_COINCIDENCIAS (sin calificarlo como fraude)', async () => {
    const r = await rpc<Resultado>(db, ciudadano(), 'buscar_comunicado_por_contenido', {
      p_contenido: 'Mensaje que no existe en el registro oficial.',
    });
    expect(r.resultado).toBe('SIN_COINCIDENCIAS');
  });

  it('no revela borradores', async () => {
    const [b] = await consultar<{ contenido: string }>(
      db,
      PROPIETARIO,
      `select contenido from public.comunicados where estado = 'borrador' limit 1`,
    );
    const r = await rpc<Resultado>(db, ciudadano(), 'buscar_comunicado_por_contenido', { p_contenido: b!.contenido });
    expect(r.resultado).toBe('SIN_COINCIDENCIAS');
  });
});

describe('Control de abuso y privacidad', () => {
  it('limita a 20 verificaciones por minuto por cliente (enumeración / fuerza bruta)', async () => {
    const atacante = anon('192.0.2.66');
    const resultados: string[] = [];
    for (let i = 0; i < 22; i++) {
      const r = await rpc<Resultado>(db, atacante, 'verificar_comunicado', { p_codigo: `MS-ZZZZ-ZZZZ-ZZ${i < 10 ? '0' : '1'}${i % 10}` });
      resultados.push(r.resultado);
    }
    expect(resultados.slice(0, 20).every((x) => x !== 'LIMITE_EXCEDIDO')).toBe(true);
    expect(resultados.slice(20)).toEqual(['LIMITE_EXCEDIDO', 'LIMITE_EXCEDIDO']);
    // Otro ciudadano no se ve afectado.
    const otro = await rpc<Resultado>(db, ciudadano(), 'verificar_comunicado', { p_codigo: arbitrios().codigo });
    expect(otro.resultado).toBe('REGISTRO_OFICIAL_ENCONTRADO');
  });

  it('no almacena la IP en claro ni el contenido enviado por el ciudadano', async () => {
    const secreto = 'Mi DNI es 12345678 y mi clave 9999';
    await rpc(db, anon('192.0.2.77'), 'verificar_comunicado', { p_codigo: arbitrios().codigo, p_contenido: secreto });
    const limites = await consultar<{ clave: string }>(db, PROPIETARIO, 'select clave from privado.limites_solicitudes');
    expect(limites.some((l) => l.clave.includes('192.0.2.77'))).toBe(false);
    expect(limites.every((l) => /^[0-9a-f]{64}$/.test(l.clave))).toBe(true);
    const [busqueda] = await consultar<{ n: number }>(
      db,
      PROPIETARIO,
      `select (select count(*) from public.auditoria where detalles::text like '%12345678%')
            + (select count(*) from public.comunicados where contenido like '%12345678%') as n`,
    );
    expect(Number(busqueda!.n)).toBe(0);
  });
});
