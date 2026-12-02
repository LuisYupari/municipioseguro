# Despliegue — MunicipioSeguro

| Sección | Estado |
|---|---|
| 1. Supabase (base de datos y autenticación) | **Implementado:** migraciones 1–6, seed y Edge Function `crear-funcionario` (con CORS restringido) instaladas y validadas el 2026-12-02 (36/36 pruebas autenticadas, ver `docs/evidencias/`) |
| 2. GitHub | **Implementado:** <https://github.com/LuisYupari/municipioseguro> (público) |
| 3. Vercel | **Implementado:** <https://municipioseguro.vercel.app>, despliegue automático desde `main`; 46/46 pruebas E2E en producción |
| 4. Operación (pausa del plan gratuito, respaldos) | **Implementado:** procedimiento documentado en §4 y en `RESPALDO_Y_RECUPERACION.md` |
| 5. Proceso de despliegue (diagrama) | **Implementado** (Fase 8). Integración continua en GitHub Actions: **Propuesto** |

> Limitación del entorno académico: con el plan gratuito se dispone de un único proyecto
> Supabase para la demostración. Por eso el sistema usa **exclusivamente datos ficticios**.

---

## 1. Supabase

### 1.1 Crear el proyecto (plan gratuito)

1. Entra a <https://supabase.com> e inicia sesión. Puedes usar tu cuenta de GitHub.
2. Haz clic en **New project** y completa:
   - **Name:** `municipioseguro`
   - **Database Password:** pulsa **Generate a password** y guárdala en un lugar seguro, como un gestor de contraseñas. **No la compartas ni la subas a GitHub.**
   - **Region:** `South America (São Paulo)`, la más cercana a Lima.
   - **Plan:** Free.
3. Espera 1 o 2 minutos a que el proyecto termine de crearse.

### 1.2 Instalar la base de datos

1. En tu computadora, dentro de la carpeta del proyecto, ejecuta:

   ```powershell
   npm run db:paquete
   ```

   Esto crea `supabase/dist/instalacion.sql`, que contiene **todas** las migraciones en orden (hoy son 6, de `…000100_esquema_base` a `…000600_pie_oficial`). En una instalación nueva no hace falta ejecutarlas una por una.
2. En Supabase, abre **SQL Editor** → **New query**.
3. Abre `supabase/dist/instalacion.sql`, copia **todo** su contenido, pégalo y pulsa **Run**.
4. Al final debe aparecer una fila con este resultado:

   | tablas_creadas | rls_activado | roles | funciones_clave |
   |---|---|---|---|
   | 5 | true | 2 | 3 |

### 1.3 Crear las cuentas de demostración

En **Authentication → Users → Add user → Create new user**, crea estas tres cuentas. Para cada una, marca **Auto Confirm User** y elige una contraseña segura que solo tú conozcas:

| Correo | Rol que tendrá |
|---|---|
| `admin.demo@municipioseguro.test` | Administrador, Nueva Esperanza (DEMO) |
| `funcionario.demo@municipioseguro.test` | Funcionario, Nueva Esperanza (DEMO) |
| `funcionario.norte@municipioseguro.test` | Funcionario, Los Álamos (DEMO) |

Los correos `.test` son ficticios y no reciben mensajes. Las contraseñas **no** se guardan en el repositorio.

### 1.4 Cargar los datos de demostración

1. En **SQL Editor → New query**, pega el contenido completo de `supabase/seed.sql` y pulsa **Run**.
2. El resultado muestra la lista de comunicados con sus **códigos de verificación**, que se generaron al azar. Guárdala para la demostración.

### 1.5 Configurar la autenticación

En **Authentication → Sign In / Providers**:

- Desactiva **Allow new users to sign up**. Solo se crean cuentas mediante el aprovisionamiento seguro.
- Deja activado el proveedor **Email**.
- Haz clic en **Email** para desplegar sus opciones. Allí:
  - en **Minimum password length**, escribe **10**;
  - en **Password requirements**, si aparece, elige **Letters and digits**;
  - pulsa **Save**.

  En el proyecto de demostración está configurado en 10 (verificado el 2026-12-02).
  Así Supabase aplica la misma regla que la aplicación (mínimo 10 caracteres, con letras y números), incluso si alguien intenta saltarse la aplicación y llamar directamente a la API.

### 1.6 Conectar el frontend

1. En **Project Settings → API Keys**, copia la clave **Publishable** (`sb_publishable_...`). Si tu proyecto solo muestra claves *legacy*, copia la **anon public**.
2. En **Project Settings → Data API**, copia la **Project URL**.
3. En la carpeta del proyecto ejecuta:

   ```powershell
   Copy-Item .env.example .env.local
   ```

4. Edita `.env.local` y reemplaza `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` por los valores copiados.

### 1.7 Gestión de funcionarios desde el panel: Edge Function

1. **Edge Function.**
   - En **Edge Functions → Deploy a new function → Via Editor**, escribe el nombre `crear-funcionario` (exactamente así).
   - Borra el código de ejemplo, pega el contenido de `supabase/functions/crear-funcionario/index.ts` y pulsa **Deploy function**.
   - No hace falta configurar secretos: Supabase entrega `SUPABASE_SERVICE_ROLE_KEY` solo al servidor de la función.
   - **Actualizar la función** (cada vez que cambie `index.ts`): en **Edge Functions → crear-funcionario → Code**, reemplaza todo el código por el del archivo y pulsa **Deploy updates**.
   - CORS: la función solo responde a `municipioseguro.vercel.app`, a las vistas previas de Vercel de este proyecto y a `localhost:5173`. Para otro dominio, crea el secreto `ORIGENES_PERMITIDOS` (lista separada por comas).

### 1.8 Actualizar una instalación que ya existe (nueva migración)

Las migraciones ya aplicadas **no se vuelven a ejecutar ni se editan**. Cuando el repositorio tenga una migración nueva, se instala solo esa:

1. En Supabase, abre **SQL Editor → New query**.
2. En la carpeta `supabase/migrations/` del proyecto, abre el archivo nuevo con el Bloc de notas, selecciona todo (`Ctrl+A`), cópialo (`Ctrl+C`) y pégalo en Supabase (`Ctrl+V`).
3. Pulsa **Run**. Debe aparecer *Success. No rows returned*. Si aparece un error en rojo, no ejecutes nada más y copia el mensaje para revisarlo.

| Migración | Contenido | Instalada en el proyecto de demostración |
|---|---|---|
| `20261201000100` a `…000400` | Esquema, integridad, auditoría, RLS y funciones de la API | Sí (2026-12-01) |
| `20261201000500_registro_funcionarios` | Alta de funcionarios (usada por la Edge Function) | Sí (2026-12-02) |
| `20261202000600_pie_oficial` | Pie oficial de difusión y detección del código | Sí (2026-12-02) |

> ⚠️ **Nunca** copies la clave `service_role` ni la `secret` (`sb_secret_...`) en `.env.local`. La aplicación las rechaza automáticamente.

---

## 2. GitHub

1. Entra a <https://github.com/new>.
2. Completa:
   - **Repository name:** `municipioseguro`.
   - **Visibilidad:** *Public* o *Private*; ambas funcionan con Vercel.
   - **No** marques "Add a README", ni ".gitignore", ni licencia, porque el repositorio local ya los tiene.
3. Pulsa **Create repository** y copia la URL (`https://github.com/USUARIO/municipioseguro.git`).
4. El código se sube con:

   ```powershell
   git remote add origin https://github.com/USUARIO/municipioseguro.git
   ```

   ```powershell
   git push -u origin main
   ```

   La primera vez, Git abre el navegador para que inicies sesión en GitHub (Git Credential Manager).

## 3. Vercel

1. Entra a <https://vercel.com> e inicia sesión con **Continue with GitHub** (plan *Hobby*, gratuito).
2. Pulsa **Add New… → Project**, elige `municipioseguro` y pulsa **Import**.
3. Vercel detecta **Vite** automáticamente; no cambies la configuración de compilación (`vercel.json`).
4. En **Environment Variables**, agrega estas variables para *Production* y *Preview*:

   | Nombre | Valor |
   |---|---|
   | `VITE_SUPABASE_URL` | La misma URL de `.env.local` |
   | `VITE_SUPABASE_PUBLISHABLE_KEY` | La misma clave publicable de `.env.local` |

5. Pulsa **Deploy**. En 1 o 2 minutos obtendrás una URL del tipo `https://municipioseguro-xxxx.vercel.app`.
6. Agrega `VITE_SITE_URL` con esa URL (por ejemplo `https://municipioseguro.vercel.app`), para que los enlaces y los códigos QR apunten a producción, y vuelve a desplegar con **Deployments → ⋯ → Redeploy**.

### Entornos

- **Production:** cada `git push` a la rama `main` publica automáticamente.
- **Preview:** cada rama o *pull request* obtiene una URL de prueba propia.
- **Limitación:** Preview y Production usan el mismo proyecto Supabase de demostración, con datos ficticios.

### Encabezados de seguridad (`vercel.json`)

| Encabezado | Propósito |
|---|---|
| `Content-Security-Policy` | Solo se permiten scripts propios y conexiones a Supabase; bloquea la inyección de scripts externos y el *clickjacking* |
| `Strict-Transport-Security` | Fuerza HTTPS |
| `X-Content-Type-Options: nosniff` | Evita que el navegador interprete archivos con un tipo distinto al declarado |
| `X-Frame-Options: DENY` | Impide incrustar el sitio en iframes |
| `Referrer-Policy` | No filtra rutas completas a otros sitios |
| `Permissions-Policy` | Desactiva cámara, micrófono, geolocalización y pagos |

### Rollback (volver a una versión anterior)

1. En Vercel, abre **Deployments**.
2. Busca el último despliegue que funcionaba y pulsa **⋯ → Promote to Production** (o **Instant Rollback**).
3. El cambio es inmediato y no requiere recompilar.
4. Después corrige el error en el código y vuelve a hacer `git push`.

El rollback de Vercel solo revierte el **frontend**. Los cambios de la base de datos se corrigen con una migración nueva. Si se perdieran datos, se usa el respaldo (ver `RESPALDO_Y_RECUPERACION.md`).

---

## 4. Operación y mantenimiento

### 4.1 Pausa automática del plan gratuito de Supabase

Supabase **pausa** los proyectos gratuitos que pasan **7 días sin actividad**. Mientras está pausado, el sitio sigue abriendo, pero el registro muestra *"No fue posible conectarse con el registro oficial"* y el verificador muestra **ERROR DE VERIFICACIÓN**.

**Cómo evitarlo:** uno o dos días antes de una demostración o sustentación:

1. Abre <https://municipioseguro.vercel.app>.
2. Pulsa **Registro** y comprueba que aparece la lista de comunicados.
3. Verifica cualquier código de la lista.

**Si ya está pausado:**

1. Entra a <https://supabase.com/dashboard> y abre el proyecto **municipioseguro**. Verás un aviso *"Project is paused"*.
2. Pulsa **Restore project** y espera unos minutos, hasta que el estado cambie a **Healthy**.
3. Los datos, las cuentas y la Edge Function se conservan. No hay que reinstalar nada.
4. Repite la comprobación anterior en el sitio.

### 4.2 Respaldos

Antes de cambios importantes (por ejemplo, una migración nueva) y, como mínimo, antes de cada entrega, ejecuta `node scripts/respaldo.mjs`. El procedimiento completo y la prueba de restauración están en [`RESPALDO_Y_RECUPERACION.md`](RESPALDO_Y_RECUPERACION.md).

### 4.3 Comprobar el despliegue después de un cambio

```powershell
npm run test:e2e
```

Ejecuta las pruebas en el navegador contra producción, en escritorio y en móvil. El resultado esperado es *"46 passed"* y *"2 skipped"* (las 2 omitidas solo aplican a escritorio).

---

## 5. Proceso de despliegue (diagrama)

No hay integración continua en GitHub Actions: las pruebas se ejecutan en el equipo del autor **antes** de cada `git push`, y después las pruebas E2E se ejecutan contra producción. Los cambios de la base de datos y de la Edge Function se instalan a mano en Supabase, porque el plan gratuito no se conecta con el repositorio.

```mermaid
flowchart TD
    A["Cambio en el código<br/>(equipo del autor)"] --> B["npm run build · npm run lint<br/>npm run typecheck · npm test"]
    B -->|"algún fallo"| A
    B -->|"todo correcto"| C{"¿Incluye una migración<br/>o la Edge Function?"}
    C -->|"sí"| D["node scripts/respaldo.mjs<br/>(respaldo previo)"]
    D --> E["Supabase SQL Editor:<br/>ejecutar solo la migración nueva<br/>· Edge Functions: Deploy updates"]
    E --> F
    C -->|"no"| F["git commit y git push a main"]
    F --> G["GitHub<br/>LuisYupari/municipioseguro"]
    G -->|"webhook"| H["Vercel: npm run build"]
    H -->|"error de compilación"| X["El despliegue anterior<br/>sigue en producción"]
    H -->|"correcto"| I["Producción<br/>municipioseguro.vercel.app"]
    G -.->|"otra rama o PR"| P["Vercel Preview<br/>(URL de prueba)"]
    I --> J["npm run test:e2e<br/>(esperado: 46 passed, 2 skipped)"]
    J -->|"falla"| K["Vercel: Instant Rollback<br/>y corregir"]
    K --> A
    J -->|"correcto"| L["Actualizar evidencias<br/>y documentación"]
```

| Paso | Herramienta | Quién | Evidencia |
|---|---|---|---|
| Pruebas locales | Vitest, ESLint, TypeScript | Autor | `npm test`: 159/159 |
| Respaldo previo | `scripts/respaldo.mjs` | Autor | `backups/` (fuera de Git) |
| Migración / Edge Function | Supabase SQL Editor y editor de funciones | Autor | Tabla de §1.8 |
| Publicación | GitHub → Vercel (automático) | Vercel | Pestaña **Deployments** |
| Verificación en producción | Playwright (Edge, escritorio y Pixel 7) | Autor | 46/46 |
| Reversión | *Instant Rollback* de Vercel; migración correctiva en la BD | Autor | §3 |

**Propuesto:** ejecutar `npm test` en GitHub Actions en cada *pull request* y aplicar las migraciones con la CLI de Supabase.
