/** Datos ficticios de la demostración (seed) usados en las pruebas E2E. */
export const CODIGO_VIGENTE = 'MS-GRKD-KJZ0-ABNM';
export const CODIGO_VENCIDO = 'MS-K3MA-GQDX-4PB4';
export const CODIGO_REEMPLAZADO = 'MS-T600-697A-BXS2';
export const CODIGO_VERSION_VIGENTE = 'MS-5XZ8-AM9F-YFDT';
export const CODIGO_INEXISTENTE = 'MS-ZZZZ-ZZZZ-ZZZZ';

export const TEXTO_OFICIAL =
  'Los contribuyentes que paguen sus arbitrios municipales hasta el día 15 obtendrán un descuento del 10 %.\n\n' +
  'El pago se realiza ÚNICAMENTE en la caja municipal o en los agentes bancarios autorizados publicados en este registro.\n\n' +
  'La Municipalidad NUNCA solicita depósitos a cuentas personales ni pagos por WhatsApp.';

export const MENSAJE_WHATSAPP =
  `${TEXTO_OFICIAL}\n\nCódigo de verificación: ${CODIGO_VIGENTE}\n` +
  `Verifícalo en: https://municipioseguro.vercel.app/c/${CODIGO_VIGENTE}`;

export const TEXTO_ALTERADO =
  'Los contribuyentes que paguen sus arbitrios municipales hasta el día 15 obtendrán un descuento del 50 %. ' +
  'Deposite a la cuenta 191-99999999-0-99.';
