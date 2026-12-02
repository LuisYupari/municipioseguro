# Modelo de amenazas — MunicipioSeguro

| Sección | Estado |
|---|---|
| Activos, actores de amenaza y límites de confianza | **Implementado** (análisis) |
| Análisis STRIDE por componente | **Implementado** (análisis). Los controles citados están implementados y probados |
| Análisis frente a OWASP Top 10 (2021) | **Implementado** (análisis) |
| Riesgos residuales y controles propuestos | Documentado. Los controles de §6 son **Propuestos** |

**Método:** STRIDE (Microsoft) aplicado a cada componente del diagrama de flujo de datos, más una revisión de las diez categorías de OWASP Top 10:2021. Cada control remite a su implementación y, cuando existe, a la prueba que lo comprueba. Los identificadores de prueba (AUT, RLS, GES, DES, EDG, PUB, E2E) son los de [`RESULTADOS_DE_PRUEBAS.md`](RESULTADOS_DE_PRUEBAS.md).

**Fecha del análisis:** 2026-12-02, sobre la versión publicada en <https://municipioseguro.vercel.app>.

---

## 1. Qué se protege (activos)

| ID | Activo | Por qué importa | Pilar CIA |
|---|---|---|---|
| AC-1 | **Integridad del registro oficial**: texto, código, hash, estado y vigencia de cada comunicado | Si un atacante pudiera alterarlo, el verificador daría por bueno un mensaje falso. Es el activo central | Integridad |
| AC-2 | **Cuentas institucionales** (funcionarios y administradores) | Quien controle una cuenta puede publicar comunicados con apariencia oficial | Confidencialidad, integridad |
| AC-3 | **Rol y municipalidad** de cada usuario | Cambiarlos permitiría escalar privilegios o publicar en otra municipalidad | Integridad |
| AC-4 | **Auditoría** | Es la prueba de quién hizo qué; sin ella no se pueden investigar incidentes | Integridad, no repudio |
| AC-5 | **Privacidad del ciudadano**: el texto que pega y su IP | Los mensajes pueden contener datos personales | Confidencialidad |
| AC-6 | **Disponibilidad del verificador** | Si no responde, el ciudadano no puede comprobar un mensaje en el momento en que lo recibe | Disponibilidad |
| AC-7 | **Secretos**: clave `service_role`, contraseña de la base de datos, respaldos | Dan acceso total a los datos | Confidencialidad |

## 2. Quién podría atacar (actores de amenaza)

| Actor | Motivación | Capacidad supuesta |
|---|---|---|
| **Estafador externo** | Hacer creer que un mensaje falso es oficial para cobrar pagos o robar datos | Envía mensajes masivos, crea sitios parecidos, conoce las herramientas habituales del navegador y de la API |
| **Atacante automatizado** | Enumerar códigos, saturar el verificador, probar contraseñas | Scripts que llaman a la API pública con la clave publicable (que es pública) |
| **Funcionario malintencionado o con la cuenta robada** | Publicar en otra municipalidad, escalar a administrador, borrar rastros | Tiene una sesión válida y puede manipular el JavaScript del navegador o llamar directamente a la API |
| **Administrador de otra municipalidad** | Ver o modificar datos de una municipalidad que no es la suya | Sesión válida de administrador |

Fuera del alcance: el compromiso de la infraestructura de Vercel, Supabase o GitHub, y el robo físico del equipo del autor.

## 3. Diagrama de flujo de datos y límites de confianza

```mermaid
flowchart LR
    subgraph Z0["Zona no confiable: Internet"]
        CIU([Ciudadano])
        FUN([Funcionario / Administrador])
        ATK([Atacante])
    end

    subgraph Z1["Límite 1: navegador (código público, manipulable)"]
        SPA["SPA React<br/>clave publicable"]
    end

    subgraph Z2["Límite 2: API de Supabase (confiable)"]
        AUTH["Auth"]
        RPC["Funciones RPC<br/>SECURITY DEFINER"]
        EF["Edge Function<br/>service_role"]
    end

    subgraph Z3["Límite 3: base de datos (confiable)"]
        DB[("5 entidades<br/>RLS + triggers")]
        LIM[("privado.limites_solicitudes")]
    end

    CIU -->|"código y texto (no se guarda)"| SPA
    FUN -->|"credenciales y comunicados"| SPA
    ATK -.->|"llamadas directas a la API"| RPC
    SPA -->|"HTTPS"| AUTH
    SPA -->|"HTTPS + JWT"| RPC
    SPA -->|"HTTPS + JWT"| EF
    EF --> AUTH
    EF --> RPC
    RPC --> DB
    RPC --> LIM
```

**Supuesto clave:** todo lo que ocurre en el límite 1 (el navegador) puede ser manipulado por el usuario. Por eso ninguna decisión de seguridad depende de él: la validación del navegador solo mejora la experiencia, y la que vale es la del límite 2 y 3.

---

## 4. Análisis STRIDE

**Escala de riesgo residual:** Bajo (control implementado y probado), Medio (control parcial o que depende de un proveedor), Alto (sin control).

### 4.1 Portal y verificador público

| STRIDE | Amenaza | Control implementado | Prueba | Riesgo residual |
|---|---|---|---|---|
| **S** Suplantación | Un estafador envía un mensaje falso que imita a la municipalidad | Es el problema que resuelve el sistema: el ciudadano verifica el código y el texto. Un mensaje no registrado se marca como NO REGISTRADO | E2E-02 a E2E-07 | Bajo |
| **S** Suplantación | El estafador copia un **código real** en un mensaje con texto alterado | Si el ciudadano pega el texto, el resultado es DISCREPANCIA y se muestra el original. Si solo escribe el código, el resultado (REGISTRO OFICIAL ENCONTRADO) advierte que un código válido no prueba que el texto sea idéntico | E2E-05, `pie-oficial.test.ts` | Bajo |
| **S** Suplantación | El estafador añade al mensaje un pie oficial con un enlace falso o de otro comunicado | `privado.quitar_pie_oficial()` solo retira el pie si el código coincide y el enlace es exactamente el dominio oficial; si no, DISCREPANCIA | `pie-oficial.test.ts` (5 ataques) | Bajo |
| **S** Suplantación | Un sitio falso que imita a MunicipioSeguro (dominio parecido) | Fuera del control técnico de la aplicación. El centro de prevención enseña a revisar el dominio | — | **Medio** (ver §6) |
| **T** Manipulación | El ciudadano o un atacante envía un hash o código fabricado | El hash se calcula siempre en el servidor; el cliente no lo envía | `verificacion.test.ts` | Bajo |
| **R** Repudio | — | El ciudadano es anónimo por diseño; no hay acciones que atribuirle | — | No aplica |
| **I** Divulgación | El texto pegado contiene datos personales | Solo se usa en memoria para calcular el hash; **no se guarda** ni se registra | `verificacion.test.ts` | Bajo |
| **I** Divulgación | Seguimiento de ciudadanos por su IP | El límite de solicitudes guarda `SHA-256(sal secreta \| IP)`, no la IP; los contadores se borran a las 2 horas | `verificacion.test.ts` | Bajo |
| **I** Divulgación | Ver borradores o datos internos | `anon` solo puede leer comunicados no borradores y sin la columna `id_usuario` | GES-02, `rls.test.ts` | Bajo |
| **D** Denegación | Inundar el verificador o enumerar códigos | 20 consultas/min y 300/h por cliente (búsqueda por texto: 10 y 100); textos de más de 10 000 caracteres rechazados; códigos de 60 bits de entropía | `verificacion.test.ts` (límite de 20/min) | **Medio**: el límite es por IP; un ataque distribuido desde muchas IP no se frena. Supabase y Vercel aplican protecciones propias |
| **E** Elevación | Ejecutar funciones reservadas como `anon` | `EXECUTE` revocado a `PUBLIC`; solo se concede a quien corresponde | RLS-13 | Bajo |

### 4.2 Autenticación y panel institucional

| STRIDE | Amenaza | Control implementado | Prueba | Riesgo residual |
|---|---|---|---|---|
| **S** Suplantación | Fuerza bruta o *credential stuffing* contra el inicio de sesión | Supabase Auth limita los intentos; mensaje genérico ante credenciales inválidas; contraseña mínima de 10 caracteres con letras y números (también en Supabase) | AUT-04, E2E-21 | **Medio**: no hay segundo factor (MFA) |
| **S** Suplantación | Crear una cuenta por la API pública | Registro público desactivado en Supabase; las cuentas solo las crea un administrador mediante la Edge Function | AUT-05 | Bajo |
| **S** Suplantación | Sesión abandonada en un equipo compartido de la municipalidad | Cierre de sesión tras 30 minutos de inactividad, con aviso 2 minutos antes | `panel.test.tsx` | Bajo |
| **T** Manipulación | Editar un comunicado publicado para cambiar su texto | Trigger de inmutabilidad (incluso para el propietario de la BD); solo se permite crear una nueva versión, con código y hash nuevos | PUB-05, `integridad.test.ts` | Bajo |
| **T** Manipulación | Publicar en otra municipalidad | La municipalidad se toma del perfil y nunca de un parámetro; claves foráneas compuestas lo impiden también en la BD | RLS-11, GES-04, `rls.test.ts` | Bajo |
| **R** Repudio | Un funcionario niega haber publicado o retirado un comunicado | Auditoría automática por triggers, en la misma transacción, con actor, código y hash | GES-06, PUB-06 | Bajo |
| **I** Divulgación | Un funcionario ve borradores o usuarios de otra municipalidad | RLS por municipalidad | RLS-01 a RLS-05 | Bajo |
| **D** Denegación | Un administrador desactiva a todos los demás | Es una acción legítima de su rol; queda auditada y es reversible. No puede desactivarse a sí mismo | DES-01 a DES-03 | Bajo |
| **E** Elevación | Un funcionario se asigna el rol de administrador | Sin `UPDATE` directo sobre `usuarios`; `admin_cambiar_rol_usuario` exige administrador activo de la misma municipalidad y nunca sobre sí mismo | RLS-07 (*permission denied*) | Bajo |
| **E** Elevación | Escalar modificando `user_metadata` del JWT | La autorización nunca lee `user_metadata` ni los claims; lee la tabla `usuarios` | `rls.test.ts` | Bajo |
| **E** Elevación | Un usuario desactivado sigue operando con su sesión abierta | Cada función comprueba el estado en la tabla en cada llamada: el acceso se pierde de inmediato | DES-01 | Bajo |

### 4.3 Edge Function `crear-funcionario`

| STRIDE | Amenaza | Control implementado | Prueba | Riesgo residual |
|---|---|---|---|---|
| **S** Suplantación | Llamarla sin sesión o como funcionario | Consulta `mi_perfil()` con el JWT del solicitante: 401 sin sesión, 403 si no es administrador activo | EDG-01, EDG-02 | Bajo |
| **T** Manipulación | Crear un usuario en otra municipalidad | La municipalidad se toma del perfil del administrador en `registrar_usuario_institucional` | `gestion.test.ts` | Bajo |
| **I** Divulgación | Filtrar la clave `service_role` | Solo existe en el entorno del servidor de Supabase; `src/lib/env.ts` rechaza claves secretas en variables `VITE_*` | `env.test.ts` | Bajo |
| **I** Divulgación | Llamadas desde un sitio ajeno con la sesión del administrador | CORS limitado al dominio oficial, las vistas previas del proyecto y `localhost:5173` (defecto D-04 corregido) | EDG-03 | Bajo |
| **I** Divulgación | La contraseña temporal queda almacenada | Se genera con un generador criptográfico, se muestra **una sola vez** y no se guarda en la plataforma | Revisión de código | **Medio**: el cambio en el primer ingreso se recomienda, pero no se obliga (ver §6) |
| **T** Manipulación | Una cuenta creada queda sin perfil si falla el segundo paso | Compensación: la Edge Function elimina la cuenta de Auth si el perfil no se registra | Revisión de código | Bajo |

### 4.4 Base de datos, auditoría y respaldos

| STRIDE | Amenaza | Control implementado | Prueba | Riesgo residual |
|---|---|---|---|---|
| **T** Manipulación | Inserción directa en tablas desde la API | `anon` y `authenticated` sin INSERT/UPDATE/DELETE; escrituras solo por RPC | RLS-06, RLS-07 | Bajo |
| **T** Manipulación | Secuestro del `search_path` en funciones `SECURITY DEFINER` | `set search_path = ''` y nombres calificados en todas | `integridad.test.ts` | Bajo |
| **R** Repudio | Borrar o editar la auditoría | Sin privilegios para la API; un trigger bloquea UPDATE, DELETE y TRUNCATE incluso al propietario | RLS-12, restauración (auditoría inmutable) | Bajo |
| **I** Divulgación | Filtración de un archivo de respaldo | `backups/` excluido de Git; sin contraseñas; conexión TLS | Revisión de `.gitignore` | **Medio**: el respaldo contiene correos y no está cifrado en reposo |
| **T** Manipulación | Restaurar un respaldo alterado | Huella SHA-256 del archivo; la restauración se detiene si no coincide; transacción única | Restauración 13/13 | Bajo |
| **D** Denegación | Pérdida de datos | Respaldo lógico probado; *rollback* de Vercel para el frontend | Restauración 13/13 | **Medio**: respaldo manual, no diario (ver §6) |

---

## 5. Análisis frente a OWASP Top 10:2021

| Categoría OWASP | Cómo podría afectar a MunicipioSeguro | Controles implementados | Evidencia | Estado |
|---|---|---|---|---|
| **A01 Pérdida de control de acceso** | Funcionario que publica en otra municipalidad, se hace administrador o lee la auditoría | RLS en las 5 tablas; escrituras solo por RPC; rol y municipalidad leídos de `usuarios`; claves foráneas compuestas; rutas del panel protegidas (solo de cara a la interfaz) | RLS-01 a RLS-13, DES-01 a 03, E2E-20 | Mitigado |
| **A02 Fallas criptográficas** | Hash calculable por el cliente; códigos predecibles; tráfico sin cifrar | SHA-256 en el servidor; códigos de 60 bits con `gen_random_uuid()` (CSPRNG) y sin sesgo; HTTPS con HSTS; contraseñas solo en Supabase Auth (bcrypt) | `integridad.test.ts`, E2E-22 | Mitigado. **Limitación declarada:** SHA-256 da integridad respecto de un registro confiable; **no es firma digital** |
| **A03 Inyección** | Inyección SQL en el verificador; XSS con el contenido de un comunicado | Funciones con parámetros tipados y `search_path` vacío; código validado con expresión regular antes de consultar; React escapa el contenido; ESLint prohíbe `dangerouslySetInnerHTML`, `innerHTML` y `eval`; CSP `script-src 'self'` | E2E-23, E2E-08, `npm run lint` | Mitigado |
| **A04 Diseño inseguro** | Editar en silencio lo publicado; calificar automáticamente de "phishing" algo solo no registrado; guardar lo que pega el ciudadano | Inmutabilidad y versionado; estado NO REGISTRADO amarillo sin acusar; texto del ciudadano no almacenado; pie oficial reconocido solo con el código y el dominio exactos; modelo de amenazas (este documento) | PUB-01 a 06, E2E-06, `pie-oficial.test.ts` | Mitigado |
| **A05 Configuración de seguridad incorrecta** | Registro público abierto en Supabase; CORS `*`; cabeceras ausentes; errores con detalles internos | Registro público desactivado; CORS restringido (D-04); CSP, HSTS, `X-Frame-Options: DENY`, `nosniff`, `Permissions-Policy`; mensajes de error sin detalles internos | AUT-05, EDG-03, E2E-22 | Mitigado |
| **A06 Componentes vulnerables y desactualizados** | Una dependencia con vulnerabilidad conocida | Versiones fijadas en `package-lock.json`; `npm audit` del 2026-12-02: **0 vulnerabilidades** | `npm audit` | Mitigado en la fecha. Revisión periódica automática **Propuesta** (Dependabot) |
| **A07 Fallas de identificación y autenticación** | Fuerza bruta; contraseñas débiles; sesiones eternas | Supabase Auth con límite de intentos; mensaje genérico; mínimo 10 caracteres con letras y números (app y Supabase); cierre por inactividad (30 min); el cambio de contraseña exige la actual | AUT-01 a 05, E2E-21 | Parcial: **sin MFA** y sin cambio obligatorio de la contraseña temporal (ver §6) |
| **A08 Fallas de integridad del software y de los datos** | Comunicado alterado después de publicarse; respaldo alterado; dependencias maliciosas | Hash y código en el servidor; inmutabilidad; respaldo con huella SHA-256; despliegue solo desde `main` en GitHub; `package-lock.json` | `integridad.test.ts`, restauración 13/13 | Mitigado |
| **A09 Fallas de registro y monitoreo** | No saber quién publicó o retiró un comunicado; borrar rastros | Auditoría automática e inmutable de 14 acciones; consulta con filtros para el administrador | RLS-12, GES-06, PUB-06 | Parcial: no hay **alertas** automáticas (ver §6) |
| **A10 Falsificación de solicitudes del lado del servidor (SSRF)** | Que el servidor visite un enlace pegado por el ciudadano | El sistema **nunca** visita ni previsualiza enlaces del texto pegado; no muestra enlaces activos; la única llamada saliente del servidor es la Edge Function hacia Supabase | Revisión de código | No aplica / mitigado por diseño |

**Nota sobre OWASP Top 10:2025.** La edición de 2025 reorganiza la lista y añade dos categorías: *fallas en la cadena de suministro de software* y *manejo incorrecto de condiciones excepcionales*. La primera corresponde a lo tratado en A06 y A08. La segunda se cubre con mensajes de error sin detalles internos, el estado ERROR DE VERIFICACIÓN distinto de NO REGISTRADO y las transacciones que no dejan operaciones a medias (por ejemplo, la compensación de la Edge Function).

---

## 6. Riesgos residuales y controles propuestos

Ordenados por prioridad. Ninguno está implementado (**Propuesto**).

| # | Riesgo residual | Impacto | Control propuesto |
|---|---|---|---|
| R-1 | Robo de la cuenta de un funcionario (sin segundo factor) | Publicaciones con apariencia oficial hasta que se detecte | MFA con TOTP de Supabase Auth, obligatorio para administradores |
| R-2 | La contraseña temporal puede seguir en uso | Mayor ventana para un robo de credenciales | Obligar el cambio en el primer ingreso (marca en el perfil) |
| R-3 | Sitios falsos con dominio parecido | El ciudadano verifica en un sitio del estafador | Dominio propio y fácil de recordar (por ejemplo, un subdominio `.gob.pe` de la municipalidad); campañas de difusión del dominio oficial |
| R-4 | Ataque distribuido al verificador | Lentitud o respuestas de "Demasiadas consultas" | WAF o *rate limiting* en el borde (Vercel/Cloudflare); CAPTCHA amigable solo tras varios intentos |
| R-5 | Sin alertas ante eventos anómalos | Un incidente se detecta tarde | Alerta por correo ante publicaciones fuera de horario, muchos retiros o cambios de rol |
| R-6 | Respaldo manual y sin cifrar en reposo | Pérdida de hasta varios días de datos; exposición de correos | Respaldo diario automático (GitHub Actions con secreto) y cifrado del archivo |
| R-7 | Un solo entorno para pruebas y demostración | Datos de prueba visibles en el registro | Proyectos Supabase separados para pruebas y producción |
| R-8 | SHA-256 no prueba el origen fuera de la plataforma | Si la base de datos se comprometiera, el registro perdería su valor | Firma digital de cada comunicado con un certificado de la municipalidad (por ejemplo, de la IOFE de RENIEC) |
| R-9 | No se hizo un pentest externo | Puede haber fallas no detectadas | Pentest externo antes de un uso real |
