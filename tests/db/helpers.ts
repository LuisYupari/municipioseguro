/**
 * Utilidades para probar las migraciones reales de MunicipioSeguro sobre
 * PostgreSQL (PGlite: PostgreSQL compilado a WebAssembly, en memoria).
 *
 * Cada "actor" ejecuta su consulta en una transacción independiente con el
 * mismo mecanismo que usa Supabase/PostgREST:
 *   SET LOCAL ROLE anon | authenticated
 *   request.jwt.claims = {"sub": "...", "role": "..."}
 *   request.headers    = {"x-forwarded-for": "..."}
 */
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = dirname(fileURLToPath(import.meta.url));
const raiz = join(aqui, '..', '..');
const dirMigraciones = join(raiz, 'supabase', 'migrations');

export type Actor =
  | { tipo: 'propietario' }
  | { tipo: 'anon'; ip?: string }
  | { tipo: 'usuario'; id: string; ip?: string };

export const PROPIETARIO: Actor = { tipo: 'propietario' };
export const anon = (ip = '198.51.100.1'): Actor => ({ tipo: 'anon', ip });
export const usuario = (id: string, ip = '198.51.100.2'): Actor => ({ tipo: 'usuario', id, ip });

export async function crearBaseDeDatos(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(readFileSync(join(aqui, 'supabase-stub.sql'), 'utf8'));
  const archivos = readdirSync(dirMigraciones)
    .filter((f) => f.endsWith('.sql'))
    .sort();
  for (const archivo of archivos) {
    try {
      await db.exec(readFileSync(join(dirMigraciones, archivo), 'utf8'));
    } catch (e) {
      throw new Error(`Error al aplicar ${archivo}: ${(e as Error).message}`, { cause: e });
    }
  }
  return db;
}

export const CORREOS_DEMO = {
  admin: 'admin.demo@municipioseguro.test',
  funcionario: 'funcionario.demo@municipioseguro.test',
  funcionarioNorte: 'funcionario.norte@municipioseguro.test',
} as const;

export interface DatosDemo {
  muni: string;
  muniNorte: string;
  admin: string;
  funcionario: string;
  funcionarioNorte: string;
}

/** Crea las cuentas de Auth simuladas y ejecuta supabase/seed.sql real. */
export async function cargarDemo(db: PGlite): Promise<DatosDemo> {
  for (const correo of Object.values(CORREOS_DEMO)) {
    await db.query('insert into auth.users (email) values ($1)', [correo]);
  }
  await db.exec(readFileSync(join(raiz, 'supabase', 'seed.sql'), 'utf8'));

  const id = async (correo: string) =>
    (await db.query<{ id: string }>('select id from auth.users where email = $1', [correo])).rows[0]!.id;
  const muni = async (nombre: string) =>
    (
      await db.query<{ id: string }>(
        'select id_municipalidad as id from public.municipalidades where nombre = $1',
        [nombre],
      )
    ).rows[0]!.id;

  return {
    muni: await muni('Municipalidad Distrital de Nueva Esperanza (DEMO)'),
    muniNorte: await muni('Municipalidad Distrital de Los Álamos (DEMO)'),
    admin: await id(CORREOS_DEMO.admin),
    funcionario: await id(CORREOS_DEMO.funcionario),
    funcionarioNorte: await id(CORREOS_DEMO.funcionarioNorte),
  };
}

/** Ejecuta una consulta como un actor determinado, en su propia transacción. */
export async function consultar<T = Record<string, unknown>>(
  db: PGlite,
  actor: Actor,
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  return db.transaction(async (tx) => {
    if (actor.tipo !== 'propietario') {
      const rol = actor.tipo === 'anon' ? 'anon' : 'authenticated';
      const claims = actor.tipo === 'anon' ? { role: 'anon' } : { sub: actor.id, role: 'authenticated' };
      await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(claims)]);
      await tx.query("select set_config('request.headers', $1, true)", [
        JSON.stringify({ 'x-forwarded-for': actor.ip ?? '198.51.100.9' }),
      ]);
      await tx.exec(`set local role ${rol}`);
    }
    const r = await tx.query<T>(sql, params);
    return r.rows;
  });
}

/** Llama a una función RPC del esquema public con parámetros nombrados. */
export async function rpc<T = Record<string, unknown>>(
  db: PGlite,
  actor: Actor,
  funcion: string,
  args: Record<string, unknown> = {},
): Promise<T> {
  const nombres = Object.keys(args);
  const lista = nombres.map((n, i) => `${n} => $${i + 1}`).join(', ');
  const filas = await consultar<{ r: T }>(
    db,
    actor,
    `select public.${funcion}(${lista}) as r`,
    nombres.map((n) => args[n]),
  );
  return filas[0]!.r;
}

/** Réplica en JavaScript de la normalización y SHA-256 (para contrastar). */
export async function sha256Hex(texto: string): Promise<string> {
  const datos = new TextEncoder().encode(texto);
  const digest = await crypto.subtle.digest('SHA-256', datos);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
