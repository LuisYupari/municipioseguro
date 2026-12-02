# Despliegue — MunicipioSeguro

| Sección | Estado |
|---|---|
| 1. Supabase (base de datos y autenticación) | Ejecutado: migraciones 1–4 y seed validados (ver `docs/evidencias/`). Migración 5 y Edge Function pendientes |
| 2. GitHub | Hecho: <https://github.com/LuisYupari/municipioseguro> (público) |
| 3. Vercel | Proyecto `municipioseguro` creado e integrado con GitHub (rama `main`) |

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

   Esto crea `supabase/dist/instalacion.sql`, que contiene todas las migraciones en orden.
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

### 1.6 Conectar el frontend

1. En **Project Settings → API Keys**, copia la clave **Publishable** (`sb_publishable_...`). Si tu proyecto solo muestra claves *legacy*, copia la **anon public**.
2. En **Project Settings → Data API**, copia la **Project URL**.
3. En la carpeta del proyecto ejecuta:

   ```powershell
   Copy-Item .env.example .env.local
   ```

4. Edita `.env.local` y reemplaza `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` por los valores copiados.

### 1.7 Gestión de funcionarios desde el panel (Fase 4)

1. **Migración 5.** En **SQL Editor → New query**, pega el contenido de `supabase/migrations/20261201000500_registro_funcionarios.sql` y pulsa **Run**. Debe mostrar *Success. No rows returned*.
2. **Edge Function.**
   - En **Edge Functions → Deploy a new function → Via Editor**, escribe el nombre `crear-funcionario` (exactamente así).
   - Borra el código de ejemplo, pega el contenido de `supabase/functions/crear-funcionario/index.ts` y pulsa **Deploy function**.
   - No hace falta configurar secretos: Supabase entrega `SUPABASE_SERVICE_ROLE_KEY` solo al servidor de la función.
   - **Actualizar la función** (cada vez que cambie `index.ts`): en **Edge Functions → crear-funcionario → Code**, reemplaza todo el código por el del archivo y pulsa **Deploy updates**.
   - CORS: la función solo responde a `municipioseguro.vercel.app`, a las vistas previas de Vercel de este proyecto y a `localhost:5173`. Para otro dominio, crea el secreto `ORIGENES_PERMITIDOS` (lista separada por comas).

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
