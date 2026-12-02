// @vitest-environment node
/**
 * Pie oficial de difusión (migración 6): un mensaje auténtico copiado
 * completo desde WhatsApp debe verificarse, pero cualquier alteración —
 * incluido un enlace falso en el pie— debe detectarse.
 */
import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import { mensajeParaDifundir, pieOficial } from '@/lib/pieOficial';
import { anon, cargarDemo, consultar, crearBaseDeDatos, PROPIETARIO, rpc } from './helpers';

interface Resultado {
  resultado: string;
  pie_oficial_detectado?: boolean;
  coincidencias?: { codigo_verificacion: string }[];
}

let db: PGlite;
let codigo: string;
let contenido: string;
let otroCodigo: string;
let ip = 0;
const ciudadano = () => anon(`203.0.114.${++ip}`);

beforeAll(async () => {
  db = await crearBaseDeDatos();
  await cargarDemo(db);
  const filas = await consultar<{ titulo: string; codigo_verificacion: string; contenido: string }>(
    db,
    PROPIETARIO,
    `select titulo, codigo_verificacion, contenido from public.comunicados where estado = 'publicado' order by titulo`,
  );
  const arbitrios = filas.find((f) => f.titulo.startsWith('Descuento de arbitrios'))!;
  codigo = arbitrios.codigo_verificacion;
  contenido = arbitrios.contenido;
  otroCodigo = filas.find((f) => f.codigo_verificacion !== codigo)!.codigo_verificacion;
}, 60_000);

const verificar = (texto: string, cod = codigo) =>
  rpc<Resultado>(db, ciudadano(), 'verificar_comunicado', { p_codigo: cod, p_contenido: texto });

describe('Paridad TypeScript ↔ PostgreSQL', () => {
  it('el pie de TypeScript es idéntico al de la base de datos', async () => {
    const [f] = await consultar<{ pie: string }>(db, PROPIETARIO, 'select privado.pie_oficial($1) as pie', [codigo]);
    expect(f!.pie).toBe(pieOficial(codigo));
  });
});

describe('Mensajes auténticos con pie oficial', () => {
  it('VERIFICADO: mensaje completo tal como lo difunde la municipalidad', async () => {
    const r = await verificar(mensajeParaDifundir(contenido, codigo));
    expect(r.resultado).toBe('COMUNICADO_VERIFICADO');
    expect(r.pie_oficial_detectado).toBe(true);
  });

  it('VERIFICADO: con saltos de línea de Windows y espacios extra (copiado del celular)', async () => {
    const r = await verificar(`  ${mensajeParaDifundir(contenido, codigo).replace(/\n/g, '\r\n')}\r\n\r\n`);
    expect(r.resultado).toBe('COMUNICADO_VERIFICADO');
  });

  it('VERIFICADO: solo con la línea del código (sin el enlace)', async () => {
    const r = await verificar(`${contenido}\n\nCódigo de verificación: ${codigo}`);
    expect(r.resultado).toBe('COMUNICADO_VERIFICADO');
  });

  it('sin pie: se sigue verificando como antes', async () => {
    const r = await verificar(contenido);
    expect(r.resultado).toBe('COMUNICADO_VERIFICADO');
    expect(r.pie_oficial_detectado).toBe(false);
  });

  it('solo el pie, sin cuerpo: equivale a no pegar contenido', async () => {
    const r = await verificar(pieOficial(codigo));
    expect(r.resultado).toBe('REGISTRO_OFICIAL_ENCONTRADO');
  });
});

describe('Ataques: el pie no puede ocultar alteraciones', () => {
  it('DISCREPANCIA: pie con un enlace a un dominio falso', async () => {
    const falso = `${contenido}\n\nCódigo de verificación: ${codigo}\nVerifícalo en: https://municipioseguro-pagos.com/c/${codigo}`;
    expect((await verificar(falso)).resultado).toBe('DISCREPANCIA_DETECTADA');
  });

  it('DISCREPANCIA: enlace fraudulento añadido después del pie oficial', async () => {
    const falso = `${mensajeParaDifundir(contenido, codigo)}\nPaga aquí: https://pago-falso.test`;
    expect((await verificar(falso)).resultado).toBe('DISCREPANCIA_DETECTADA');
  });

  it('DISCREPANCIA: enlace fraudulento insertado entre el cuerpo y el pie', async () => {
    const falso = `${contenido}\nPaga aquí: https://pago-falso.test\n\n${pieOficial(codigo)}`;
    expect((await verificar(falso)).resultado).toBe('DISCREPANCIA_DETECTADA');
  });

  it('DISCREPANCIA: pie de OTRO comunicado pegado a este texto', async () => {
    const falso = `${contenido}\n\n${pieOficial(otroCodigo)}`;
    expect((await verificar(falso)).resultado).toBe('DISCREPANCIA_DETECTADA');
  });

  it('DISCREPANCIA: el pie pegado en la misma línea que el cuerpo no se retira', async () => {
    const falso = `${contenido} ${pieOficial(codigo)}`;
    expect((await verificar(falso)).resultado).toBe('DISCREPANCIA_DETECTADA');
  });

  it('DISCREPANCIA: cuerpo alterado aunque el pie sea correcto', async () => {
    const falso = mensajeParaDifundir(contenido.replace('10 %', '50 %'), codigo);
    expect((await verificar(falso)).resultado).toBe('DISCREPANCIA_DETECTADA');
  });
});

describe('Búsqueda solo por contenido con pie oficial', () => {
  it('encuentra el comunicado aunque el mensaje incluya el pie', async () => {
    const r = await rpc<Resultado>(db, ciudadano(), 'buscar_comunicado_por_contenido', {
      p_contenido: mensajeParaDifundir(contenido, codigo),
    });
    expect(r.resultado).toBe('COINCIDENCIA_ENCONTRADA');
    expect(r.coincidencias?.[0]?.codigo_verificacion).toBe(codigo);
  });

  it('no encuentra nada si el pie trae un dominio falso', async () => {
    const falso = `${contenido}\n\nCódigo de verificación: ${codigo}\nVerifícalo en: https://falso.test/c/${codigo}`;
    const r = await rpc<Resultado>(db, ciudadano(), 'buscar_comunicado_por_contenido', { p_contenido: falso });
    expect(r.resultado).toBe('SIN_COINCIDENCIAS');
  });
});

describe('Privilegios', () => {
  it('las funciones del pie no son ejecutables desde la API', async () => {
    await expect(consultar(db, anon(), `select privado.pie_oficial('MS-AAAA-AAAA-AAAA')`)).rejects.toThrow(/permission denied/);
  });
});
