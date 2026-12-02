# Matriz de trazabilidad — MunicipioSeguro

| Elemento | Estado |
|---|---|
| Trazabilidad requisitos funcionales → historias → implementación → pruebas → evidencia | **Implementado** |
| Trazabilidad de los requisitos de seguridad (reglas de seguridad del proyecto) | **Implementado** |
| Trazabilidad casos de uso ↔ historias | **Implementado** |

**Cómo leer la matriz.** Cada fila parte de un requisito y llega a la prueba que lo comprueba. Todas las pruebas citadas se ejecutaron y se superaron el 2026-12-02; no se cita ninguna prueba que no exista.

**Fuentes:**
- pruebas automáticas locales: `tests/unit/` y `tests/db/` (159 pruebas, `npm test`);
- pruebas en Supabase real: IDs AUT, RLS, GES, DES, EDG y PUB ([`evidencias/2026-12-02_pruebas_autenticadas.md`](evidencias/2026-12-02_pruebas_autenticadas.md), 36/36);
- pruebas E2E en producción: IDs E2E y A11Y ([`RESULTADOS_DE_PRUEBAS.md`](RESULTADOS_DE_PRUEBAS.md) §4, 46/46);
- restauración: [`evidencias/2026-12-02_restauracion.md`](evidencias/2026-12-02_restauracion.md) (13/13).

---

## 1. Requisitos funcionales

| Req. | Descripción | HU (Jira) | Frontend | Base de datos / servidor | Pruebas locales | Pruebas reales / E2E | Estado |
|---|---|---|---|---|---|---|---|
| RF-01 | Consultar el registro público sin cuenta, con búsqueda, filtros y paginación | HU-01 (MSEG-6) | `RegistroPage`, `HomePage`, `services/comunicados.ts` | RLS `anon` sobre `comunicados` (migración 3) | `rls.test.ts` («consulta comunicados públicos pero NUNCA borradores») | E2E-01, E2E-09, GES-02 | Implementado |
| RF-02 | Ver el detalle de un comunicado con su estado y versión vigente | HU-01, HU-05 | `ComunicadoPage` (`/c/:codigo`) | `privado.vigencia()` | `verificacion.test.ts` (reemplazado indica versión vigente) | E2E-10 | Implementado |
| RF-03 | Verificar por código, tolerando minúsculas, espacios y O/0, I/1 | HU-02 (MSEG-7) | `Verificador.tsx` | `verificar_comunicado`, `privado.normalizar_codigo` | `integridad.test.ts` (normaliza códigos), `verificacion.test.ts` | E2E-02, E2E-08 | Implementado |
| RF-04 | Detectar el código dentro del mensaje pegado | HU-02 | `extraerCodigo` (`lib/pieOficial.ts`) | — | `difusion.test.tsx` («código dentro del mensaje pegado») | E2E-04 | Implementado |
| RF-05 | Comparar el texto recibido con el original (SHA-256 en el servidor) | HU-03 (MSEG-8) | `Verificador.tsx` | `privado.normalizar_contenido`, `privado.calcular_hash` | `verificacion.test.ts` (un solo dígito distinto), `integridad.test.ts` (paridad TS/SQL) | E2E-03, E2E-05, PUB-02 | Implementado |
| RF-06 | Reconocer el pie oficial de difusión sin abrir la puerta a ataques | HU-03 | `lib/pieOficial.ts` | `privado.quitar_pie_oficial` (migración 6) | `pie-oficial.test.ts` | E2E-04, PUB-02 | Implementado |
| RF-07 | Buscar por texto cuando no hay código | HU-03 | `ResultadoBusqueda.tsx` | `buscar_comunicado_por_contenido` | `verificacion.test.ts` (coincidencia exacta, SIN_COINCIDENCIAS) | — | Implementado |
| RF-08 | Seis resultados diferenciados, comprensibles y accesibles | HU-04 (MSEG-9) | `ResultadoVerificacion.tsx` | Resultados de `verificar_comunicado` | `verificador.test.tsx` | E2E-02 a E2E-07, A11Y (discrepancia) | Implementado |
| RF-09 | Compartir: enlace permanente, Web Share y QR | HU-05 (MSEG-10) | `ComunicadoPage`, `Difusion.tsx` (qrcode.react) | — | `difusion.test.tsx` | E2E-10 | Implementado |
| RF-10 | Centro de prevención del phishing | HU-11 (MSEG-16) | `PrevencionPage`, `HomePage` | — | `app-shell.test.tsx` | E2E-11, A11Y `/prevencion` | Implementado |
| RF-11 | Iniciar sesión; panel protegido; rol leído de la BD | HU-06 (MSEG-11) | `LoginPage`, `AuthContext`, `RutaProtegida` | Supabase Auth, `mi_perfil()` | `panel.test.tsx` (sin sesión redirige), `rls.test.ts` (JWT manipulado) | AUT-01 a AUT-05, E2E-20, E2E-21 | Implementado |
| RF-12 | Cambiar la contraseña con reautenticación | HU-06 | `MiCuentaPage`, `lib/contrasena.ts` | Supabase Auth (mínimo 10) | `panel.test.tsx` (valida y reautentica), `utilidades-panel.test.ts` (política de contraseñas) | — | Implementado |
| RF-13 | Cerrar la sesión tras 30 minutos de inactividad | HU-06 | `useInactividad`, `PanelLayout` | — | `panel.test.tsx` (avisa y cierra) | — | Implementado |
| RF-14 | Crear borradores y publicar con código y hash del servidor | HU-07 (MSEG-12) | `ComunicadoFormPage`, `ComunicadoPanelDetallePage` | `crear_comunicado`, `publicar_borrador`, trigger `comunicados_integridad` | `gestion.test.ts` (publica, flujo de borrador, valida datos) | GES-01, GES-03, PUB-01 | Implementado |
| RF-15 | Difundir el mensaje oficial y descargar el QR (PNG/SVG) | HU-05, HU-07 | `Difusion.tsx` | — | `difusion.test.tsx` | — (revisión visual con capturas) | Implementado |
| RF-16 | Nueva versión: la anterior pasa a «reemplazado» | HU-08 (MSEG-13) | `ComunicadoFormPage` (modo versión) | `crear_nueva_version` | `gestion.test.ts` (nueva versión) | PUB-03 | Implementado |
| RF-17 | Retirar con motivo obligatorio | HU-08 | `ComunicadoPanelDetallePage` (diálogo) | `retirar_comunicado` | `gestion.test.ts` (retira con motivo) | PUB-04, E2E-07 (vencido) | Implementado |
| RF-18 | Dar de alta funcionarios con contraseña temporal | HU-09 (MSEG-14) | `UsuariosPage` | Edge Function `crear-funcionario`, `registrar_usuario_institucional` | `gestion.test.ts` (solo `service_role`) | EDG-01 a EDG-03 | Implementado |
| RF-19 | Cambiar rol y activar o desactivar usuarios | HU-09 | `UsuariosPage` | `admin_cambiar_rol_usuario`, `admin_cambiar_estado_usuario` | `gestion.test.ts`, `panel.test.tsx` (confirmación) | RLS-08 a RLS-10, DES-01 a DES-03 | Implementado |
| RF-20 | Consultar la auditoría con filtros y paginación | HU-10 (MSEG-15) | `AuditoriaPage` | Triggers de auditoría, RLS de solo lectura | `integridad.test.ts`, `panel.test.tsx` (nombres legibles) | RLS-03, RLS-05, GES-06, PUB-06 | Implementado |
| RF-21 | Ver estadísticas reales de la municipalidad | HU-07, HU-10 | `ResumenPage` | `estadisticas_municipalidad()` | `gestion.test.ts` (conteos reales) | — | Implementado |
| RF-22 | Respaldar y restaurar las 5 entidades | HU-12 (MSEG-17) | — | `scripts/respaldo.mjs`, `scripts/restaurar-prueba.mjs` | `restauracion.test.ts` | Restauración 13/13 | Implementado (restauración en un 2.º proyecto Supabase: **Pendiente**) |
| RF-23 | Publicar el repositorio y desplegar | T-01, T-02 (MSEG-18, 19) | `vercel.json` | — | — | E2E-22 (cabeceras), suite E2E en producción | Implementado |

## 2. Requisitos de seguridad (reglas de seguridad del proyecto)

| Req. | Requisito | Control | Prueba | Estado |
|---|---|---|---|---|
| RS-01 | La `service_role` nunca en el frontend ni en `VITE_*` | `src/lib/env.ts` rechaza `sb_secret_` y JWT `service_role`; la clave solo vive en la Edge Function | `env.test.ts` | Implementado |
| RS-02 | Autorización en la BD, no en el navegador | RLS en las 5 tablas; escrituras solo por RPC | `integridad.test.ts` (RLS activado), `rls.test.ts`, RLS-01 a RLS-13 | Implementado |
| RS-03 | No basar la autorización en `user_metadata` | Funciones de contexto leen `public.usuarios` | `rls.test.ts` (JWT con metadatos manipulados) | Implementado |
| RS-04 | Hash y código generados por el servidor; publicación en una transacción | Trigger `comunicados_integridad` | `integridad.test.ts` (el hash lo calcula la BD), PUB-01 | Implementado |
| RS-05 | Sin edición silenciosa: versionado | Trigger de inmutabilidad; `crear_nueva_version` | `integridad.test.ts`, PUB-03, PUB-05 | Implementado |
| RS-06 | Sin borrado físico de publicados | Trigger y privilegios | `integridad.test.ts` («no permite eliminar físicamente un publicado»), `gestion.test.ts` | Implementado |
| RS-07 | Auditoría solo por inserción confiable; sin UPDATE/DELETE | Trigger que bloquea UPDATE, DELETE y TRUNCATE | `integridad.test.ts`, RLS-12, restauración | Implementado |
| RS-08 | Funciones `SECURITY DEFINER` con `search_path = ''`, `revoke` y `grant` mínimo | Migraciones 2 a 6 | `integridad.test.ts` (search_path), `rls.test.ts` (funciones de personal), RLS-13 | Implementado |
| RS-09 | Prohibido `dangerouslySetInnerHTML`, `innerHTML` y `eval` | Reglas ESLint; CSP `script-src 'self'` | `npm run lint`, `gestion.test.ts` (HTML como texto), E2E-23 | Implementado |
| RS-10 | No visitar enlaces ni almacenar el texto del ciudadano | Diseño del verificador | `verificacion.test.ts` («no almacena la IP en claro ni el contenido») | Implementado |
| RS-11 | Límites de tamaño y de abuso en el endpoint público | 10 000 caracteres; 20/min y 300/h | `verificacion.test.ts` (límite y tamaño) | Implementado |
| RS-12 | Errores comprensibles y sin detalles internos | Mensajes en español; la Edge Function solo reenvía errores propios | AUT-04, GES-03, EDG-02 | Implementado |
| RS-13 | Cabeceras de seguridad y HTTPS | `vercel.json` (CSP, HSTS, `X-Frame-Options`, etc.) | E2E-22 | Implementado |
| RS-14 | Aislamiento entre municipalidades | Claves foráneas compuestas + RLS | `integridad.test.ts` (FK compuestas), RLS-02, RLS-10, RLS-11 | Implementado |
| RS-15 | Accesibilidad WCAG 2.1 AA | Contraste, nombres accesibles, foco visible, `useId` | `accesibilidad-panel.test.tsx`, A11Y en E2E | Implementado |

## 3. Casos de uso ↔ historias ↔ épicas

| Caso de uso ([`ARQUITECTURA.md`](ARQUITECTURA.md) §4) | Historia | Épica | Actor |
|---|---|---|---|
| CU-01 Consultar el registro oficial | HU-01 | EP-01 | Ciudadano |
| CU-02 Verificar por código | HU-02 | EP-02 | Ciudadano |
| CU-03 Comparar el texto recibido | HU-03 | EP-02 | Ciudadano |
| CU-04 Ver el resultado y el original | HU-04 | EP-02 | Ciudadano |
| CU-05 Compartir enlace o QR | HU-05 | EP-01 | Ciudadano |
| CU-06 Iniciar sesión / cambiar contraseña | HU-06 | EP-04 | Funcionario |
| CU-07 Crear y publicar comunicados | HU-07 | EP-03 | Funcionario |
| CU-08 Crear nueva versión o retirar | HU-08 | EP-03 | Funcionario |
| CU-09 Gestionar funcionarios y roles | HU-09 | EP-04 | Administrador |
| CU-10 Consultar la auditoría | HU-10 | EP-04 | Administrador |
| CU-11 Consultar el centro de prevención | HU-11 | EP-01 | Ciudadano |
| CU-13 Difundir mensaje oficial y QR | HU-05, HU-07 | EP-01, EP-03 | Funcionario |
| (sin caso de uso de usuario final) | HU-12 | EP-05 | Administrador del sistema |

## 4. Defectos ↔ requisitos

| Defecto ([`RESULTADOS_DE_PRUEBAS.md`](RESULTADOS_DE_PRUEBAS.md) §2) | Requisito afectado | Verificación de la corrección |
|---|---|---|
| D-01 `id` duplicado en el verificador | RF-05, RS-15 | E2E-03 a E2E-05, A11Y |
| D-02 Contraste insuficiente | RF-08, RS-15 | A11Y en las 6 páginas |
| D-03 Botón de búsqueda sin nombre en móvil | RF-01, RS-15 | A11Y `/registro` (móvil) |
| D-04 CORS `*` en la Edge Function | RF-18, RS-02 | EDG-03 |
| D-05 Tabla de usuarios desbordada en celular | RF-19 | `panel.test.tsx` + captura |
| D-06 Menú del panel cortado en celular | RF-11 | Captura en celular |
| D-07 Código partido en dos líneas | RF-14 | Captura en celular |
| D-08 Etiqueta de estado estirada | RF-14 | Captura en celular |
| D-09 Nombres internos en la auditoría | RF-20 | `panel.test.tsx` |

## 5. Cobertura

- Los 23 requisitos funcionales y los 15 de seguridad tienen al menos una prueba automática o una evidencia observada.
- Las 12 historias tienen pruebas asociadas (ver también [`PLAN_DE_PRUEBAS.md`](PLAN_DE_PRUEBAS.md) §5).
- Excepciones: RF-15 se comprobó con pruebas de componentes y revisión visual, no con E2E, porque necesita sesión; RF-22 tiene pendiente la restauración en un segundo proyecto Supabase.
