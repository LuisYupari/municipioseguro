# Base de datos — MunicipioSeguro

> Estado: **Implementado** (fases 2, 4 y 5). Probado localmente sobre PostgreSQL (PGlite) y validado en el
> proyecto Supabase real (rol anon el 2026-12-01; 36/36 pruebas con sesiones reales el 2026-12-02).
> Arquitectura general: [`ARQUITECTURA.md`](ARQUITECTURA.md). Amenazas: [`MODELO_DE_AMENAZAS.md`](MODELO_DE_AMENAZAS.md).

## 1. Visión general

- **Motor:** PostgreSQL (Supabase).
- **Migraciones versionadas:** `supabase/migrations/`

| Archivo | Contenido |
|---|---|
| `20261201000100_esquema_base.sql` | Esquemas, 5 tablas, restricciones, FK compuestas, índices |
| `20261201000200_integridad_y_auditoria.sql` | Normalización, SHA-256, códigos, triggers de integridad y auditoría |
| `20261201000300_seguridad_rls.sql` | Funciones de contexto, RLS, privilegios mínimos |
| `20261201000400_funciones_api.sql` | Motor de verificación, gestión de comunicados y usuarios, límites de abuso |
| `20261201000500_registro_funcionarios.sql` | `registrar_usuario_institucional` (solo `service_role`, usada por la Edge Function) |
| `20261202000600_pie_oficial.sql` | Reconocimiento del pie oficial de difusión en la verificación (ver `docs/SEGURIDAD.md` §1.4) |

- **Datos de demostración:** `supabase/seed.sql` (ficticios, idempotente).
- **Paquete para el SQL Editor:** `npm run db:paquete` → `supabase/dist/instalacion.sql`.

### Esquemas

| Esquema | Expuesto por la API | Uso |
|---|---|---|
| `public` | Sí (PostgREST) | Las 5 entidades y las funciones RPC públicas |
| `privado` | **No** | Funciones auxiliares internas y tabla de límites de solicitudes |
| `auth` | Gestionado por Supabase | Credenciales (`auth.users`). MunicipioSeguro no guarda contraseñas |

## 2. Modelo entidad-relación

```mermaid
erDiagram
    MUNICIPALIDADES ||--o{ USUARIOS : "tiene"
    MUNICIPALIDADES ||--o{ COMUNICADOS : "emite"
    MUNICIPALIDADES ||--o{ AUDITORIA : "registra"
    ROLES ||--o{ USUARIOS : "se asigna a"
    USUARIOS ||--o{ COMUNICADOS : "publica"
    USUARIOS ||--o{ AUDITORIA : "genera"
    COMUNICADOS ||--o{ AUDITORIA : "se asocia a"
    COMUNICADOS |o--o| COMUNICADOS : "reemplaza a"
    AUTH_USERS ||--o| USUARIOS : "credenciales de"

    MUNICIPALIDADES {
        uuid id_municipalidad PK
        text nombre UK
        text distrito
        text estado "activa | inactiva"
        boolean es_demostracion
        text sitio_web_oficial
        text telefono_oficial
        timestamptz created_at
        timestamptz updated_at
    }
    ROLES {
        smallint id_rol PK
        text nombre_rol UK "administrador | funcionario"
        text descripcion
    }
    USUARIOS {
        uuid id_usuario PK "FK auth.users.id"
        uuid id_municipalidad FK
        smallint id_rol FK
        text nombre
        text correo UK
        text estado "activo | inactivo"
        timestamptz created_at
        timestamptz updated_at
    }
    COMUNICADOS {
        uuid id_comunicado PK
        uuid id_municipalidad FK
        uuid id_usuario FK "autor"
        text codigo_verificacion UK
        text titulo
        text contenido
        text categoria
        text hash_sha256
        timestamptz fecha_publicacion
        timestamptz fecha_vencimiento
        text estado "borrador | publicado | retirado | reemplazado"
        text motivo_estado
        uuid id_comunicado_anterior FK
        timestamptz created_at
        timestamptz updated_at
    }
    AUDITORIA {
        uuid id_auditoria PK
        uuid id_municipalidad FK
        uuid id_usuario FK "actor (NULL = sistema)"
        uuid id_comunicado FK
        text accion
        jsonb detalles
        timestamptz fecha
    }
    AUTH_USERS {
        uuid id PK
        text email
    }
```

## 3. Diccionario de datos

### 3.1 `municipalidades`

| Campo | Tipo | Nulo | Descripción / restricción |
|---|---|---|---|
| id_municipalidad | uuid | No | PK, `gen_random_uuid()` |
| nombre | text | No | Único, 3–150 caracteres |
| distrito | text | No | 2–100 caracteres |
| estado | text | No | `activa` \| `inactiva` (por defecto `activa`) |
| es_demostracion | boolean | No | `true` si la entidad es ficticia |
| sitio_web_oficial | text | Sí | Solo `https://…` |
| telefono_oficial | text | Sí | Dígitos, `+`, `()`, espacios y guiones (6–25) |
| created_at / updated_at | timestamptz | No | `updated_at` lo actualiza un trigger |

### 3.2 `roles`

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| id_rol | smallint | No | PK (identity) |
| nombre_rol | text | No | Único; `administrador`, `funcionario` |
| descripcion | text | No | Permisos del rol |

El ciudadano **no** tiene cuenta ni rol.

### 3.3 `usuarios`

| Campo | Tipo | Nulo | Descripción / restricción |
|---|---|---|---|
| id_usuario | uuid | No | PK y FK → `auth.users.id` (ON DELETE RESTRICT) |
| id_municipalidad | uuid | No | FK → municipalidades. **Inmutable** (trigger) |
| id_rol | smallint | No | FK → roles |
| nombre | text | No | 3–120 caracteres |
| correo | text | No | Formato de correo; único sin distinguir mayúsculas |
| estado | text | No | `activo` \| `inactivo` |
| created_at / updated_at | timestamptz | No | |

Restricción adicional: `UNIQUE (id_usuario, id_municipalidad)`, que permite las claves foráneas compuestas.

### 3.4 `comunicados`

| Campo | Tipo | Nulo | Descripción / restricción |
|---|---|---|---|
| id_comunicado | uuid | No | PK |
| id_municipalidad | uuid | No | FK → municipalidades |
| id_usuario | uuid | No | Autor. FK compuesta `(id_usuario, id_municipalidad)` → usuarios |
| codigo_verificacion | text | Sí* | Único. Formato `MS-XXXX-XXXX-XXXX`. **Lo genera la BD** |
| titulo | text | No | 5–200 caracteres, sin caracteres de control |
| contenido | text | No | 10–5000 caracteres; se guarda **normalizado** |
| categoria | text | No | `salud`, `residuos`, `actividades`, `vias`, `tramites`, `tributos`, `alertas`, `cultura`, `otros` |
| hash_sha256 | text | Sí* | 64 caracteres hexadecimales. **Lo calcula la BD** |
| fecha_publicacion | timestamptz | Sí* | La fija la BD al publicar |
| fecha_vencimiento | timestamptz | Sí | Debe ser posterior a la publicación |
| estado | text | No | `borrador`, `publicado`, `retirado`, `reemplazado` |
| motivo_estado | text | Sí | Motivo del retiro o del reemplazo (≤ 500) |
| id_comunicado_anterior | uuid | Sí | Versión reemplazada. FK compuesta con la misma municipalidad; única |
| created_at / updated_at | timestamptz | No | |

\* Obligatorios cuando el estado no es `borrador` (restricción `comunicados_publicado_completo`). Un borrador nunca tiene código ni hash.

La **vigencia** no se almacena; se calcula con `privado.vigencia()`:

| Estado | Fecha de vencimiento | Vigencia |
|---|---|---|
| publicado | nula o futura | `vigente` |
| publicado | pasada | `vencido` |
| retirado | — | `retirado` |
| reemplazado | — | `reemplazado` |

### 3.5 `auditoria`

| Campo | Tipo | Nulo | Descripción |
|---|---|---|---|
| id_auditoria | uuid | No | PK |
| id_municipalidad | uuid | No | FK → municipalidades |
| id_usuario | uuid | Sí | Actor. FK compuesta con la misma municipalidad. `NULL` = sistema |
| id_comunicado | uuid | Sí | FK compuesta. Si se elimina un **borrador**, solo esta columna pasa a `NULL` |
| accion | text | No | `[A-Z_]`, por ejemplo `COMUNICADO_PUBLICADO` |
| detalles | jsonb | No | Objeto JSON con el contexto |
| fecha | timestamptz | No | `now()` |

Acciones registradas:

- **Municipalidades:** `MUNICIPALIDAD_CREADA`, `MUNICIPALIDAD_ACTUALIZADA`.
- **Usuarios:** `USUARIO_CREADO`, `USUARIO_ROL_CAMBIADO`, `USUARIO_ACTIVADO`, `USUARIO_DESACTIVADO`, `USUARIO_ACTUALIZADO`.
- **Comunicados:** `COMUNICADO_BORRADOR_CREADO`, `COMUNICADO_BORRADOR_ACTUALIZADO`, `COMUNICADO_BORRADOR_ELIMINADO`, `COMUNICADO_PUBLICADO`, `COMUNICADO_NUEVA_VERSION`, `COMUNICADO_REEMPLAZADO`, `COMUNICADO_RETIRADO`.

### 3.6 Entidad auxiliar justificada: `privado.limites_solicitudes`

| Campo | Tipo | Descripción |
|---|---|---|
| clave | text | SHA-256 de (sal secreta \| IP). **Nunca la IP en claro** |
| accion | text | `verificar` o `buscar_contenido` |
| ventana | timestamptz | Minuto de la solicitud |
| contador | integer | Número de solicitudes en ese minuto |

- **Finalidad:** cumplir el requisito de limitar solicitudes y prevenir la enumeración abusiva de códigos en el verificador público.
- **Por qué no es una sexta entidad del dominio:** no forma parte del modelo de negocio. Vive en el esquema `privado`, que no se expone por la API, y tiene RLS sin políticas, de modo que ningún rol de la API puede leerla.
- **Retención:** sus registros se purgan a las 2 horas.

## 4. Relaciones y aislamiento entre municipalidades

Las claves foráneas **compuestas** impiden en la propia base de datos las referencias cruzadas entre municipalidades:

| Relación | Garantía |
|---|---|
| `comunicados(id_usuario, id_municipalidad)` → `usuarios(id_usuario, id_municipalidad)` | Un autor solo publica en su municipalidad |
| `comunicados(id_comunicado_anterior, id_municipalidad)` → `comunicados(id_comunicado, id_municipalidad)` | Las versiones pertenecen a la misma municipalidad |
| `auditoria(id_usuario, id_municipalidad)` → `usuarios(...)` | El actor pertenece a la municipalidad del evento |
| `auditoria(id_comunicado, id_municipalidad)` → `comunicados(...)` | El comunicado auditado pertenece a la misma municipalidad |

## 5. Índices

| Índice | Uso |
|---|---|
| `comunicados_codigo_unico` | Verificación por código (único) |
| `comunicados_publicos_idx (estado, fecha_publicacion desc)` | Registro público ordenado |
| `comunicados_municipalidad_idx (id_municipalidad, estado, fecha_publicacion desc)` | Panel institucional y filtros |
| `comunicados_hash_idx` | Búsqueda por contenido (hash) |
| `comunicados_autor_idx`, `comunicados_categoria_idx` | Filtros |
| `comunicados_anterior_unico` (parcial) | Una sola versión sucesora por comunicado |
| `auditoria_municipalidad_fecha_idx`, `auditoria_usuario_idx`, `auditoria_accion_idx`, `auditoria_comunicado_idx` | Filtros de auditoría por fecha, usuario y acción |
| `usuarios_correo_unico (lower(correo))`, `usuarios_municipalidad_idx`, `usuarios_rol_idx` | Gestión de usuarios |

## 6. Motor de verificación en la base de datos

### 6.1 Normalización del contenido (`privado.normalizar_contenido`)

Es mínima y determinista:

1. `\r\n` y `\r` se convierten en `\n` (los saltos de línea de Windows y Mac antiguos equivalen a los de Linux).
2. **Unicode NFC**: «é» precompuesta y «e» seguida de una tilde combinante se consideran iguales.
3. Se eliminan espacios, tabulaciones y saltos de línea **solo al inicio y al final** del texto.

No se eliminan enlaces, palabras, números, signos, mayúsculas ni espacios internos. Las pruebas confirman que cambiar `S/ 50` por `S/ 500`, añadir un enlace, duplicar un espacio interno o cambiar una mayúscula producen un hash distinto.

El contenido se **guarda ya normalizado**, de modo que el texto mostrado al ciudadano es exactamente el texto cuyo hash se registró. `src/lib/normalizacion.ts` replica esta función en TypeScript, y una prueba verifica que ambas versiones producen el mismo resultado.

### 6.2 SHA-256 (`privado.calcular_hash`)

`encode(sha256(convert_to(normalizar_contenido(texto), 'UTF8')), 'hex')`. Usa la función nativa `sha256()` de PostgreSQL, sin extensiones.

El trigger `comunicados_integridad` **sobrescribe** cualquier código o hash enviado por el cliente, aunque se intente imponer uno.

### 6.3 Código de verificación (`privado.generar_codigo_verificacion`)

- **Formato:** `MS-XXXX-XXXX-XXXX`, con 12 símbolos del alfabeto **Crockford Base32** (sin I, L, O ni U), lo que da 60 bits de entropía.
- **Aleatoriedad:** los bytes aleatorios de `gen_random_uuid()`, que usa el generador criptográfico del servidor. Cada símbolo se toma de 5 bits de un byte; como 256 es múltiplo de 32, no hay sesgo.
- **Unicidad:** se comprueba al generar el código y además la garantiza la restricción `UNIQUE`.
- **Entrada del ciudadano** (`privado.normalizar_codigo`): acepta minúsculas, espacios y guiones, y corrige O→0 e I/L→1.

### 6.4 Limitación criptográfica (importante)

SHA-256 comprueba la **integridad** de un texto respecto de una referencia confiable, que es el registro oficial. **No es una firma digital** y no prueba por sí mismo quién emitió el mensaje. La confianza en MunicipioSeguro depende también de:

- la autenticación de los funcionarios;
- la autorización (RBAC y RLS);
- la protección de la base de datos;
- la auditoría de cada operación.

## 7. Funciones de la API (RPC)

| Función | Rol con acceso | Descripción |
|---|---|---|
| `verificar_comunicado(p_codigo, p_contenido?)` | anon, authenticated | Motor de verificación. Limitado a 20 solicitudes por minuto y 300 por hora por cliente |
| `buscar_comunicado_por_contenido(p_contenido)` | anon, authenticated | Coincidencia exacta por hash. Limitado a 10 por minuto y 100 por hora |
| `mi_perfil()` | authenticated | Perfil propio (incluye el estado aunque la cuenta esté inactiva) |
| `crear_comunicado(...)` | authenticated + personal activo | Crea un borrador o lo publica directamente |
| `actualizar_borrador(...)`, `publicar_borrador(id)`, `eliminar_borrador(id)` | Autor o administrador | Gestión de borradores |
| `crear_nueva_version(...)` | Autor o administrador | Versionado: la versión anterior pasa a `reemplazado` y se crea una nueva publicada |
| `retirar_comunicado(id, motivo)` | Autor o administrador | Retiro con motivo obligatorio |
| `estadisticas_municipalidad()` | Personal activo | Conteos reales. Los datos de usuarios solo los ve el administrador |
| `admin_cambiar_rol_usuario`, `admin_cambiar_estado_usuario` | Administrador activo | Solo para usuarios de su municipalidad y nunca sobre sí mismo |
| `registrar_usuario_institucional(...)` (migración 5) | **Solo `service_role`** | La usa la Edge Function `crear-funcionario`. Valida que el actor sea un administrador activo y registra la auditoría a su nombre |

Resultados de `verificar_comunicado`:

| Resultado | Significado |
|---|---|
| `REGISTRO_OFICIAL_ENCONTRADO` | El código existe y está vigente, pero no se envió contenido para comparar |
| `COMUNICADO_VERIFICADO` | Vigente y con contenido idéntico |
| `DISCREPANCIA_DETECTADA` | Vigente, pero el contenido es distinto. Se devuelve el original |
| `COMUNICADO_NO_REGISTRADO` | No existe un registro público con ese código. **No implica fraude** |
| `COMUNICADO_NO_VIGENTE` | Vencido, retirado o reemplazado. Incluye el motivo y el código de la versión vigente |
| `CODIGO_INVALIDO`, `CONTENIDO_DEMASIADO_LARGO`, `LIMITE_EXCEDIDO` | Errores de entrada o de abuso |

`ERROR DE VERIFICACIÓN` lo determina el frontend cuando falla la conexión.

**Privacidad:** el contenido que envía el ciudadano solo se usa en memoria para calcular su hash. Nunca se almacena, y una prueba lo comprueba.

## 8. Seguridad de la base de datos

### Matriz de privilegios

| Tabla | anon | authenticated (personal activo) |
|---|---|---|
| municipalidades | SELECT de las activas | SELECT de las activas |
| roles | — | SELECT (solo personal activo) |
| usuarios | — | Su propio perfil. El administrador ve los de su municipalidad |
| comunicados | SELECT de no borradores (sin la columna `id_usuario`) | Públicos más todos los de su municipalidad, incluidos los borradores |
| auditoria | — | Solo el administrador, de su municipalidad |
| INSERT / UPDATE / DELETE | **Ninguno** | **Ninguno** (solo mediante las funciones RPC validadas) |

### Reglas de diseño

- La autorización se basa en `public.usuarios` (rol, estado y municipalidad), **nunca** en `user_metadata` ni en los claims del JWT.
- Un usuario `inactivo`, o de una municipalidad `inactiva`, pierde todos sus permisos de inmediato.
- Todas las funciones `SECURITY DEFINER`:
  - fijan `search_path = ''` (comprobado por una prueba);
  - califican cada objeto con su esquema;
  - validan identidad, rol y municipalidad;
  - toman la municipalidad del perfil del usuario y **nunca de un parámetro**.
- `EXECUTE` está revocado a `PUBLIC` y se concede únicamente al rol necesario.
- **Auditoría inmutable:**
  - ningún rol de la API tiene privilegios sobre ella;
  - un trigger bloquea `UPDATE`, `DELETE` y `TRUNCATE`, incluso para el propietario de la base de datos;
  - la única excepción es la acción `ON DELETE SET NULL` al eliminar un borrador.
- Los comunicados publicados no se editan ni se eliminan: solo se retiran o se reemplazan por una nueva versión.

## 9. Aprovisionamiento seguro

1. Las cuentas se crean en **Supabase → Authentication → Users**, con contraseñas que no se guardan en el repositorio.
2. Su perfil institucional se vincula ejecutando `privado.aprovisionar_usuario(correo, nombre, id_municipalidad, rol)` desde el **SQL Editor**, como propietario de la base de datos. Esta función no se puede ejecutar desde la API.
3. Los demás funcionarios los crea un administrador desde el panel (**Usuarios → Registrar funcionario**). El panel llama a la Edge Function `crear-funcionario`, que usa `service_role` solo en el servidor, y esta a `registrar_usuario_institucional` (migración 5). Ver [`MANUAL_ADMINISTRATIVO.md`](MANUAL_ADMINISTRATIVO.md) §7.

## 10. Pruebas

```powershell
npm run test:db
```

- **Qué ejecutan:** las migraciones reales sobre PostgreSQL en memoria (PGlite), con los roles `anon`, `authenticated` y `service_role`, y con los mismos privilegios por defecto que concede Supabase.
- **Archivos:** `tests/db/` contiene `smoke`, `integridad`, `rls`, `verificacion`, `gestion`, `pie-oficial` y `restauracion`.
- **Resultados:** [`RESULTADOS_DE_PRUEBAS.md`](RESULTADOS_DE_PRUEBAS.md) (159/159 pruebas locales, incluidas las de BD).
- **Limitación:** PGlite reproduce PostgreSQL, pero no la capa HTTP de Supabase (PostgREST, GoTrue, cabeceras reales de IP). Por eso las pruebas de permisos se repitieron con sesiones reales contra Supabase (`scripts/pruebas-supabase-real.mjs`, 36/36).
