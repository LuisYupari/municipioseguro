# Historias de usuario — MunicipioSeguro

| Elemento | Estado |
|---|---|
| 5 épicas, 12 historias (HU-01 a HU-12) y 2 tareas técnicas (T-01, T-02) | **Implementado**: las 14 historias y tareas están en *Done* en Jira (consultado el 2026-12-02) |
| Épicas MSEG-1 a MSEG-5 | **Cerradas** (*Done*) el 2026-12-02, al terminar la Fase 8 |

**Gestión:** Jira, proyecto **MSEG** (<https://luisyupari.atlassian.net>), tablero Kanban con límite WIP de 2. El tablero de Jira tiene las columnas *To Do → In Progress → Done*; la etapa «En validación» de la metodología se aplicó como criterio de salida: una historia solo pasaba a *Done* tras superar sus pruebas. La copia exportable del backlog está en [`JIRA_BACKLOG.csv`](JIRA_BACKLOG.csv).

> **Plan de Jira.** A partir del 2026-12-20, al terminar el periodo de prueba, el sitio de Jira pasa al plan gratuito (*Free*) y conserva el proyecto MSEG. La aplicación no depende de Jira. El respaldo del backlog, con las claves MSEG-1 a MSEG-19 y los criterios de aceptación, está en [`JIRA_BACKLOG.csv`](JIRA_BACKLOG.csv).

**Formato:** *Como* (actor), *quiero* (objetivo), *para* (beneficio). Los criterios de aceptación son los registrados en Jira; las pruebas que los comprueban están en [`TRAZABILIDAD.md`](TRAZABILIDAD.md).

---

## 1. Épicas

| Épica | Jira | Contenido | Historias |
|---|---|---|---|
| EP-01 Portal ciudadano | MSEG-1 | Consulta pública de comunicados, compartir y prevención del phishing, sin registro | HU-01, HU-05, HU-11 |
| EP-02 Motor de verificación | MSEG-2 | Códigos únicos, SHA-256 en el servidor y resultados diferenciados | HU-02, HU-03, HU-04 |
| EP-03 Gestión municipal | MSEG-3 | Panel del funcionario: crear, publicar, versionar y retirar comunicados | HU-07, HU-08 |
| EP-04 Ciberseguridad | MSEG-4 | Autenticación, RBAC, RLS, auditoría inmutable y control de abuso | HU-06, HU-09, HU-10 |
| EP-05 Infraestructura y despliegue | MSEG-5 | GitHub, Vercel, Supabase, respaldo y recuperación | HU-12, T-01, T-02 |

## 2. Resumen

| ID | Jira | Historia | Actor | Prioridad | Fase | Estado |
|---|---|---|---|---|---|---|
| HU-01 | MSEG-6 | Consultar comunicados oficiales | Ciudadano | Alta | 3 | Done |
| HU-02 | MSEG-7 | Verificar un comunicado mediante su código | Ciudadano | Alta | 3, 5 | Done |
| HU-03 | MSEG-8 | Comparar el contenido de un mensaje con el original | Ciudadano | Alta | 3, 5 | Done |
| HU-04 | MSEG-9 | Visualizar resultados claros de verificación | Ciudadano | Alta | 3, 5 | Done |
| HU-05 | MSEG-10 | Compartir comunicados verificados | Ciudadano | Media | 3, 5 | Done |
| HU-06 | MSEG-11 | Iniciar sesión de forma segura | Funcionario | Alta | 4 | Done |
| HU-07 | MSEG-12 | Registrar y publicar comunicados oficiales | Funcionario | Alta | 4, 5 | Done |
| HU-08 | MSEG-13 | Actualizar o retirar comunicados | Funcionario | Alta | 4 | Done |
| HU-09 | MSEG-14 | Gestionar roles y permisos | Administrador | Alta | 4 | Done |
| HU-10 | MSEG-15 | Consultar registros de auditoría | Administrador | Alta | 2, 4 | Done |
| HU-11 | MSEG-16 | Consultar recomendaciones sobre phishing | Ciudadano | Media | 3 | Done |
| HU-12 | MSEG-17 | Respaldar y recuperar información | Administrador del sistema | Media | 6 | Done |
| T-01 | MSEG-18 | Publicar el repositorio en GitHub | Autor | Alta | 7 | Done |
| T-02 | MSEG-19 | Desplegar en Vercel | Autor | Alta | 7 | Done |

---

## 3. Detalle de las historias

### HU-01 · Consultar comunicados oficiales (EP-01, MSEG-6)

**Como** ciudadano, **quiero** consultar los comunicados oficiales de mi municipalidad sin registrarme, **para** saber qué ha comunicado realmente.

Criterios de aceptación:
1. Lista pública con búsqueda por título, código o palabra clave.
2. Filtros por municipalidad, categoría, vigencia y fechas.
3. Los borradores nunca aparecen.
4. Detalle con municipalidad, fechas, categoría, código y estado.

**Implementación:** `/registro` (`RegistroPage`) con paginación y filtros en el servidor; detalle en `/c/:codigo` (`ComunicadoPage`); RLS para `anon` que excluye borradores.

### HU-02 · Verificar un comunicado mediante su código (EP-02, MSEG-7)

**Como** ciudadano, **quiero** ingresar el código de un mensaje, **para** saber si existe en el registro oficial.

Criterios de aceptación:
1. Se valida el formato `MS-XXXX-XXXX-XXXX`.
2. Se toleran minúsculas, espacios y las confusiones O/0 e I/1.
3. Un código inexistente da NO REGISTRADO, sin calificarlo de phishing.
4. Límite de 20 consultas por minuto por cliente.

**Implementación:** `/verificar` (`Verificador`), RPC `verificar_comunicado`, `privado.normalizar_codigo`, `privado.limites_solicitudes`. Además detecta el código dentro del mensaje pegado (Fase 5).

### HU-03 · Comparar el contenido de un mensaje con el original (EP-02, MSEG-8)

**Como** ciudadano, **quiero** pegar el texto recibido, **para** detectar si fue modificado.

Criterios de aceptación:
1. Normalización mínima documentada (CRLF, NFC, extremos).
2. SHA-256 calculado en el servidor.
3. Un solo carácter distinto produce DISCREPANCIA.
4. El texto del ciudadano no se almacena.
5. Búsqueda solo por texto cuando no hay código.

**Implementación:** `privado.normalizar_contenido`, `privado.calcular_hash`, `privado.quitar_pie_oficial` (migración 6), RPC `buscar_comunicado_por_contenido`.

### HU-04 · Visualizar resultados claros de verificación (EP-02, MSEG-9)

**Como** ciudadano, **quiero** entender el resultado sin conocimientos técnicos, **para** decidir si confío en el mensaje.

Criterios de aceptación:
1. Seis estados diferenciados por color e ícono.
2. La discrepancia muestra el original y recomienda no pagar.
3. NO VIGENTE indica el motivo y la versión vigente.
4. El error de conexión se distingue de NO REGISTRADO.

**Implementación:** `ResultadoVerificacion.tsx` y `ResultadoBusqueda.tsx`; contraste corregido (defecto D-02).

### HU-05 · Compartir comunicados verificados (EP-01, MSEG-10)

**Como** ciudadano, **quiero** compartir el enlace oficial de un comunicado, **para** que otros lo consulten en la fuente.

Criterios de aceptación:
1. Enlace permanente `/c/CODIGO`.
2. Botones para copiar y compartir (Web Share).
3. Código QR que abre la página oficial.

**Implementación:** `ComunicadoPage` (Copiar enlace oficial, Compartir, QR) y `Difusion.tsx` en el panel (mensaje con pie oficial, QR en PNG y SVG).

### HU-06 · Iniciar sesión de forma segura (EP-04, MSEG-11)

**Como** funcionario, **quiero** iniciar sesión, **para** acceder a mi panel.

Criterios de aceptación:
1. Supabase Auth con correo y contraseña.
2. Mensaje genérico ante credenciales inválidas.
3. Las rutas `/panel` redirigen al acceso si no hay sesión.
4. El rol y la municipalidad se leen de la base de datos, no del token.
5. Registro público de cuentas desactivado.

**Implementación:** `/acceso` (`LoginPage`), `AuthContext`, `RutaProtegida`, RPC `mi_perfil`; cierre por inactividad (30 min) y cambio de contraseña con reautenticación en **Mi cuenta** (Fase 4).

### HU-07 · Registrar y publicar comunicados oficiales (EP-03, MSEG-12)

**Como** funcionario, **quiero** crear y publicar comunicados con un código único, **para** que los ciudadanos puedan verificarlos.

Criterios de aceptación:
1. Formulario con validación y vista previa.
2. Guardar como borrador o publicar directamente.
3. Código y hash generados por el servidor en la misma transacción.
4. Auditoría automática.
5. Se muestran el código, el hash, el enlace y el QR.

**Implementación:** `ComunicadoFormPage`, `ComunicadoPanelDetallePage`, RPC `crear_comunicado`, `actualizar_borrador`, `publicar_borrador`, `eliminar_borrador`; trigger `comunicados_integridad`.

### HU-08 · Actualizar o retirar comunicados (EP-03, MSEG-13)

**Como** funcionario, **quiero** corregir o retirar un comunicado publicado sin perder trazabilidad, **para** mantener el registro al día.

Criterios de aceptación:
1. Los publicados no se editan: se crea una nueva versión con nuevo código y hash.
2. La anterior queda como «reemplazado» y enlazada.
3. El retiro exige un motivo.
4. No hay eliminación física de publicados.
5. Solo el autor o un administrador.

**Implementación:** RPC `crear_nueva_version` y `retirar_comunicado`; trigger de inmutabilidad; columna `id_comunicado_anterior`.

### HU-09 · Gestionar roles y permisos (EP-04, MSEG-14)

**Como** administrador, **quiero** gestionar los funcionarios de mi municipalidad, **para** controlar quién puede publicar.

Criterios de aceptación:
1. Alta de cuentas mediante la Edge Function (`service_role` solo en el servidor).
2. Cambio de rol y activación o desactivación.
3. Nadie puede modificar su propio rol o estado.
4. Solo usuarios de su municipalidad.
5. Un usuario desactivado pierde el acceso de inmediato.

**Implementación:** `/panel/usuarios` (`UsuariosPage`), Edge Function `crear-funcionario`, RPC `admin_cambiar_rol_usuario` y `admin_cambiar_estado_usuario`, `registrar_usuario_institucional`.

### HU-10 · Consultar registros de auditoría (EP-04, MSEG-15)

**Como** administrador, **quiero** revisar qué operaciones se realizaron y quién las hizo, **para** detectar abusos.

Criterios de aceptación:
1. La auditoría la generan triggers.
2. Es inmutable, incluso para el propietario de la base de datos.
3. Filtros por usuario, fecha y acción.
4. Solo administradores de la misma municipalidad.

**Implementación:** `/panel/auditoria` (`AuditoriaPage`) con paginación en el servidor; triggers de auditoría (migración 2); política RLS de solo lectura para el administrador.

### HU-11 · Consultar recomendaciones sobre phishing (EP-01, MSEG-16)

**Como** ciudadano, **quiero** aprender a reconocer mensajes fraudulentos, **para** protegerme.

Criterios de aceptación:
1. Centro de prevención con seis temas: mensajes fraudulentos, enlaces sospechosos, suplantación, pagos falsos, datos personales y verificación oficial.
2. Recomendaciones en la página de inicio.

**Implementación:** `/prevencion` (`PrevencionPage`) y sección «Recomendaciones de seguridad» en `HomePage`.

### HU-12 · Respaldar y recuperar información (EP-05, MSEG-17)

**Como** administrador del sistema, **quiero** respaldar y restaurar la base de datos, **para** recuperarme de una pérdida de datos.

Criterios de aceptación:
1. Procedimiento de respaldo documentado.
2. Prueba real de restauración.
3. Respaldos fuera del repositorio.

**Implementación:** `scripts/respaldo.mjs`, `scripts/restaurar-prueba.mjs`; procedimiento en [`RESPALDO_Y_RECUPERACION.md`](RESPALDO_Y_RECUPERACION.md).

### T-01 · Publicar el repositorio en GitHub (EP-05, MSEG-18)

Criterios: `.env` excluido; README con instrucciones. **Resultado:** <https://github.com/LuisYupari/municipioseguro> (público).

### T-02 · Desplegar en Vercel (EP-05, MSEG-19)

Criterios: URL pública verificada; encabezados de seguridad; procedimiento de *rollback* documentado. **Resultado:** <https://municipioseguro.vercel.app>, con despliegue automático desde `main` ([`DESPLIEGUE.md`](DESPLIEGUE.md)).

---

## 4. Fuera del alcance (Propuesto)

Ideas que surgieron durante el proyecto y no se implementaron. No tienen historia en Jira.

| Idea | Motivo para dejarla fuera |
|---|---|
| Segundo factor (MFA) para funcionarios | Prioridad tras el MVP; ver riesgo R-1 en [`MODELO_DE_AMENAZAS.md`](MODELO_DE_AMENAZAS.md) |
| Suscripción institucional y pagos (S/ 300 al mes, referencial) | Propuesta académica del modelo B2G; no se implementan pagos |
| Firma digital de comunicados | Requiere certificados de la municipalidad |
| Respaldo automático diario | El plan gratuito no lo incluye; ver `RESPALDO_Y_RECUPERACION.md` |
| Notificaciones a ciudadanos (suscripción por SMS o WhatsApp) | Costo y tratamiento de datos personales |
