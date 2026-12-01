# Evidencia: validación de la Fase 2 en Supabase real

- **Fecha:** 2026-12-01.
- **Entorno:** proyecto Supabase del autor (plan gratuito), región São Paulo. Datos **ficticios**.
- **Método:** solicitudes HTTPS directas a la API REST de Supabase con la clave **publicable**, es decir, como un ciudadano anónimo (rol `anon`). Se ejecutaron desde PowerShell con `Invoke-RestMethod`.

## Instalación

- Se ejecutó `supabase/dist/instalacion.sql` (4 migraciones) y luego `supabase/seed.sql` en el SQL Editor.
- Fila de comprobación de la instalación: no registrada en esta evidencia.
- La API devuelve 13 comunicados públicos, que es el resultado esperado: 15 en total menos 2 borradores.

## Control de acceso (rol anon)

| Prueba | Resultado esperado | Resultado observado |
|---|---|---|
| Leer la columna `comunicados.id_usuario` | Rechazado | HTTP 401 (permiso denegado) |
| Leer la tabla `usuarios` | Rechazado | HTTP 401 |
| Leer la tabla `auditoria` | Rechazado | HTTP 401 |
| Insertar un comunicado falso | Rechazado | HTTP 401 |
| Modificar comunicados publicados | Rechazado | HTTP 401 |
| Ejecutar `admin_cambiar_rol_usuario` | Rechazado | HTTP 401 |
| Acceder a `privado.limites_solicitudes` | No expuesto | HTTP 404 (el esquema no se publica por la API) |
| Ver borradores en el registro público | No visibles | 0 borradores entre los 13 resultados |

## Motor de verificación (`rpc/verificar_comunicado`)

| # | Caso | Esperado | Observado |
|---|---|---|---|
| 1 | Código válido (escrito en minúsculas y con espacios), sin contenido | REGISTRO_OFICIAL_ENCONTRADO | REGISTRO_OFICIAL_ENCONTRADO |
| 2 | Contenido idéntico al oficial | COMUNICADO_VERIFICADO | COMUNICADO_VERIFICADO |
| 3 | Contenido alterado («10 %» → «50 %») | DISCREPANCIA_DETECTADA | DISCREPANCIA_DETECTADA |
| 4 | Código inexistente `MS-ZZZZ-ZZZZ-ZZZZ` | COMUNICADO_NO_REGISTRADO | COMUNICADO_NO_REGISTRADO |
| 5 | Comunicado vencido | COMUNICADO_NO_VIGENTE | COMUNICADO_NO_VIGENTE |
| 6 | Comunicado reemplazado | NO_VIGENTE con el código de la versión vigente | COMUNICADO_NO_VIGENTE (reemplazado → `MS-5XZ8-AM9F-YFDT`) |
| 7 | Inyección SQL `' OR 1=1 --` | CODIGO_INVALIDO | CODIGO_INVALIDO |
| 8 | Búsqueda solo por contenido | COINCIDENCIA_ENCONTRADA | COINCIDENCIA_ENCONTRADA |

## Límite de solicitudes

Se hicieron 25 verificaciones seguidas desde el mismo equipo, después de las 7 consultas anteriores realizadas en el mismo minuto:

- 13 respondieron con normalidad, con lo que se alcanzó el límite de 20 por minuto.
- 12 respondieron `LIMITE_EXCEDIDO`.

Esto confirma que el límite funciona con las cabeceras de IP reales de Supabase.

## Códigos de demostración generados en este proyecto

| Código | Estado | Título |
|---|---|---|
| MS-GRKD-KJZ0-ABNM | vigente | Descuento de arbitrios por pago puntual |
| MS-6GKE-FQ6X-5AGK | vigente | Alerta: mensajes falsos que suplantan a la municipalidad |
| MS-29H5-SFXB-HRCX | vigente | Campaña gratuita de vacunación contra la influenza |
| MS-K3MA-GQDX-4PB4 | vencido | Campaña de salud visual gratuita |
| MS-EQA6-G885-WXHF | retirado | Jornada de limpieza comunitaria en el parque central |
| MS-T600-697A-BXS2 | reemplazado | Cronograma de pago del impuesto predial |
| MS-5XZ8-AM9F-YFDT | vigente (v2) | Cronograma de pago del impuesto predial (actualizado) |

## Pendiente

- Pruebas con usuarios autenticados (funcionario y administrador) contra Supabase real: se harán en la Fase 4, cuando exista el inicio de sesión.
