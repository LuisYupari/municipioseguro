# Resultados de pruebas — MunicipioSeguro (Fase 6)

**Fecha de ejecución:** 2026-12-02. Todos los resultados que aparecen aquí se **observaron** en ejecuciones reales. El método se describe en [`PLAN_DE_PRUEBAS.md`](PLAN_DE_PRUEBAS.md).

## 1. Resumen

| Nivel | Ejecutadas | Superadas | Falladas | Evidencia |
|---|---|---|---|---|
| Unitarias, componentes y BD (Vitest + PGlite) | 159 | 159 | 0 | `npm test`: 14 archivos |
| Integración con Supabase real (sesiones reales) | 36 | 36 | 0 | [`evidencias/2026-12-02_pruebas_autenticadas.md`](evidencias/2026-12-02_pruebas_autenticadas.md) |
| E2E en producción (Edge: escritorio y Pixel 7) | 48 | 46 | 0 | `npm run test:e2e`; 2 omitidas a propósito (ver §4) |
| Restauración del respaldo real | 13 | 13 | 0 | [`evidencias/2026-12-02_restauracion.md`](evidencias/2026-12-02_restauracion.md) |
| Violaciones WCAG 2.1 AA (axe) tras las correcciones | — | 0 violaciones | — | 6 páginas públicas × 2 dispositivos, resultado de discrepancia y 7 vistas del panel |

## 2. Defectos encontrados durante la Fase 6 y su corrección

Las pruebas no se escribieron para "pasar". Los defectos siguientes aparecieron en la primera ejecución y se corrigieron antes de volver a probar.

| # | Defecto observado | Origen | Corrección | Verificado con |
|---|---|---|---|---|
| D-01 | Dos elementos con `id="contenido"` (destino del enlace "Saltar al contenido" y el área de texto del verificador): el lector de pantalla y la etiqueta apuntaban al elemento equivocado | Playwright: `getByLabel` no encontraba el campo | El verificador genera sus `id` con `useId` | E2E-03 a E2E-05, A11Y |
| D-02 | Contraste insuficiente: turquesa `#168A88` (4.18:1), acero `#397D9A` sobre fondos tintados (3.8–4.4:1), verde y ámbar de los estados | axe-core (`color-contrast`) | Variantes más oscuras del mismo matiz para texto (≥ 4.5:1); el tono original se conserva en el logotipo | A11Y en las 6 páginas |
| D-03 | En móvil, el botón de búsqueda del registro solo mostraba un ícono, sin nombre accesible | axe-core (`button-name`) en el proyecto móvil | Etiqueta "Buscar" visible en escritorio y `sr-only` en móvil | A11Y `/registro` (móvil) |
| D-04 | La Edge Function respondía `Access-Control-Allow-Origin: *` | Revisión de seguridad + EDG-03 | Lista de orígenes permitidos; redesplegada por el autor | EDG-03 ✅ |
| D-05 | En celular, la tabla de usuarios ocultaba Estado, Alta y **Desactivar** tras un desplazamiento horizontal sin indicio | Revisión visual del panel en celular (Pixel 7) | Lista adaptable: tarjetas en celular, filas desde 640 px | Prueba unitaria + captura en celular ✅ |
| D-06 | En celular, el menú del panel cortaba "Usuarios" y ocultaba "Auditoría" | Revisión visual | Menú y pestañas de estado en varias líneas | Captura en celular ✅ |
| D-07 | Los códigos de verificación se partían en dos líneas en la lista del panel | Revisión visual | El código no se divide | Captura en celular ✅ |
| D-08 | La etiqueta de estado se estiraba a todo el ancho de la tarjeta | Revisión visual | Etiqueta de tamaño fijo | Captura en celular ✅ |
| D-09 | La auditoría mostraba nombres internos ("codigo verificacion") | Revisión visual | Nombres legibles ("Código de verificación") | Prueba unitaria ✅ |

## 3. Matriz de pruebas de integración en Supabase real

La matriz completa, con los resultados esperado y observado de cada caso, está en la evidencia [`2026-12-02_pruebas_autenticadas.md`](evidencias/2026-12-02_pruebas_autenticadas.md). El resumen por grupo es este:

| Grupo | IDs | HU | Resultado |
|---|---|---|---|
| Autenticación: login por rol, contraseña incorrecta, registro público bloqueado | AUT-01 a 05 | HU-06 | 5/5 ✅ |
| Aislamiento y permisos: borradores ajenos, auditoría, perfiles, inserción directa, escalada de rol, funciones reservadas | RLS-01 a 13 | HU-07, 08, 09, 10 | 13/13 ✅ |
| Gestión de borradores con validación en el servidor y auditoría | GES-01 a 06 | HU-01, 07, 08, 10 | 6/6 ✅ |
| Usuario desactivado pierde el acceso de inmediato y lo recupera al reactivarse | DES-01 a 03 | HU-09, 10 | 3/3 ✅ |
| Edge Function: autorización, validación y CORS | EDG-01 a 03 | HU-09 | 3/3 ✅ |
| Ciclo publicar → verificar → nueva versión → retirar, sin edición directa | PUB-01 a 06 | HU-03, 07, 08, 10 | 6/6 ✅ |

Ejemplos de resultados observados:

- **RLS-07:** un funcionario que intenta asignarse el rol de administrador recibe *"permission denied for table usuarios"*.
- **RLS-12:** el borrado de la auditoría es rechazado.
- **DES-01:** a un funcionario desactivado se le rechaza la siguiente operación con *"Tu cuenta no está autorizada o se encuentra desactivada"*.

## 4. Matriz E2E (producción: https://municipioseguro.vercel.app)

| ID | HU | Prueba | Esperado | Escritorio | Móvil |
|---|---|---|---|---|---|
| E2E-01 | HU-01 | Portada con comunicados vigentes y verificador | Visible | ✅ | ✅ |
| E2E-02 | HU-02, 04 | Código válido sin texto | REGISTRO OFICIAL ENCONTRADO | ✅ | ✅ |
| E2E-03 | HU-03 | Texto idéntico | COMUNICADO VERIFICADO | ✅ | ✅ |
| E2E-04 | HU-03 | Mensaje de WhatsApp completo, con pie oficial y sin escribir el código | COMUNICADO VERIFICADO | ✅ | ✅ |
| E2E-05 | HU-03, 04 | Texto alterado | DISCREPANCIA + original | ✅ | ✅ |
| E2E-06 | HU-02 | Código inexistente | NO REGISTRADO, sin la palabra "phishing" | ✅ | ✅ |
| E2E-07 | HU-04 | Comunicado vencido | NO VIGENTE | ✅ | ✅ |
| E2E-08 | HU-02 | Formato inválido | Validado antes de consultar | ✅ | ✅ |
| E2E-09 | HU-01 | Búsqueda y filtro de vigencia en el servidor | Resultados filtrados | ✅ | ✅ |
| E2E-10 | HU-01, 05 | Detalle de un comunicado reemplazado | Aviso, enlace a la versión vigente, QR | ✅ | ✅ |
| E2E-11 | HU-11 | Centro de prevención y página 404 | Visibles | ✅ | ✅ |
| E2E-20 | HU-06 | `/panel` sin sesión | Redirige a `/acceso` | ✅ | ✅ |
| E2E-21 | HU-06 | Credenciales inválidas | Mensaje genérico | ✅ | Omitida* |
| E2E-22 | — | Cabeceras de seguridad (CSP con `script-src 'self'` y `frame-ancestors 'none'`, HSTS, `X-Frame-Options: DENY`, etc.) | Presentes | ✅ | ✅ |
| E2E-23 | — | Contenido con HTML | Se muestra como texto, sin ejecutar scripts | ✅ | ✅ |
| E2E-24 | — | Consola del navegador | Sin errores | ✅ | ✅ |
| A11Y | HU-04, 11 | `/`, `/verificar`, `/registro`, `/c/:codigo`, `/prevencion`, `/acceso` | 0 violaciones WCAG 2.1 AA | ✅ | ✅ |
| A11Y | HU-04 | Resultado de discrepancia | 0 violaciones | ✅ | ✅ |
| A11Y | — | Teclado en el verificador | "Saltar al contenido" es el primer elemento enfocable; el código se escribe y se envía con Enter | ✅ | Omitida* |

\* Estas dos pruebas se omiten en el proyecto móvil a propósito:
- E2E-21 limita los intentos de inicio de sesión para no activar la protección contra fuerza bruta de Supabase.
- En un teléfono no hay teclado físico.

## 5. Accesibilidad

- **Automática:** axe-core con las reglas `wcag2a`, `wcag2aa`, `wcag21a` y `wcag21aa`.
  - Se ejecutó sobre las páginas públicas en Edge real (escritorio y móvil).
  - Se ejecutó sobre 7 vistas del panel renderizadas con datos de prueba: lista de comunicados, formulario, usuarios con el alta abierta, auditoría, Mi cuenta, difusión y diálogo de confirmación.
  - Un caso de control comprueba que el análisis sí detecta violaciones.
- **Teclado:** una prueba automática comprueba que el primer Tab enfoca "Saltar al contenido" y que el código se puede escribir y enviar con Enter. Un recorrido manual completo con teclado por todo el panel queda **Propuesto**.
- **Revisión visual del panel con sesión real (2026-12-02):** las 8 pantallas del panel se capturaron en escritorio (1280 px) y celular (Pixel 7, 412 px) con Playwright, iniciando sesión el autor. Ninguna pantalla desborda horizontalmente. Los defectos D-05 a D-09 se corrigieron, se verificaron con nuevas capturas y se publicaron; después, la suite E2E en producción volvió a dar 46/46.
- **Limitación:** axe detecta aproximadamente un tercio de los problemas WCAG. No se hizo una prueba con usuarios reales de lectores de pantalla (**Propuesto**).

## 6. Limitaciones conocidas

- Las pruebas reales se ejecutan en el único proyecto Supabase, que es también el de la demostración publicada. Por eso quedan comunicados de prueba **reemplazados o retirados** en el registro público; los publicados no se borran, por diseño.
- No se ejecutaron pruebas de carga ni un pentest externo (**Propuesto**).
- La restauración se comprobó en una base PostgreSQL nueva (PGlite) con el mismo SQL. La restauración en un segundo proyecto Supabase está **Pendiente** (ver `RESPALDO_Y_RECUPERACION.md` §4).

## 7. Comprobación al cierre de la Fase 8 (2026-12-02)

La Fase 8 solo cambió documentación, capturas y un script de capturas (`scripts/capturas-portal.mjs`); no cambió el código de la aplicación ni la base de datos. Antes de cerrarla se volvió a ejecutar:

| Comprobación | Resultado observado |
|---|---|
| `npm run build` | Compilación correcta. Persiste el aviso de Vite sobre el tamaño de un fragmento, que no es un error |
| `npm run lint` | Sin errores ni advertencias |
| `npm test` | **159/159** superadas (14 archivos) |
| `npm audit` | **0 vulnerabilidades** |
| Capturas del portal en producción (`node scripts/capturas-portal.mjs`, Pixel 7) | Los 5 códigos de demostración dieron el resultado esperado: encontrado, verificado, discrepancia, no registrado y no vigente |

Las pruebas E2E (46/46) y las pruebas con sesiones reales (36/36) no se repitieron, porque la aplicación no cambió desde su última ejecución.

La relación entre cada requisito y sus pruebas está en [`TRAZABILIDAD.md`](TRAZABILIDAD.md).
