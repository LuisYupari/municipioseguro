-- =====================================================================
-- MunicipioSeguro · Migración 1: esquema base
-- Cinco entidades del diseño académico: municipalidades, roles, usuarios,
-- comunicados y auditoria. Incluye restricciones de integridad, claves
-- foráneas compuestas (para impedir referencias cruzadas entre
-- municipalidades) e índices.
--
-- Entidad auxiliar justificada: privado.limites_solicitudes (control de
-- abuso del endpoint público de verificación). Vive en el esquema
-- "privado", que NO se expone por la API de Supabase.
-- =====================================================================

create schema if not exists privado;
comment on schema privado is
  'Funciones auxiliares y datos internos de MunicipioSeguro. No expuesto por la API REST.';
revoke all on schema privado from public;

-- ---------------------------------------------------------------------
-- 1. municipalidades
-- ---------------------------------------------------------------------
create table public.municipalidades (
  id_municipalidad   uuid primary key default gen_random_uuid(),
  nombre             text not null,
  distrito           text not null,
  estado             text not null default 'activa',
  es_demostracion    boolean not null default false,
  sitio_web_oficial  text,
  telefono_oficial   text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint municipalidades_nombre_unico unique (nombre),
  constraint municipalidades_estado_valido check (estado in ('activa', 'inactiva')),
  constraint municipalidades_nombre_longitud check (char_length(btrim(nombre)) between 3 and 150),
  constraint municipalidades_distrito_longitud check (char_length(btrim(distrito)) between 2 and 100),
  constraint municipalidades_sitio_web_https
    check (sitio_web_oficial is null or sitio_web_oficial ~ '^https://[^[:space:]<>"'']+$'),
  constraint municipalidades_telefono_formato
    check (telefono_oficial is null or telefono_oficial ~ '^[0-9+() -]{6,25}$')
);
comment on table public.municipalidades is 'Gobiernos locales que publican comunicados oficiales.';
comment on column public.municipalidades.es_demostracion is 'Verdadero si la municipalidad es ficticia (entorno de demostración).';

-- ---------------------------------------------------------------------
-- 2. roles
-- ---------------------------------------------------------------------
create table public.roles (
  id_rol       smallint generated always as identity primary key,
  nombre_rol   text not null,
  descripcion  text not null,
  constraint roles_nombre_unico unique (nombre_rol),
  constraint roles_nombre_formato check (nombre_rol ~ '^[a-z_]{3,30}$')
);
comment on table public.roles is 'Roles institucionales autorizados (RBAC). El ciudadano no tiene rol ni cuenta.';

insert into public.roles (nombre_rol, descripcion) values
  ('administrador', 'Gestiona funcionarios, roles y auditoría de su municipalidad; también publica comunicados.'),
  ('funcionario',   'Crea, publica, actualiza y retira comunicados de su municipalidad.');

-- ---------------------------------------------------------------------
-- 3. usuarios (perfil institucional; credenciales en Supabase Auth)
-- ---------------------------------------------------------------------
create table public.usuarios (
  id_usuario        uuid primary key references auth.users (id) on delete restrict,
  id_municipalidad  uuid not null references public.municipalidades (id_municipalidad) on delete restrict,
  id_rol            smallint not null references public.roles (id_rol) on delete restrict,
  nombre            text not null,
  correo            text not null,
  estado            text not null default 'activo',
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  -- Permite claves foráneas compuestas (usuario + municipalidad).
  constraint usuarios_usuario_municipalidad_unico unique (id_usuario, id_municipalidad),
  constraint usuarios_estado_valido check (estado in ('activo', 'inactivo')),
  constraint usuarios_nombre_longitud check (char_length(btrim(nombre)) between 3 and 120),
  constraint usuarios_correo_formato
    check (char_length(correo) <= 254 and correo ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$')
);
comment on table public.usuarios is
  'Funcionarios y administradores. No almacena contraseñas: la autenticación la gestiona Supabase Auth.';

create unique index usuarios_correo_unico on public.usuarios (lower(correo));
create index usuarios_municipalidad_idx on public.usuarios (id_municipalidad);
create index usuarios_rol_idx on public.usuarios (id_rol);

-- ---------------------------------------------------------------------
-- 4. comunicados
-- ---------------------------------------------------------------------
create table public.comunicados (
  id_comunicado           uuid primary key default gen_random_uuid(),
  id_municipalidad        uuid not null references public.municipalidades (id_municipalidad) on delete restrict,
  id_usuario              uuid not null,
  codigo_verificacion     text,
  titulo                  text not null,
  contenido               text not null,
  categoria               text not null,
  hash_sha256             text,
  fecha_publicacion       timestamptz,
  fecha_vencimiento       timestamptz,
  estado                  text not null default 'borrador',
  motivo_estado           text,
  id_comunicado_anterior  uuid,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),

  constraint comunicados_codigo_unico unique (codigo_verificacion),
  constraint comunicados_comunicado_municipalidad_unico unique (id_comunicado, id_municipalidad),

  -- El autor debe pertenecer a la MISMA municipalidad que el comunicado.
  constraint comunicados_autor_misma_municipalidad
    foreign key (id_usuario, id_municipalidad)
    references public.usuarios (id_usuario, id_municipalidad) on delete restrict,

  -- La versión anterior debe pertenecer a la MISMA municipalidad.
  constraint comunicados_anterior_misma_municipalidad
    foreign key (id_comunicado_anterior, id_municipalidad)
    references public.comunicados (id_comunicado, id_municipalidad) on delete restrict,

  constraint comunicados_estado_valido
    check (estado in ('borrador', 'publicado', 'retirado', 'reemplazado')),
  constraint comunicados_categoria_valida
    check (categoria in ('salud', 'residuos', 'actividades', 'vias', 'tramites',
                         'tributos', 'alertas', 'cultura', 'otros')),
  constraint comunicados_titulo_longitud check (char_length(btrim(titulo)) between 5 and 200),
  constraint comunicados_titulo_sin_control check (titulo !~ '[[:cntrl:]]'),
  constraint comunicados_contenido_longitud check (char_length(btrim(contenido)) between 10 and 5000),
  constraint comunicados_hash_formato check (hash_sha256 is null or hash_sha256 ~ '^[0-9a-f]{64}$'),
  constraint comunicados_codigo_formato check (
    codigo_verificacion is null
    or codigo_verificacion ~ '^MS-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}$'
  ),
  -- Un comunicado que salió de borrador SIEMPRE tiene código, hash y fecha.
  constraint comunicados_publicado_completo check (
    estado = 'borrador'
    or (codigo_verificacion is not null and hash_sha256 is not null and fecha_publicacion is not null)
  ),
  -- Los borradores aún no tienen código ni hash.
  constraint comunicados_borrador_sin_codigo check (
    estado <> 'borrador' or (codigo_verificacion is null and hash_sha256 is null)
  ),
  constraint comunicados_vencimiento_posterior check (
    fecha_vencimiento is null or fecha_publicacion is null or fecha_vencimiento > fecha_publicacion
  ),
  constraint comunicados_motivo_longitud check (motivo_estado is null or char_length(motivo_estado) <= 500),
  constraint comunicados_no_autorreferencia
    check (id_comunicado_anterior is null or id_comunicado_anterior <> id_comunicado)
);
comment on table public.comunicados is 'Registro oficial de comunicados municipales.';
comment on column public.comunicados.hash_sha256 is
  'SHA-256 (hex) del contenido normalizado. Calculado SIEMPRE por la base de datos.';
comment on column public.comunicados.codigo_verificacion is
  'Código único no predecible (formato MS-XXXX-XXXX-XXXX, alfabeto Crockford Base32). Generado por la base de datos.';
comment on column public.comunicados.motivo_estado is 'Motivo del retiro o del reemplazo por una nueva versión.';

-- Cada versión solo puede ser reemplazada una vez (cadena lineal de versiones).
create unique index comunicados_anterior_unico
  on public.comunicados (id_comunicado_anterior) where id_comunicado_anterior is not null;
create index comunicados_publicos_idx on public.comunicados (estado, fecha_publicacion desc);
create index comunicados_municipalidad_idx on public.comunicados (id_municipalidad, estado, fecha_publicacion desc);
create index comunicados_hash_idx on public.comunicados (hash_sha256) where hash_sha256 is not null;
create index comunicados_autor_idx on public.comunicados (id_usuario);
create index comunicados_categoria_idx on public.comunicados (categoria);

-- ---------------------------------------------------------------------
-- 5. auditoria
-- ---------------------------------------------------------------------
create table public.auditoria (
  id_auditoria      uuid primary key default gen_random_uuid(),
  id_municipalidad  uuid not null references public.municipalidades (id_municipalidad) on delete restrict,
  id_usuario        uuid,  -- NULL = operación del sistema (aprovisionamiento / mantenimiento)
  id_comunicado     uuid,
  accion            text not null,
  detalles          jsonb not null default '{}'::jsonb,
  fecha             timestamptz not null default now(),

  -- El actor debe pertenecer a la misma municipalidad del evento.
  constraint auditoria_actor_misma_municipalidad
    foreign key (id_usuario, id_municipalidad)
    references public.usuarios (id_usuario, id_municipalidad) on delete restrict,

  -- El comunicado debe pertenecer a la misma municipalidad del evento.
  -- Si se elimina un BORRADOR, solo se anula la referencia (el detalle se conserva).
  constraint auditoria_comunicado_misma_municipalidad
    foreign key (id_comunicado, id_municipalidad)
    references public.comunicados (id_comunicado, id_municipalidad) on delete set null (id_comunicado),

  constraint auditoria_accion_formato check (accion ~ '^[A-Z_]{3,60}$'),
  constraint auditoria_detalles_objeto check (jsonb_typeof(detalles) = 'object')
);
comment on table public.auditoria is
  'Bitácora inmutable de operaciones administrativas. Solo la escriben triggers/funciones del servidor.';

create index auditoria_municipalidad_fecha_idx on public.auditoria (id_municipalidad, fecha desc);
create index auditoria_usuario_idx on public.auditoria (id_usuario);
create index auditoria_accion_idx on public.auditoria (accion);
create index auditoria_comunicado_idx on public.auditoria (id_comunicado);

-- ---------------------------------------------------------------------
-- Entidad auxiliar (justificada): control de abuso del endpoint público.
-- Guarda un HASH con sal de la IP (nunca la IP en claro) y un contador
-- por minuto. Los registros se purgan tras 2 horas.
-- ---------------------------------------------------------------------
create table privado.limites_solicitudes (
  clave     text not null,
  accion    text not null,
  ventana   timestamptz not null,
  contador  integer not null default 0,
  primary key (clave, accion, ventana)
);
create index limites_solicitudes_ventana_idx on privado.limites_solicitudes (ventana);
comment on table privado.limites_solicitudes is
  'Contadores temporales para limitar solicitudes al verificador público. Sin datos personales en claro.';
