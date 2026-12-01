-- =====================================================================
-- MunicipioSeguro · Migración 2: integridad, SHA-256, códigos y auditoría
--
-- Todas las funciones fijan search_path = '' y califican cada objeto con
-- su esquema, para evitar ataques por suplantación de search_path.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Normalización de contenido (mínima, determinista y documentada)
--   1. Saltos de línea: CRLF (\r\n) y CR (\r) se convierten en LF (\n).
--   2. Unicode NFC: unifica representaciones equivalentes de un mismo
--      carácter (p. ej. "é" precompuesta vs "e" + tilde combinante).
--   3. Se eliminan espacios, tabulaciones y saltos de línea SOLO al inicio
--      y al final del texto completo.
-- NO se eliminan enlaces, palabras, números, signos ni espacios internos:
-- cualquier diferencia significativa produce un hash distinto.
-- ---------------------------------------------------------------------
create or replace function privado.normalizar_contenido(p_texto text)
returns text
language sql
immutable
strict
set search_path = ''
as $$
  select pg_catalog.btrim(
    -- normalize(..., NFC) es sintaxis SQL estándar y no admite prefijo de
    -- esquema; pg_catalog se resuelve siempre primero aun con search_path vacío.
    normalize(
      pg_catalog.replace(pg_catalog.replace(p_texto, E'\r\n', E'\n'), E'\r', E'\n'),
      NFC
    ),
    E' \t\n'
  );
$$;
comment on function privado.normalizar_contenido(text) is
  'Normalización documentada: CRLF/CR→LF, Unicode NFC, recorte de espacios en los extremos.';

-- SHA-256 (hexadecimal, minúsculas) del contenido normalizado en UTF-8.
create or replace function privado.calcular_hash(p_texto text)
returns text
language sql
immutable
strict
set search_path = ''
as $$
  select pg_catalog.encode(
    pg_catalog.sha256(pg_catalog.convert_to(privado.normalizar_contenido(p_texto), 'UTF8')),
    'hex'
  );
$$;

-- ---------------------------------------------------------------------
-- Código de verificación: MS-XXXX-XXXX-XXXX
-- 12 caracteres del alfabeto Crockford Base32 (sin I, L, O, U para evitar
-- confusiones) = 60 bits de entropía. La aleatoriedad proviene de
-- gen_random_uuid(), que usa el generador criptográfico del servidor.
-- ---------------------------------------------------------------------
create or replace function privado.generar_codigo_verificacion()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_alfabeto   constant text  := '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  -- Bytes del UUID v4 que son 100 % aleatorios (se omiten los de versión/variante).
  v_posiciones constant int[] := array[0, 1, 2, 3, 4, 5, 7, 9, 10, 11, 12, 13];
  v_bytes      bytea;
  v_chars      text;
  v_codigo     text;
  v_pos        int;
  v_intentos   int := 0;
begin
  loop
    v_bytes := pg_catalog.uuid_send(pg_catalog.gen_random_uuid());
    v_chars := '';
    foreach v_pos in array v_posiciones loop
      -- 256 es múltiplo de 32: tomar 5 bits por byte no introduce sesgo.
      v_chars := v_chars || pg_catalog.substr(v_alfabeto, (pg_catalog.get_byte(v_bytes, v_pos) & 31) + 1, 1);
    end loop;
    v_codigo := 'MS-' || pg_catalog.substr(v_chars, 1, 4) || '-' || pg_catalog.substr(v_chars, 5, 4)
                || '-' || pg_catalog.substr(v_chars, 9, 4);
    exit when not exists (
      select 1 from public.comunicados c where c.codigo_verificacion = v_codigo
    );
    v_intentos := v_intentos + 1;
    if v_intentos >= 5 then
      raise exception using errcode = 'P0001',
        message = 'No fue posible generar un código de verificación único. Intente nuevamente.';
    end if;
  end loop;
  return v_codigo;
end;
$$;

-- Normaliza el código escrito por un ciudadano. Devuelve NULL si el formato
-- no es válido. Acepta minúsculas, espacios, guiones y confusiones típicas
-- (O→0, I→1, L→1). Acepta el código con o sin el prefijo "MS".
create or replace function privado.normalizar_codigo(p_codigo text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v text;
begin
  if p_codigo is null or pg_catalog.char_length(p_codigo) > 40 then
    return null;
  end if;
  v := pg_catalog.upper(pg_catalog.regexp_replace(p_codigo, '[[:space:]_.–—-]', '', 'g'));
  v := pg_catalog.translate(v, 'OIL', '011');
  if v ~ '^MS[0-9A-HJKMNP-TV-Z]{12}$' then
    v := pg_catalog.substr(v, 3);
  elsif v !~ '^[0-9A-HJKMNP-TV-Z]{12}$' then
    return null;
  end if;
  return 'MS-' || pg_catalog.substr(v, 1, 4) || '-' || pg_catalog.substr(v, 5, 4) || '-' || pg_catalog.substr(v, 9, 4);
end;
$$;

-- Estado de vigencia calculado.
create or replace function privado.vigencia(p_estado text, p_fecha_vencimiento timestamptz)
returns text
language sql
stable
set search_path = ''
as $$
  select case
    when p_estado = 'publicado' and (p_fecha_vencimiento is null or p_fecha_vencimiento > pg_catalog.now()) then 'vigente'
    when p_estado = 'publicado' then 'vencido'
    else p_estado
  end;
$$;

-- Actor de la operación: usuario autenticado, o el actor declarado por una
-- función de servidor de confianza (app.id_actor), o NULL (sistema).
create or replace function privado.id_actor()
returns uuid
language sql
stable
set search_path = ''
as $$
  select coalesce(
    auth.uid(),
    nullif(pg_catalog.current_setting('app.id_actor', true), '')::uuid
  );
$$;

-- ---------------------------------------------------------------------
-- Trigger genérico: updated_at
-- ---------------------------------------------------------------------
create or replace function privado.tg_actualizar_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

create trigger municipalidades_updated_at
  before update on public.municipalidades
  for each row execute function privado.tg_actualizar_updated_at();

-- ---------------------------------------------------------------------
-- Integridad de comunicados (BEFORE INSERT/UPDATE)
-- * El código, el hash y la fecha de publicación los fija la BD.
-- * Un comunicado publicado NO puede editarse: solo retirarse o
--   reemplazarse por una nueva versión.
-- * Retirado y reemplazado son estados finales.
-- ---------------------------------------------------------------------
create or replace function privado.tg_comunicados_integridad()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.estado not in ('borrador', 'publicado') then
      raise exception using errcode = '22023',
        message = 'Un comunicado nuevo solo puede crearse como borrador o como publicado.';
    end if;
    new.titulo := pg_catalog.btrim(new.titulo);
    new.contenido := privado.normalizar_contenido(new.contenido);
    new.motivo_estado := null;
    new.created_at := pg_catalog.now();
    new.updated_at := pg_catalog.now();
    if new.estado = 'publicado' then
      new.codigo_verificacion := privado.generar_codigo_verificacion();
      new.hash_sha256 := privado.calcular_hash(new.contenido);
      -- Solo el aprovisionamiento de datos históricos (rol propietario) indica una fecha.
      new.fecha_publicacion := coalesce(new.fecha_publicacion, pg_catalog.now());
    else
      new.codigo_verificacion := null;
      new.hash_sha256 := null;
      new.fecha_publicacion := null;
    end if;
    return new;
  end if;

  -- UPDATE ------------------------------------------------------------
  if new.id_comunicado is distinct from old.id_comunicado
     or new.id_municipalidad is distinct from old.id_municipalidad
     or new.id_usuario is distinct from old.id_usuario
     or new.id_comunicado_anterior is distinct from old.id_comunicado_anterior
     or new.created_at is distinct from old.created_at then
    raise exception using errcode = '42501',
      message = 'No se pueden modificar el origen, el autor ni la municipalidad de un comunicado.';
  end if;

  new.updated_at := pg_catalog.now();

  if old.estado = 'borrador' and new.estado = 'borrador' then
    new.titulo := pg_catalog.btrim(new.titulo);
    new.contenido := privado.normalizar_contenido(new.contenido);
    new.codigo_verificacion := null;
    new.hash_sha256 := null;
    new.fecha_publicacion := null;
    new.motivo_estado := null;

  elsif old.estado = 'borrador' and new.estado = 'publicado' then
    new.titulo := pg_catalog.btrim(new.titulo);
    new.contenido := privado.normalizar_contenido(new.contenido);
    new.codigo_verificacion := privado.generar_codigo_verificacion();
    new.hash_sha256 := privado.calcular_hash(new.contenido);
    new.fecha_publicacion := pg_catalog.now();
    new.motivo_estado := null;

  elsif old.estado = 'publicado' and new.estado in ('retirado', 'reemplazado') then
    if (new.titulo, new.contenido, new.categoria, new.codigo_verificacion, new.hash_sha256,
        new.fecha_publicacion, new.fecha_vencimiento)
       is distinct from
       (old.titulo, old.contenido, old.categoria, old.codigo_verificacion, old.hash_sha256,
        old.fecha_publicacion, old.fecha_vencimiento) then
      raise exception using errcode = '42501',
        message = 'El contenido de un comunicado publicado no puede modificarse. Cree una nueva versión.';
    end if;

  elsif old.estado = 'publicado' and new.estado = 'publicado' then
    raise exception using errcode = '42501',
      message = 'Un comunicado publicado no puede modificarse. Cree una nueva versión o retírelo.';

  else
    raise exception using errcode = '22023',
      message = pg_catalog.format('Cambio de estado no permitido: %s → %s.', old.estado, new.estado);
  end if;

  return new;
end;
$$;

create trigger comunicados_integridad
  before insert or update on public.comunicados
  for each row execute function privado.tg_comunicados_integridad();

-- ---------------------------------------------------------------------
-- Auditoría de comunicados (AFTER INSERT/UPDATE, BEFORE DELETE)
-- SECURITY DEFINER: puede escribir en auditoria aunque el usuario no tenga
-- ningún privilegio sobre esa tabla.
-- ---------------------------------------------------------------------
create or replace function privado.tg_auditar_comunicado()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_accion text;
begin
  if tg_op = 'INSERT' then
    v_accion := case
      when new.estado = 'borrador' then 'COMUNICADO_BORRADOR_CREADO'
      when new.id_comunicado_anterior is not null then 'COMUNICADO_NUEVA_VERSION'
      else 'COMUNICADO_PUBLICADO'
    end;
  else
    v_accion := case
      when old.estado = 'borrador' and new.estado = 'borrador' then 'COMUNICADO_BORRADOR_ACTUALIZADO'
      when old.estado = 'borrador' and new.estado = 'publicado' then 'COMUNICADO_PUBLICADO'
      when new.estado = 'retirado' then 'COMUNICADO_RETIRADO'
      when new.estado = 'reemplazado' then 'COMUNICADO_REEMPLAZADO'
      else 'COMUNICADO_ACTUALIZADO'
    end;
  end if;

  insert into public.auditoria (id_municipalidad, id_usuario, id_comunicado, accion, detalles)
  values (
    new.id_municipalidad,
    privado.id_actor(),
    new.id_comunicado,
    v_accion,
    pg_catalog.jsonb_strip_nulls(pg_catalog.jsonb_build_object(
      'titulo', new.titulo,
      'codigo_verificacion', new.codigo_verificacion,
      'hash_sha256', new.hash_sha256,
      'estado_anterior', case when tg_op = 'UPDATE' then old.estado end,
      'estado_nuevo', new.estado,
      'id_comunicado_anterior', new.id_comunicado_anterior,
      'motivo', new.motivo_estado,
      'origen', case when auth.uid() is null then 'sistema' else 'api' end
    ))
  );
  return null;
end;
$$;

create trigger comunicados_auditoria
  after insert or update on public.comunicados
  for each row execute function privado.tg_auditar_comunicado();

create or replace function privado.tg_comunicados_eliminar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.estado <> 'borrador' then
    raise exception using errcode = '42501',
      message = 'Los comunicados publicados no pueden eliminarse. Utilice la opción de retiro.';
  end if;
  insert into public.auditoria (id_municipalidad, id_usuario, id_comunicado, accion, detalles)
  values (
    old.id_municipalidad,
    privado.id_actor(),
    null,
    'COMUNICADO_BORRADOR_ELIMINADO',
    pg_catalog.jsonb_build_object(
      'id_comunicado', old.id_comunicado,
      'titulo', old.titulo,
      'origen', case when auth.uid() is null then 'sistema' else 'api' end
    )
  );
  return old;
end;
$$;

create trigger comunicados_eliminar
  before delete on public.comunicados
  for each row execute function privado.tg_comunicados_eliminar();

-- ---------------------------------------------------------------------
-- Integridad y auditoría de usuarios
-- ---------------------------------------------------------------------
create or replace function privado.tg_usuarios_integridad()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.id_usuario is distinct from old.id_usuario
     or new.id_municipalidad is distinct from old.id_municipalidad
     or new.created_at is distinct from old.created_at then
    raise exception using errcode = '42501',
      message = 'No se puede cambiar la identidad ni la municipalidad de un usuario.';
  end if;
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

create trigger usuarios_integridad
  before update on public.usuarios
  for each row execute function privado.tg_usuarios_integridad();

create or replace function privado.tg_auditar_usuario()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rol_anterior text;
  v_rol_nuevo    text;
begin
  select r.nombre_rol into v_rol_nuevo from public.roles r where r.id_rol = new.id_rol;

  if tg_op = 'INSERT' then
    insert into public.auditoria (id_municipalidad, id_usuario, accion, detalles)
    values (new.id_municipalidad, privado.id_actor(), 'USUARIO_CREADO',
      pg_catalog.jsonb_build_object('id_usuario_afectado', new.id_usuario, 'nombre', new.nombre,
        'correo', new.correo, 'rol', v_rol_nuevo, 'estado', new.estado));
    return null;
  end if;

  if new.id_rol is distinct from old.id_rol then
    select r.nombre_rol into v_rol_anterior from public.roles r where r.id_rol = old.id_rol;
    insert into public.auditoria (id_municipalidad, id_usuario, accion, detalles)
    values (new.id_municipalidad, privado.id_actor(), 'USUARIO_ROL_CAMBIADO',
      pg_catalog.jsonb_build_object('id_usuario_afectado', new.id_usuario, 'nombre', new.nombre,
        'rol_anterior', v_rol_anterior, 'rol_nuevo', v_rol_nuevo));
  end if;

  if new.estado is distinct from old.estado then
    insert into public.auditoria (id_municipalidad, id_usuario, accion, detalles)
    values (new.id_municipalidad, privado.id_actor(),
      case when new.estado = 'activo' then 'USUARIO_ACTIVADO' else 'USUARIO_DESACTIVADO' end,
      pg_catalog.jsonb_build_object('id_usuario_afectado', new.id_usuario, 'nombre', new.nombre,
        'estado_anterior', old.estado, 'estado_nuevo', new.estado));
  end if;

  if new.nombre is distinct from old.nombre or new.correo is distinct from old.correo then
    insert into public.auditoria (id_municipalidad, id_usuario, accion, detalles)
    values (new.id_municipalidad, privado.id_actor(), 'USUARIO_ACTUALIZADO',
      pg_catalog.jsonb_build_object('id_usuario_afectado', new.id_usuario,
        'nombre_anterior', old.nombre, 'nombre_nuevo', new.nombre,
        'correo_anterior', old.correo, 'correo_nuevo', new.correo));
  end if;
  return null;
end;
$$;

create trigger usuarios_auditoria
  after insert or update on public.usuarios
  for each row execute function privado.tg_auditar_usuario();

-- ---------------------------------------------------------------------
-- Auditoría de municipalidades
-- ---------------------------------------------------------------------
create or replace function privado.tg_auditar_municipalidad()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.auditoria (id_municipalidad, id_usuario, accion, detalles)
  values (
    new.id_municipalidad,
    null,
    case when tg_op = 'INSERT' then 'MUNICIPALIDAD_CREADA' else 'MUNICIPALIDAD_ACTUALIZADA' end,
    pg_catalog.jsonb_build_object('nombre', new.nombre, 'distrito', new.distrito, 'estado', new.estado,
      'origen', 'sistema')
  );
  return null;
end;
$$;

create trigger municipalidades_auditoria
  after insert or update on public.municipalidades
  for each row execute function privado.tg_auditar_municipalidad();

-- ---------------------------------------------------------------------
-- Auditoría inmutable (solo inserción)
-- Única excepción: la acción automática ON DELETE SET NULL de la clave
-- foránea cuando se elimina un BORRADOR (solo cambia id_comunicado).
-- ---------------------------------------------------------------------
create or replace function privado.tg_auditoria_inmutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_level = 'ROW' and tg_op = 'UPDATE' then
    if old.id_comunicado is not null
       and new.id_comunicado is null
       and (pg_catalog.to_jsonb(new) - 'id_comunicado') = (pg_catalog.to_jsonb(old) - 'id_comunicado') then
      return new;
    end if;
  end if;
  raise exception using errcode = '42501',
    message = 'Los registros de auditoría no pueden modificarse ni eliminarse.';
end;
$$;

create trigger auditoria_inmutable
  before update or delete on public.auditoria
  for each row execute function privado.tg_auditoria_inmutable();

create trigger auditoria_sin_truncate
  before truncate on public.auditoria
  for each statement execute function privado.tg_auditoria_inmutable();
