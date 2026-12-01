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
| 2 | Base de datos (Supabase/PostgreSQL) | ✅ Implementada y probada localmente · ⏳ instalación en Supabase |
| 3 | Portal ciudadano (incluye la interfaz del verificador) | ✅ Implementada |
| 4 | Autenticación y paneles | ✅ Implementada |
| 5 | Motor de verificación | ⏳ Pendiente |
| 6 | Validación y ciberseguridad | ⏳ Pendiente |
| 7 | Despliegue (GitHub + Vercel) | ✅ Implementada y verificada |
| 8 | Entrega y documentación | ⏳ Pendiente |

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
tests/          Pruebas unitarias, RLS y E2E
docs/           Documentación académica
```

## Documentación

La documentación académica completa se genera en `docs/` a medida que avanzan las fases.
