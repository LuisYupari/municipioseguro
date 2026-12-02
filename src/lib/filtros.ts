/**
 * Construcción de filtros lógicos para PostgREST (parámetro `or`).
 *
 * PostgREST combina con AND los filtros simples (`eq`, `ilike`…), pero cada
 * condición compuesta necesita su propio grupo. Para poder combinar varias
 * condiciones compuestas (p. ej. "vigente" y "texto") en una sola consulta,
 * se agrupan en `and(...)` dentro de un único `or=(...)`.
 */
import type { Vigencia } from '@/types/comunicado';

/** Quita caracteres con significado especial en los filtros de PostgREST. */
export function limpiarTextoBusqueda(texto: string): string {
  return texto
    .replace(/[,()*\\%:"'.]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
}

/** Condición compuesta para una vigencia calculada (misma regla que privado.vigencia()). */
export function condicionVigencia(vigencia: Vigencia | 'no_vigente', ahora: Date = new Date()): string {
  const t = ahora.toISOString();
  switch (vigencia) {
    case 'vigente':
      return `and(estado.eq.publicado,or(fecha_vencimiento.is.null,fecha_vencimiento.gt.${t}))`;
    case 'vencido':
      return `and(estado.eq.publicado,fecha_vencimiento.lte.${t})`;
    case 'no_vigente':
      return `or(estado.in.(retirado,reemplazado),and(estado.eq.publicado,fecha_vencimiento.lte.${t}))`;
    default:
      return `estado.eq.${vigencia}`;
  }
}

/** Condición de búsqueda de texto libre en los campos indicados. */
export function condicionTexto(texto: string, campos: string[]): string | null {
  const limpio = limpiarTextoBusqueda(texto);
  if (!limpio) return null;
  return `or(${campos.map((c) => `${c}.ilike.*${limpio}*`).join(',')})`;
}

/**
 * Une condiciones compuestas con AND y devuelve el valor para `.or()`,
 * o null si no hay condiciones.
 */
export function unirCondiciones(condiciones: (string | null | undefined)[]): string | null {
  const validas = condiciones.filter((c): c is string => Boolean(c));
  if (validas.length === 0) return null;
  return `and(${validas.join(',')})`;
}
