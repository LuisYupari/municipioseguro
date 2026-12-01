// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { cargarDemo, crearBaseDeDatos } from './helpers';

describe('Migraciones y datos de demostración', () => {
  it('se aplican sin errores sobre PostgreSQL y cargan los datos ficticios', async () => {
    const db = await crearBaseDeDatos();
    const demo = await cargarDemo(db);
    expect(demo.muni).toBeTruthy();

    const r = await db.query<{ estado: string; vigencia: string; n: number }>(
      `select estado, privado.vigencia(estado, fecha_vencimiento) as vigencia, count(*)::int as n
         from public.comunicados group by 1, 2 order by 1, 2`,
    );
    // 13 de Nueva Esperanza + 2 de Los Álamos = 15 (≥ 12 exigidos).
    expect(r.rows).toEqual([
      { estado: 'borrador', vigencia: 'borrador', n: 2 },
      { estado: 'publicado', vigencia: 'vencido', n: 1 },
      { estado: 'publicado', vigencia: 'vigente', n: 10 },
      { estado: 'reemplazado', vigencia: 'reemplazado', n: 1 },
      { estado: 'retirado', vigencia: 'retirado', n: 1 },
    ]);
  }, 60_000);

  it('el seed es idempotente (no duplica datos al ejecutarse dos veces)', async () => {
    const db = await crearBaseDeDatos();
    await cargarDemo(db);
    const { readFileSync } = await import('node:fs');
    await db.exec(readFileSync('supabase/seed.sql', 'utf8'));
    const r = await db.query<{ n: number }>('select count(*)::int as n from public.comunicados');
    expect(r.rows[0]!.n).toBe(15);
  }, 60_000);
});
