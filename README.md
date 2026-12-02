# MunicipioSeguro

**Verifica antes de confiar.**

Plataforma digital para la verificación de comunicaciones municipales y la prevención del
phishing en gobiernos locales de bajos recursos en Lima.

> ⚠️ **Proyecto académico de demostración.** La municipalidad y los comunicados son ficticios.
> MunicipioSeguro no es un servicio oficial de ninguna municipalidad real.

| | |
|---|---|
| Autor | Luis Eduardo Yupari Chaccha |
| Curso | Proyecto Para Computación II |
| Docente | Victor Leonardo Francia Rios |
| Contexto | Lima, Perú |

**Aplicación publicada:** <https://municipioseguro.vercel.app>

## Estado del proyecto

| Fase | Descripción | Estado |
|---|---|---|
| 1 | Inicialización | ✅ Implementada |
| 2 | Base de datos (Supabase/PostgreSQL, RLS, SHA-256, auditoría) | ✅ Implementada y validada en Supabase real |
| 3 | Portal ciudadano (registro, verificador, enlace permanente, QR, prevención) | ✅ Implementada |
| 4 | Autenticación y paneles de funcionario y administrador | ✅ Implementada |
| 5 | Motor de verificación (códigos, SHA-256, pie oficial, difusión) | ✅ Implementada |
| 6 | Validación y ciberseguridad | ✅ 159 pruebas locales, 36/36 en Supabase real, 46/46 E2E en producción, 0 violaciones WCAG 2.1 AA, restauración 13/13 |
| 7 | Despliegue (GitHub + Vercel + Supabase) | ✅ Implementada |
| 8 | Entrega: documentación, trazabilidad, manuales y sustentación | ✅ Implementada |

**Limitaciones principales:** datos y municipalidad ficticios; SHA-256 da integridad respecto del
registro oficial, pero no es una firma digital; un solo proyecto Supabase en plan gratuito
(se pausa tras 7 días sin uso); sin MFA. Lista completa en
[docs/GUIA_DE_SUSTENTACION.md](docs/GUIA_DE_SUSTENTACION.md) §7.

## Tecnologías

React 19 · Vite 8 · TypeScript 6 · Tailwind CSS 4 · React Router 8 · lucide-react · zod ·
Supabase (Auth + PostgreSQL + RLS) · Vitest · React Testing Library · Vercel.

## Requisitos

- Node.js 20 o superior (desarrollado con Node 26) y npm.
- Git.
- Una cuenta gratuita de [Supabase](https://supabase.com) (a partir de la Fase 2).

## Instalación local

```powershell
npm install
```

```powershell
Copy-Item .env.example .env.local
```

Edita `.env.local` con la URL y la clave **publicable** de tu proyecto Supabase.
Nunca coloques allí la `service_role key`.

```powershell
npm run dev
```

Abre `http://localhost:5173`.

## Scripts

| Comando | Acción |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Verificación de tipos y compilación de producción en `dist/` |
| `npm run preview` | Sirve localmente la compilación |
| `npm run lint` | Análisis estático (incluye reglas anti-XSS) |
| `npm run typecheck` | Verificación de tipos TypeScript |
| `npm test` | Todas las pruebas (Vitest): frontend y base de datos |
| `npm run test:db` | Solo pruebas de base de datos (migraciones, RLS, verificación) |
| `npm run db:paquete` | Genera `supabase/dist/instalacion.sql` para el SQL Editor de Supabase |
| `npm run test:e2e` | Pruebas en el navegador (Edge) contra producción, en escritorio y móvil |

Guía de configuración de Supabase: [docs/DESPLIEGUE.md](docs/DESPLIEGUE.md).
Modelo de datos: [docs/BASE_DE_DATOS.md](docs/BASE_DE_DATOS.md).

## Estructura

```
src/
  components/   Componentes reutilizables (marca, layout, UI)
  pages/        Páginas enrutadas
  features/     Módulos por dominio (verificación, comunicados, usuarios…)
  hooks/        Hooks de React
  services/     Acceso a Supabase
  lib/          Utilidades (entorno, cliente Supabase)
  types/        Tipos TypeScript
supabase/
  migrations/   Migraciones SQL versionadas
  functions/    Edge Functions
tests/          Pruebas unitarias, de base de datos (RLS) y E2E
scripts/        Pruebas en Supabase real, respaldo, restauración y capturas
docs/           Documentación académica (img/: capturas de los manuales)
```

## Documentación

Todo está en español y distingue lo **Implementado**, lo **Propuesto** y lo **Pendiente**.

| Documento | Contenido |
|---|---|
| [ARQUITECTURA.md](docs/ARQUITECTURA.md) | 3 capas, 3 actores, componentes y decisiones; diagramas de arquitectura lógica, física y casos de uso |
| [BASE_DE_DATOS.md](docs/BASE_DE_DATOS.md) | 5 entidades, diagrama entidad-relación, diccionario de datos, RLS y funciones |
| [SEGURIDAD.md](docs/SEGURIDAD.md) | Motor de verificación, secuencias de publicación y verificación, tríada CIA |
| [MODELO_DE_AMENAZAS.md](docs/MODELO_DE_AMENAZAS.md) | Activos, STRIDE, OWASP Top 10 y riesgos residuales |
| [HISTORIAS_DE_USUARIO.md](docs/HISTORIAS_DE_USUARIO.md) | Épicas, HU-01 a HU-12, tareas y criterios de aceptación (Jira MSEG) |
| [TRAZABILIDAD.md](docs/TRAZABILIDAD.md) | Requisitos → historias → implementación → pruebas → evidencia |
| [PLAN_DE_PRUEBAS.md](docs/PLAN_DE_PRUEBAS.md) · [RESULTADOS_DE_PRUEBAS.md](docs/RESULTADOS_DE_PRUEBAS.md) | Método y resultados observados; evidencias con fecha en [docs/evidencias](docs/evidencias) |
| [DESPLIEGUE.md](docs/DESPLIEGUE.md) | Supabase, GitHub, Vercel, operación y diagrama del proceso de despliegue |
| [RESPALDO_Y_RECUPERACION.md](docs/RESPALDO_Y_RECUPERACION.md) | Respaldo, prueba de restauración y recuperación ante desastres |
| [MANUAL_DE_USUARIO.md](docs/MANUAL_DE_USUARIO.md) | Guía para el ciudadano |
| [MANUAL_ADMINISTRATIVO.md](docs/MANUAL_ADMINISTRATIVO.md) | Guía para funcionarios y administradores |
| [GUIA_DE_SUSTENTACION.md](docs/GUIA_DE_SUSTENTACION.md) · [DEMO.md](docs/DEMO.md) | Exposición, demostración, preguntas probables, limitaciones y estado real |
| [JIRA_BACKLOG.csv](docs/JIRA_BACKLOG.csv) | Backlog exportable con las claves de Jira |

