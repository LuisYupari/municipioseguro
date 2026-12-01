/**
 * Normalización de contenido de MunicipioSeguro.
 *
 * Réplica EXACTA de privado.normalizar_contenido() en PostgreSQL. La fuente
 * de verdad es la base de datos (el hash oficial se calcula en el servidor);
 * esta versión sirve para vistas previas y para pruebas de paridad.
 *
 * Reglas (mínimas y deterministas):
 *   1. CRLF (\r\n) y CR (\r) → LF (\n).
 *   2. Unicode NFC.
 *   3. Recorte de espacios, tabulaciones y saltos de línea en los extremos.
 * No se eliminan enlaces, palabras, números ni espacios internos.
 */
export function normalizarContenido(texto: string): string {
  return texto
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .normalize('NFC')
    .replace(/^[ \t\n]+|[ \t\n]+$/g, '');
}

/** SHA-256 hexadecimal del contenido normalizado (Web Crypto API). */
export async function calcularHash(texto: string): Promise<string> {
  const datos = new TextEncoder().encode(normalizarContenido(texto));
  const digest = await crypto.subtle.digest('SHA-256', datos);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
