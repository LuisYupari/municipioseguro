/**
 * Política de contraseñas del personal municipal (validación en el cliente).
 * Supabase Auth aplica además su propia longitud mínima configurada en el servidor.
 */
export const LONGITUD_MINIMA = 10;

/** Contraseñas triviales o filtradas con frecuencia (lista mínima, en minúsculas). */
const COMUNES = new Set([
  '1234567890', '0123456789', '1234567891', 'qwertyuiop', 'contraseña', 'contrasena',
  'password12', 'password123', 'municipalidad', 'municipioseguro', 'administrador',
  '1111111111', '0000000000', 'abcdefghij', 'abc1234567', 'peru123456', 'lima123456',
]);

/** Devuelve la lista de requisitos incumplidos (vacía si la contraseña es aceptable). */
export function validarContrasena(nueva: string, correo = ''): string[] {
  const errores: string[] = [];
  if (nueva.length < LONGITUD_MINIMA) errores.push(`Debe tener al menos ${LONGITUD_MINIMA} caracteres.`);
  if (nueva.length > 72) errores.push('Debe tener como máximo 72 caracteres.');
  if (!/[A-Za-zÁÉÍÓÚÑáéíóúñ]/.test(nueva)) errores.push('Debe incluir al menos una letra.');
  if (!/[0-9]/.test(nueva)) errores.push('Debe incluir al menos un número.');
  if (/^(.)\1+$/.test(nueva)) errores.push('No puede repetir un solo carácter.');
  if (COMUNES.has(nueva.toLowerCase())) errores.push('Es una contraseña demasiado común.');
  const usuario = correo.split('@')[0]?.toLowerCase() ?? '';
  if (usuario.length >= 4 && nueva.toLowerCase().includes(usuario)) {
    errores.push('No debe contener tu nombre de usuario del correo.');
  }
  return errores;
}
