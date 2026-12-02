# Evidencia: Fase 5 — pie oficial de difusión en producción

- **Fecha:** 2026-12-02.
- **Entorno:** Supabase real del proyecto (datos ficticios) y <https://municipioseguro.vercel.app> (commit `421d50a`).
- **Migración aplicada:** `20261202000600_pie_oficial.sql`, ejecutada por el autor en el SQL Editor.
- **Método:** llamadas HTTPS a la API como ciudadano anónimo (clave publicable) desde Node.js, más una prueba en la aplicación publicada.

## Verificación con el pie oficial (`rpc/verificar_comunicado`, código `MS-GRKD-KJZ0-ABNM`)

| # | Caso | Esperado | Observado |
|---|---|---|---|
| 1 | Mensaje oficial completo (cuerpo + pie) | VERIFICADO | COMUNICADO_VERIFICADO (pie detectado) |
| 2 | Copiado del celular (CRLF y espacios extra) | VERIFICADO | COMUNICADO_VERIFICADO (pie detectado) |
| 3 | Solo la línea del código, sin enlace | VERIFICADO | COMUNICADO_VERIFICADO (pie detectado) |
| 4 | Ataque: enlace del pie a un dominio falso | DISCREPANCIA | DISCREPANCIA_DETECTADA (pie no reconocido) |
| 5 | Ataque: enlace de pago después del pie | DISCREPANCIA | DISCREPANCIA_DETECTADA |
| 6 | Ataque: pie de otro comunicado (`MS-6GKE-FQ6X-5AGK`) | DISCREPANCIA | DISCREPANCIA_DETECTADA |
| 7 | Ataque: cuerpo alterado («10 %» → «50 %») con el pie correcto | DISCREPANCIA | DISCREPANCIA_DETECTADA |
| 8 | Búsqueda solo por texto con el pie (`rpc/buscar_comunicado_por_contenido`) | Coincidencia con `MS-GRKD-KJZ0-ABNM` | COINCIDENCIA_ENCONTRADA |
| 9 | La función interna `quitar_pie_oficial` no está expuesta por la API | HTTP 404 | HTTP 404 |

**Resultado: 9 de 9 correctos.**

## Flujo ciudadano en la aplicación publicada

En **Verificar → «Solo tengo el texto»** se pegó el mensaje oficial completo, sin escribir el código:

- La aplicación mostró: «Encontramos el código MS-GRKD-KJZ0-ABNM en el mensaje y lo verificamos con él.»
- Resultado: **COMUNICADO_VERIFICADO**, con la nota «El mensaje incluía el pie oficial de MunicipioSeguro (código y enlace); se comparó el texto sin ese pie.»
