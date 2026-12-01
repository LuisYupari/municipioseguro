# Evidencia: despliegue en GitHub y Vercel

- **Fecha:** 2026-12-01.
- **Repositorio:** <https://github.com/LuisYupari/municipioseguro> (público, rama `main`).
- **URL de producción:** <https://municipioseguro.vercel.app>.
- **Despliegue:** commit `a5a70e8`. Estado reportado por Vercel a GitHub: `success`, "Deployment has completed".

## Comprobaciones realizadas

| Prueba | Resultado esperado | Resultado observado |
|---|---|---|
| `GET /` | HTTP 200 | HTTP 200 |
| `GET /registro`: ruta SPA directa | HTTP 200 (reescritura a `index.html`) | HTTP 200 |
| `GET /c/MS-GRKD-KJZ0-ABNM`: enlace permanente | HTTP 200 | HTTP 200 |
| Encabezado `Content-Security-Policy` | Presente | Presente (`default-src 'self'; script-src 'self'; …`) |
| Encabezado `Strict-Transport-Security` | Presente | `max-age=63072000; includeSubDomains; preload` |
| Encabezado `X-Frame-Options` | `DENY` | `DENY` |
| Encabezado `X-Content-Type-Options` | `nosniff` | `nosniff` |
| Encabezado `Referrer-Policy` | Presente | `strict-origin-when-cross-origin` |
| Encabezado `Permissions-Policy` | Presente | `camera=(), microphone=(), geolocation=(), payment=(), usb=()` |
| Verificación real en producción (`/verificar?codigo=MS-GRKD-KJZ0-ABNM`) con la CSP activa | Conecta con Supabase y devuelve un resultado | `REGISTRO_OFICIAL_ENCONTRADO`, sin errores en la consola |
| `.env.local` en el repositorio público | No existe | GitHub responde 404 |

## Notas

- Las variables `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` se configuraron en Vercel para *Production* y *Preview*.
- **`VITE_SITE_URL` no fue necesaria:** los enlaces y los códigos QR usan automáticamente el dominio desde el que se abre la aplicación.
- **Incidencia:** el primer intento de despliegue desde la pantalla de importación de Vercel quedó detenido. El despliegue se completó al hacer `git push` a `main`, lo que confirma la integración continua GitHub → Vercel.
- **Incidencia de red al subir a GitHub** (`curl 55 Connection reset`): se resolvió con `git config http.version HTTP/1.1` en este repositorio.
