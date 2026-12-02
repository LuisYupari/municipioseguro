/**
 * Pie oficial de difusión de MunicipioSeguro.
 *
 * Réplica de privado.pie_oficial() (migración 6). El servidor reconoce y
 * retira EXACTAMENTE este pie antes de comparar el contenido, por lo que
 * cualquier cambio aquí debe hacerse también en la base de datos.
 */
import { DOMINIO_OFICIAL, normalizarCodigo } from './formato';

export { DOMINIO_OFICIAL };

export function pieOficial(codigo: string): string {
  return `Código de verificación: ${codigo}\nVerifícalo en: ${DOMINIO_OFICIAL}/c/${codigo}`;
}

/** Texto listo para difundir por WhatsApp, SMS o redes sociales. */
export function mensajeParaDifundir(contenido: string, codigo: string): string {
  return `${contenido.trim()}\n\n${pieOficial(codigo)}`;
}

const PATRON_CODIGO = /\bMS[-\s]?[0-9A-Z]{4}[-\s]?[0-9A-Z]{4}[-\s]?[0-9A-Z]{4}\b/i;

/** Busca un código de verificación dentro de un mensaje pegado por el ciudadano. */
export function extraerCodigo(texto: string): string | null {
  const m = texto.match(PATRON_CODIGO);
  return m ? normalizarCodigo(m[0]) : null;
}
