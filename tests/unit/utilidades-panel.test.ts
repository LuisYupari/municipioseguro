import { describe, expect, it } from 'vitest';
import { validarContrasena } from '@/lib/contrasena';
import { condicionTexto, condicionVigencia, limpiarTextoBusqueda, unirCondiciones } from '@/lib/filtros';

const AHORA = new Date('2026-12-02T15:00:00.000Z');

describe('Filtros lógicos para PostgREST', () => {
  it('vigente = publicado y sin vencer (o sin fecha de vencimiento)', () => {
    expect(condicionVigencia('vigente', AHORA)).toBe(
      'and(estado.eq.publicado,or(fecha_vencimiento.is.null,fecha_vencimiento.gt.2026-12-02T15:00:00.000Z))',
    );
  });

  it('vencido = publicado con fecha pasada; estados finales por igualdad', () => {
    expect(condicionVigencia('vencido', AHORA)).toBe('and(estado.eq.publicado,fecha_vencimiento.lte.2026-12-02T15:00:00.000Z)');
    expect(condicionVigencia('retirado', AHORA)).toBe('estado.eq.retirado');
    expect(condicionVigencia('borrador', AHORA)).toBe('estado.eq.borrador');
  });

  it('no vigente agrupa retirados, reemplazados y vencidos', () => {
    expect(condicionVigencia('no_vigente', AHORA)).toContain('estado.in.(retirado,reemplazado)');
  });

  it('une condiciones con AND y omite las vacías', () => {
    expect(unirCondiciones([null, undefined])).toBeNull();
    expect(unirCondiciones(['a', null, 'b'])).toBe('and(a,b)');
  });

  it('neutraliza caracteres que alterarían el filtro (inyección en PostgREST)', () => {
    expect(limpiarTextoBusqueda('a,b)or(id.eq.1*')).toBe('a b or id eq 1');
    expect(condicionTexto('  ', ['titulo'])).toBeNull();
    expect(condicionTexto('predial', ['titulo', 'codigo_verificacion'])).toBe(
      'or(titulo.ilike.*predial*,codigo_verificacion.ilike.*predial*)',
    );
    expect(limpiarTextoBusqueda('x'.repeat(200))).toHaveLength(80);
  });
});

describe('Política de contraseñas', () => {
  it('acepta una contraseña robusta', () => {
    expect(validarContrasena('Arbitrios2026Lima', 'ana@muni.test')).toEqual([]);
  });

  it.each([
    ['123456', 'longitud'],
    ['abcdefghijkl', 'número'],
    ['1234567890123', 'letra'],
    ['aaaaaaaaaaaa', 'repetir'],
    ['password123', 'común'],
  ])('rechaza "%s" (%s)', (clave) => {
    expect(validarContrasena(clave).length).toBeGreaterThan(0);
  });

  it('rechaza contraseñas que contienen el usuario del correo', () => {
    expect(validarContrasena('funcionario2026x', 'funcionario@muni.test')).toContain(
      'No debe contener tu nombre de usuario del correo.',
    );
  });
});
