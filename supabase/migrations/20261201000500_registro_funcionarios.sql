-- =====================================================================
-- MunicipioSeguro · Migración 5: registro de funcionarios desde el panel
--
-- La Edge Function "crear-funcionario" (servidor, con service_role) crea
-- la cuenta en Supabase Auth y luego llama a esta función para crear el
-- perfil institucional. Solo service_role puede ejecutarla, y valida que
-- el actor sea un administrador ACTIVO de esa municipalidad.
-- =====================================================================
create or replace function public.registrar_usuario_institucional(
  p_id_auth uuid,
  p_nombre text,
  p_correo text,
  p_nombre_rol text,
  p_id_administrador uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_admin  record;
  v_id_rol smallint;
begin
  select u.id_usuario, u.id_municipalidad into v_admin
  from public.usuarios u
  join public.roles r on r.id_rol = u.id_rol
  join public.municipalidades m on m.id_municipalidad = u.id_municipalidad
  where u.id_usuario = p_id_administrador
    and u.estado = 'activo' and r.nombre_rol = 'administrador' and m.estado = 'activa';
  if v_admin.id_usuario is null then
    raise exception using errcode = '42501', message = 'Solo un administrador activo puede registrar funcionarios.';
  end if;

  if p_nombre is null or pg_catalog.char_length(pg_catalog.btrim(p_nombre)) not between 3 and 120 then
    raise exception using errcode = '22023', message = 'El nombre debe tener entre 3 y 120 caracteres.';
  end if;
  select r.id_rol into v_id_rol from public.roles r where r.nombre_rol = p_nombre_rol;
  if v_id_rol is null then
    raise exception using errcode = '22023', message = 'El rol indicado no existe.';
  end if;
  if not exists (select 1 from auth.users a where a.id = p_id_auth) then
    raise exception using errcode = 'P0002', message = 'La cuenta de acceso no existe.';
  end if;

  -- El trigger de auditoría registra al administrador como actor.
  perform pg_catalog.set_config('app.id_actor', p_id_administrador::text, true);

  insert into public.usuarios (id_usuario, id_municipalidad, id_rol, nombre, correo)
  values (p_id_auth, v_admin.id_municipalidad, v_id_rol, pg_catalog.btrim(p_nombre), pg_catalog.lower(p_correo));

  return pg_catalog.jsonb_build_object('id_usuario', p_id_auth, 'rol', p_nombre_rol);
end;
$$;

revoke execute on function public.registrar_usuario_institucional(uuid, text, text, text, uuid)
  from public, anon, authenticated;
grant execute on function public.registrar_usuario_institucional(uuid, text, text, text, uuid) to service_role;
