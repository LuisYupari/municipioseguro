-- =====================================================================
-- MunicipioSeguro · Migración 3: Row Level Security y privilegios mínimos
--
-- Modelo:
--   * anon (ciudadano)    → solo LECTURA de información pública.
--   * authenticated       → LECTURA según rol y municipalidad.
--   * Ninguno de los dos tiene privilegios INSERT/UPDATE/DELETE directos.
--     Todas las escrituras pasan por funciones validadas (migración 4).
--   * La autorización NUNCA usa user_metadata: rol y municipalidad se
--     leen de la tabla public.usuarios, que el usuario no puede modificar.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Funciones de contexto de seguridad (SECURITY DEFINER para leer
-- public.usuarios sin recursión de políticas). Solo devuelven datos del
-- propio usuario autenticado, y solo si está ACTIVO y su municipalidad
-- está ACTIVA: un usuario desactivado no obtiene permisos.
-- ---------------------------------------------------------------------
create or replace function privado.perfil_activo()
returns table (id_usuario uuid, id_municipalidad uuid, nombre_rol text)
language sql
stable
security definer
set search_path = ''
as $$
  select u.id_usuario, u.id_municipalidad, r.nombre_rol
  from public.usuarios u
  join public.roles r on r.id_rol = u.id_rol
  join public.municipalidades m on m.id_municipalidad = u.id_municipalidad
  where u.id_usuario = auth.uid()
    and u.estado = 'activo'
    and m.estado = 'activa';
$$;

create or replace function privado.mi_municipalidad()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.id_municipalidad from privado.perfil_activo() p;
$$;

create or replace function privado.es_personal_activo()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from privado.perfil_activo());
$$;

create or replace function privado.es_administrador()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from privado.perfil_activo() p where p.nombre_rol = 'administrador');
$$;

-- ---------------------------------------------------------------------
-- Activar RLS en TODAS las tablas
-- ---------------------------------------------------------------------
alter table public.municipalidades enable row level security;
alter table public.roles           enable row level security;
alter table public.usuarios        enable row level security;
alter table public.comunicados     enable row level security;
alter table public.auditoria       enable row level security;
alter table privado.limites_solicitudes enable row level security;

-- ---------------------------------------------------------------------
-- Privilegios: revocar todo lo que Supabase concede por defecto y
-- conceder únicamente lo necesario (principio de mínimo privilegio).
-- ---------------------------------------------------------------------
revoke all on table
  public.municipalidades, public.roles, public.usuarios, public.comunicados, public.auditoria
  from public, anon, authenticated;
revoke all on table privado.limites_solicitudes from public, anon, authenticated;

grant select on table public.municipalidades to anon, authenticated;
grant select on table public.roles to authenticated;
grant select on table public.usuarios to authenticated;
grant select on table public.auditoria to authenticated;
grant select on table public.comunicados to authenticated;

-- El ciudadano no ve el identificador interno del autor (id_usuario).
grant select (
  id_comunicado, id_municipalidad, codigo_verificacion, titulo, contenido, categoria,
  hash_sha256, fecha_publicacion, fecha_vencimiento, estado, motivo_estado,
  id_comunicado_anterior, created_at, updated_at
) on table public.comunicados to anon;

grant usage on schema privado to authenticated;

-- ---------------------------------------------------------------------
-- Políticas: municipalidades
-- ---------------------------------------------------------------------
create policy municipalidades_lectura_publica
  on public.municipalidades for select
  to anon, authenticated
  using (estado = 'activa');

-- ---------------------------------------------------------------------
-- Políticas: roles (catálogo no sensible, solo personal autenticado)
-- ---------------------------------------------------------------------
create policy roles_lectura_personal
  on public.roles for select
  to authenticated
  using ((select privado.es_personal_activo()));

-- ---------------------------------------------------------------------
-- Políticas: usuarios
-- ---------------------------------------------------------------------
-- Cada usuario puede ver su propio perfil (aunque esté desactivado, para
-- poder mostrarle el motivo por el que no puede operar).
create policy usuarios_lectura_propia
  on public.usuarios for select
  to authenticated
  using (id_usuario = (select auth.uid()));

-- El administrador activo ve a los usuarios de SU municipalidad.
create policy usuarios_lectura_administrador
  on public.usuarios for select
  to authenticated
  using (
    (select privado.es_administrador())
    and id_municipalidad = (select privado.mi_municipalidad())
  );

-- ---------------------------------------------------------------------
-- Políticas: comunicados
-- ---------------------------------------------------------------------
-- Registro público: nunca borradores; solo de municipalidades activas.
create policy comunicados_lectura_publica
  on public.comunicados for select
  to anon, authenticated
  using (
    estado in ('publicado', 'retirado', 'reemplazado')
    and exists (
      select 1 from public.municipalidades m
      where m.id_municipalidad = comunicados.id_municipalidad
        and m.estado = 'activa'
    )
  );

-- Personal activo: todos los comunicados (incluidos borradores) de SU municipalidad.
create policy comunicados_lectura_personal
  on public.comunicados for select
  to authenticated
  using (id_municipalidad = (select privado.mi_municipalidad()));

-- ---------------------------------------------------------------------
-- Políticas: auditoria (solo administradores de la misma municipalidad)
-- No existen políticas de INSERT/UPDATE/DELETE: la API no puede alterarla.
-- ---------------------------------------------------------------------
create policy auditoria_lectura_administrador
  on public.auditoria for select
  to authenticated
  using (
    (select privado.es_administrador())
    and id_municipalidad = (select privado.mi_municipalidad())
  );

-- privado.limites_solicitudes: sin políticas → acceso denegado a todos
-- los roles de la API. Solo la usan funciones SECURITY DEFINER.
