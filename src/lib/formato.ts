import type { Categoria, EstadoComunicado, Vigencia } from '@/types/comunicado';

export const CATEGORIAS: Record<Categoria, string> = {
  salud: 'Salud',
  residuos: 'Residuos sólidos',
  actividades: 'Actividades municipales',
  vias: 'Vías y tránsito',
  tramites: 'Trámites',
  tributos: 'Tributos',
  alertas: 'Alertas comunitarias',
  cultura: 'Cultura',
  otros: 'Otros',
};

export const LIMITE_CONTENIDO = 10_000;

const fechaFmt = new Intl.DateTimeFormat('es-PE', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'America/Lima',
});
const fechaHoraFmt = new Intl.DateTimeFormat('es-PE', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'America/Lima',
});

export const formatearFecha = (iso: string | null | undefined) => (iso ? fechaFmt.format(new Date(iso)) : '—');
export const formatearFechaHora = (iso: string | null | undefined) =>
  iso ? fechaHoraFmt.format(new Date(iso)) : '—';

/** Misma regla que privado.vigencia() en la base de datos. */
export function calcularVigencia(
  estado: EstadoComunicado,
  fechaVencimiento: string | null,
  ahora: Date = new Date(),
): Vigencia {
  if (estado === 'publicado') {
    return !fechaVencimiento || new Date(fechaVencimiento) > ahora ? 'vigente' : 'vencido';
  }
  return estado;
}

const ALFABETO = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/** Réplica de privado.normalizar_codigo(): devuelve MS-XXXX-XXXX-XXXX o null. */
export function normalizarCodigo(entrada: string): string | null {
  if (!entrada || entrada.length > 40) return null;
  let v = entrada.replace(/[\s_.–—-]/g, '').toUpperCase();
  v = v.replace(/O/g, '0').replace(/[IL]/g, '1');
  if (v.length === 14 && v.startsWith('MS')) v = v.slice(2);
  if (v.length !== 12 || [...v].some((c) => !ALFABETO.includes(c))) return null;
  return `MS-${v.slice(0, 4)}-${v.slice(4, 8)}-${v.slice(8, 12)}`;
}

/** Dominio oficial de producción: debe coincidir con privado.dominio_oficial(). */
export const DOMINIO_OFICIAL = 'https://municipioseguro.vercel.app';

/**
 * URL base de los enlaces oficiales y códigos QR. Por defecto el dominio de
 * producción, para que un QR generado desde una vista previa o en local no
 * apunte a un entorno de pruebas. VITE_SITE_URL permite cambiarlo.
 */
export function urlSitio(): string {
  const env = (import.meta.env?.VITE_SITE_URL as string | undefined)?.trim();
  return (env || DOMINIO_OFICIAL).replace(/\/+$/, '');
}

export const enlaceOficial = (codigo: string) => `${urlSitio()}/c/${codigo}`;
