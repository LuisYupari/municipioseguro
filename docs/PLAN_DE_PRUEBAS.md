# Plan de pruebas — MunicipioSeguro

| Sección | Estado |
|---|---|
| Pruebas unitarias y de componentes (Vitest + React Testing Library) | **Implementado** y ejecutado |
| Pruebas de base de datos, RLS y funciones (PGlite) | **Implementado** y ejecutado |
| Pruebas autenticadas contra Supabase real | **Implementado** y ejecutado por el autor |
| Pruebas E2E en navegador real, escritorio y móvil (Playwright) | **Implementado** y ejecutado contra producción |
| Accesibilidad automática WCAG 2.1 AA (axe-core) | **Implementado** y ejecutado |
| Respaldo y prueba de restauración | **Implementado** y ejecutado (ver `RESPALDO_Y_RECUPERACION.md`) |
| Pruebas de carga / estrés | **Propuesto** (fuera del alcance del MVP académico) |
| Pentest externo | **Propuesto** |

Los resultados observados están en [`RESULTADOS_DE_PRUEBAS.md`](RESULTADOS_DE_PRUEBAS.md).
Las evidencias con fecha están en [`evidencias/`](evidencias/).

## 1. Objetivo

Comprobar, con pruebas repetibles, cuatro cosas:

1. **Funcionalidad:** las historias de usuario HU-01 a HU-12 cumplen sus criterios de aceptación.
2. **Seguridad:** la autorización se impone en la base de datos (RLS y funciones), no en el navegador. Esto cubre el aislamiento entre municipalidades, el bloqueo de la escalada de privilegios, la auditoría inmutable y la integridad SHA-256.
3. **Accesibilidad:** el portal y el panel cumplen WCAG 2.1 nivel AA, tanto en las reglas automáticas como al usarse con el teclado.
4. **Recuperación:** un respaldo real se puede restaurar sin perder datos ni romper la integridad.

## 2. Niveles de prueba

| Nivel | Herramienta | Dónde se ejecuta | Comando | Qué cubre |
|---|---|---|---|---|
| Unitario y componentes | Vitest + RTL (jsdom) | Local | `npm test` | Normalización, extracción del código, validación de contraseñas, filtros, verificador, panel, difusión y QR |
| Base de datos | Vitest + PGlite + `tests/db/supabase-stub.sql` | Local (PostgreSQL en memoria) | `npm run test:db` (incluido en `npm test`) | Migraciones, restricciones, RLS por rol, funciones `SECURITY DEFINER`, triggers de auditoría, motor de verificación, control de abuso, pie oficial y restauración |
| Accesibilidad del panel | axe-core sobre componentes renderizados | Local | `npm test` | Formularios, tablas, diálogos y páginas del panel (requieren sesión) |
| Integración real | `scripts/pruebas-supabase-real.mjs` | Supabase real (proyecto de demostración) | `node scripts/pruebas-supabase-real.mjs [--con-publicacion]` | Inicio de sesión, RLS con sesiones reales, Edge Function, CORS, ciclo publicar → versionar → retirar |
| Extremo a extremo | Playwright (Microsoft Edge), proyectos *escritorio* y *móvil* (Pixel 7) | Producción (`E2E_URL` configurable) | `npm run test:e2e` | Flujos del ciudadano, cabeceras de seguridad, protección XSS, rutas protegidas y accesibilidad de páginas públicas |
| Recuperación | `scripts/respaldo.mjs` + `scripts/restaurar-prueba.mjs` | Supabase real → base nueva y vacía | ver `RESPALDO_Y_RECUPERACION.md` | Integridad del respaldo, conteos, hashes, relaciones, auditoría inmutable |

## 3. Datos y entornos de prueba

- **Datos:** municipalidades **ficticias** marcadas como demostración ("Nueva Esperanza" y "Los Álamos"). No se usan datos personales reales.
- **Cuentas:** tres cuentas de demostración (administrador y funcionario de una municipalidad, y un funcionario de la otra). Sus contraseñas se guardan solo en `.env.pruebas.local`, que está excluido de Git. El script de pruebas no las imprime ni las guarda.
- **Entornos:**
  - **Local:** PGlite reproduce los roles y privilegios de Supabase (`anon`, `authenticated`, `service_role`).
  - **Producción:** https://municipioseguro.vercel.app más el proyecto Supabase.
  - **Limitación:** existe un solo proyecto Supabase, de modo que las pruebas reales se ejecutan sobre datos de demostración del entorno publicado. Con `--con-publicacion` queda un comunicado de prueba reemplazado y retirado en el registro público. No se puede borrar, por diseño, porque los comunicados publicados nunca se eliminan físicamente.
- **Nota del entorno E2E:** el antivirus del equipo del autor inyecta scripts y mantiene conexiones abiertas en el navegador. Para que las pruebas sean deterministas, la fixture `tests/e2e/fixtures.ts` bloquea los hosts ajenos a la aplicación y a Supabase, y espera contenido visible en vez de `networkidle`.

## 4. Criterios de entrada y salida

- **Entrada:** `npm run build`, `npm run lint` y `npm run typecheck` terminan sin errores, y la migración más reciente está instalada en Supabase.
- **Salida (fase aprobada):**
  - el 100 % de las pruebas automáticas superadas;
  - cero violaciones WCAG 2.1 AA detectadas por axe;
  - una restauración real verificada;
  - cada fallo corregido o documentado como limitación.

## 5. Trazabilidad con las historias de usuario

La matriz completa, que une cada requisito funcional y de seguridad con su implementación, sus pruebas y su evidencia, está en [`TRAZABILIDAD.md`](TRAZABILIDAD.md).

| HU | Pruebas |
|---|---|
| HU-01 Consultar comunicados | E2E-01, E2E-09, E2E-10, GES-02, `tests/db/rls.test.ts` |
| HU-02 Verificar por código | E2E-02, E2E-06, E2E-08, `tests/db/verificacion.test.ts` (incluido el límite de 20 consultas por minuto) |
| HU-03 Comparar contenido | E2E-03, E2E-04, E2E-05, PUB-02, `tests/db/pie-oficial.test.ts` |
| HU-04 Resultados claros | E2E-02 a E2E-07, A11Y (resultado de discrepancia) |
| HU-05 Compartir | E2E-10, `tests/unit/difusion.test.tsx` |
| HU-06 Iniciar sesión | AUT-01 a AUT-05, E2E-20, E2E-21 |
| HU-07 Registrar y publicar | GES-01, GES-03, RLS-06, PUB-01, `tests/db/gestion.test.ts` |
| HU-08 Actualizar o retirar | GES-04, GES-05, RLS-11, PUB-03 a PUB-05 |
| HU-09 Roles y permisos | RLS-04, RLS-05, RLS-07 a RLS-10, RLS-13, DES-01, DES-02, EDG-01 a EDG-03 |
| HU-10 Auditoría | RLS-03, RLS-12, GES-06, DES-03, PUB-06, `tests/db/integridad.test.ts` |
| HU-11 Prevención | E2E-11, A11Y `/prevencion` |
| HU-12 Respaldo y recuperación | `tests/db/restauracion.test.ts` y la restauración del respaldo real |
