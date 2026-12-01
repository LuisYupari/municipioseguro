-- =====================================================================
-- MunicipioSeguro · Migración 4: funciones de la API (RPC)
--
-- Reglas para cada función SECURITY DEFINER:
--   * set search_path = '' y objetos calificados con su esquema.
--   * Validación explícita de identidad, rol, estado y municipalidad.
--   * La municipalidad se toma del perfil del usuario, NUNCA de un
--     parámetro enviado por el cliente (evita manipulación de parámetros).
--   * EXECUTE revocado a PUBLIC y concedido solo al rol necesario.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Control de abuso (límite de solicitudes)
-- ---------------------------------------------------------------------

-- Sal aleatoria generada al instalar (no queda en el repositorio).
do $$
begin
  if not exists (
    select 1 from pg_catalog.pg_proc p
    join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'privado' and p.proname = 'sal_limites'
  ) then
    execute pg_catalog.format(
      'create function privado.sal_limites() returns text language sql immutable set search_path = '''' as %L',
      'select ' || pg_catalog.quote_literal(
        pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(
          pg_catalog.gen_random_uuid()::text || pg_catalog.clock_timestamp()::text, 'UTF8')), 'hex')
      )
    );
  end if;
end;
$$;

-- Identificador anónimo del cliente: SHA-256(sal | IP). Nunca se guarda la IP.
create or replace function privado.clave_cliente()
returns text
language plpgsql
stable
set search_path = ''
as $$
declare
  v_headers jsonb;
  v_ip text;
begin
  begin
    v_headers := nullif(pg_catalog.current_setting('request.headers', true), '')::jsonb;
  exception when others then
    v_headers := null;
  end;
  v_ip := coalesce(
    v_headers ->> 'cf-connecting-ip',
    v_headers ->> 'x-real-ip',
    nullif(pg_catalog.btrim(pg_catalog.split_part(v_headers ->> 'x-forwarded-for', ',', 1)), '')
  );
  if v_ip is null then
    v_ip := 'desconocido';
  end if;
  return pg_catalog.encode(
    pg_catalog.sha256(pg_catalog.convert_to(privado.sal_limites() || '|' || v_ip, 'UTF8')), 'hex');
end;
$$;

-- Registra una solicitud y devuelve FALSE si se superó el límite.
create or replace function privado.consumir_cuota(p_accion text, p_max_minuto int, p_max_hora int)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_clave   text := privado.clave_cliente();
  v_ventana timestamptz := pg_catalog.date_trunc('minute', pg_catalog.now());
  v_minuto  int;
  v_hora    int;
begin
  insert into privado.limites_solicitudes as l (clave, accion, ventana, contador)
  values (v_clave, p_accion, v_ventana, 1)
  on conflict (clave, accion, ventana) do update set contador = l.contador + 1
  returning l.contador into v_minuto;

  select coalesce(sum(l.contador), 0) into v_hora
  from privado.limites_solicitudes l
  where l.clave = v_clave and l.accion = p_accion
    and l.ventana > pg_catalog.now() - interval '1 hour';

  -- Purga ocasional de contadores antiguos (minimización de datos).
  if pg_catalog.random() < 0.02 then
    delete from privado.limites_solicitudes l where l.ventana < pg_catalog.now() - interval '2 hours';
  end if;

  return v_minuto <= p_max_minuto and v_hora <= p_max_hora;
end;
$$;

-- ---------------------------------------------------------------------
-- Representación pública de un comunicado
-- ---------------------------------------------------------------------
create or replace function privado.codigo_version_mas_reciente(p_id uuid)
returns text
language sql
stable
set search_path = ''
as $$
  with recursive cadena as (
    select c.id_comunicado, c.codigo_verificacion, 1 as nivel
    from public.comunicados c
    where c.id_comunicado_anterior = p_id
    union all
    select c.id_comunicado, c.codigo_verificacion, cadena.nivel + 1
    from public.comunicados c
    join cadena on c.id_comunicado_anterior = cadena.id_comunicado
    where cadena.nivel < 50
  )
  select cadena.codigo_verificacion from cadena order by cadena.nivel desc limit 1;
$$;

create or replace function privado.comunicado_publico_json(p_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
    'id_comunicado', c.id_comunicado,
    'codigo_verificacion', c.codigo_verificacion,
    'titulo', c.titulo,
    'contenido', c.contenido,
    'categoria', c.categoria,
    'hash_sha256', c.hash_sha256,
    'fecha_publicacion', c.fecha_publicacion,
    'fecha_vencimiento', c.fecha_vencimiento,
    'estado', c.estado,
    'vigencia', privado.vigencia(c.estado, c.fecha_vencimiento),
    'motivo_estado', c.motivo_estado,
    'codigo_version_vigente',
      case when c.estado = 'reemplazado' then privado.codigo_version_mas_reciente(c.id_comunicado) end,
    'municipalidad', pg_catalog.jsonb_build_object(
      'id_municipalidad', m.id_municipalidad,
      'nombre', m.nombre,
      'distrito', m.distrito,
      'es_demostracion', m.es_demostracion,
      'sitio_web_oficial', m.sitio_web_oficial,
      'telefono_oficial', m.telefono_oficial
    )
  )
  from public.comunicados c
  join public.municipalidades m on m.id_municipalidad = c.id_municipalidad
  where c.id_comunicado = p_id;
$$;

-- =====================================================================
-- API PÚBLICA (ciudadano, sin autenticación)
-- =====================================================================

-- ---------------------------------------------------------------------
-- verificar_comunicado: motor de verificación.
-- El contenido enviado por el ciudadano se usa solo en memoria para
-- calcular su hash: NO se almacena en ninguna tabla.
-- Resultados posibles:
--   REGISTRO_OFICIAL_ENCONTRADO · COMUNICADO_VERIFICADO ·
--   COMUNICADO_NO_REGISTRADO · DISCREPANCIA_DETECTADA ·
--   COMUNICADO_NO_VIGENTE · CODIGO_INVALIDO · CONTENIDO_DEMASIADO_LARGO ·
--   LIMITE_EXCEDIDO
-- (ERROR DE VERIFICACIÓN lo determina el cliente ante fallos de red.)
-- ---------------------------------------------------------------------
create or replace function public.verificar_comunicado(p_codigo text, p_contenido text default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_codigo    text;
  v_id        uuid;
  v_hash      text;
  v_estado    text;
  v_venc      timestamptz;
  v_hash_rec  text;
  v_coincide  boolean;
  v_vigencia  text;
  v_resultado text;
begin
  if not privado.consumir_cuota('verificar', 20, 300) then
    return pg_catalog.jsonb_build_object('resultado', 'LIMITE_EXCEDIDO');
  end if;

  if p_contenido is not null and pg_catalog.char_length(p_contenido) > 10000 then
    return pg_catalog.jsonb_build_object('resultado', 'CONTENIDO_DEMASIADO_LARGO', 'limite_caracteres', 10000);
  end if;

  v_codigo := privado.normalizar_codigo(p_codigo);
  if v_codigo is null then
    return pg_catalog.jsonb_build_object('resultado', 'CODIGO_INVALIDO');
  end if;

  select c.id_comunicado, c.hash_sha256, c.estado, c.fecha_vencimiento
    into v_id, v_hash, v_estado, v_venc
  from public.comunicados c
  join public.municipalidades m on m.id_municipalidad = c.id_municipalidad
  where c.codigo_verificacion = v_codigo
    and c.estado <> 'borrador'
    and m.estado = 'activa';

  if v_id is null then
    return pg_catalog.jsonb_build_object('resultado', 'COMUNICADO_NO_REGISTRADO', 'codigo_consultado', v_codigo);
  end if;

  if p_contenido is not null and privado.normalizar_contenido(p_contenido) <> '' then
    v_hash_rec := privado.calcular_hash(p_contenido);
    v_coincide := (v_hash_rec = v_hash);
  end if;

  v_vigencia := privado.vigencia(v_estado, v_venc);
  v_resultado := case
    when v_vigencia <> 'vigente' then 'COMUNICADO_NO_VIGENTE'
    when v_coincide is null then 'REGISTRO_OFICIAL_ENCONTRADO'
    when v_coincide then 'COMUNICADO_VERIFICADO'
    else 'DISCREPANCIA_DETECTADA'
  end;

  return pg_catalog.jsonb_build_object(
    'resultado', v_resultado,
    'codigo_consultado', v_codigo,
    'vigencia', v_vigencia,
    'contenido_comparado', v_coincide is not null,
    'contenido_coincide', v_coincide,
    'hash_contenido_recibido', v_hash_rec,
    'comunicado', privado.comunicado_publico_json(v_id)
  );
end;
$$;

-- ---------------------------------------------------------------------
-- buscar_comunicado_por_contenido: para quien solo tiene el texto.
-- Busca coincidencias EXACTAS por hash. La ausencia de coincidencia NO
-- demuestra que el mensaje sea fraudulento.
-- ---------------------------------------------------------------------
create or replace function public.buscar_comunicado_por_contenido(p_contenido text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_hash          text;
  v_coincidencias jsonb;
begin
  if not privado.consumir_cuota('buscar_contenido', 10, 100) then
    return pg_catalog.jsonb_build_object('resultado', 'LIMITE_EXCEDIDO');
  end if;
  if p_contenido is null or privado.normalizar_contenido(p_contenido) = '' then
    return pg_catalog.jsonb_build_object('resultado', 'CONTENIDO_VACIO');
  end if;
  if pg_catalog.char_length(p_contenido) > 10000 then
    return pg_catalog.jsonb_build_object('resultado', 'CONTENIDO_DEMASIADO_LARGO', 'limite_caracteres', 10000);
  end if;

  v_hash := privado.calcular_hash(p_contenido);

  select coalesce(pg_catalog.jsonb_agg(privado.comunicado_publico_json(c.id_comunicado)
                                       order by c.fecha_publicacion desc), '[]'::jsonb)
    into v_coincidencias
  from public.comunicados c
  join public.municipalidades m on m.id_municipalidad = c.id_municipalidad
  where c.hash_sha256 = v_hash
    and c.estado <> 'borrador'
    and m.estado = 'activa';

  return pg_catalog.jsonb_build_object(
    'resultado', case when pg_catalog.jsonb_array_length(v_coincidencias) > 0
                      then 'COINCIDENCIA_ENCONTRADA' else 'SIN_COINCIDENCIAS' end,
    'hash_contenido_recibido', v_hash,
    'coincidencias', v_coincidencias
  );
end;
$$;

-- =====================================================================
-- API DEL PERSONAL MUNICIPAL (requiere sesión)
-- =====================================================================

-- Exige un usuario autenticado, ACTIVO y de municipalidad ACTIVA.
create or replace function privado.exigir_personal(p_solo_admin boolean default false)
returns table (id_usuario uuid, id_municipalidad uuid, nombre_rol text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception using errcode = '42501', message = 'Debes iniciar sesión para realizar esta operación.';
  end if;
  return query select p.id_usuario, p.id_municipalidad, p.nombre_rol from privado.perfil_activo() p;
  if not found then
    raise exception using errcode = '42501',
      message = 'Tu cuenta no está autorizada o se encuentra desactivada.';
  end if;
end;
$$;

create or replace function privado.validar_datos_comunicado(
  p_titulo text, p_contenido text, p_categoria text, p_fecha_vencimiento timestamptz)
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if p_titulo is null or pg_catalog.char_length(pg_catalog.btrim(p_titulo)) not between 5 and 200 then
    raise exception using errcode = '22023', message = 'El título debe tener entre 5 y 200 caracteres.';
  end if;
  if p_titulo ~ '[[:cntrl:]]' then
    raise exception using errcode = '22023', message = 'El título contiene caracteres no permitidos.';
  end if;
  if p_contenido is null
     or pg_catalog.char_length(privado.normalizar_contenido(p_contenido)) not between 10 and 5000 then
    raise exception using errcode = '22023', message = 'El contenido debe tener entre 10 y 5000 caracteres.';
  end if;
  if p_categoria is null or p_categoria not in
     ('salud', 'residuos', 'actividades', 'vias', 'tramites', 'tributos', 'alertas', 'cultura', 'otros') then
    raise exception using errcode = '22023', message = 'La categoría seleccionada no es válida.';
  end if;
  if p_fecha_vencimiento is not null and p_fecha_vencimiento <= pg_catalog.now() then
    raise exception using errcode = '22023',
      message = 'La fecha de vigencia debe ser posterior al momento actual.';
  end if;
end;
$$;

-- Obtiene un comunicado de MI municipalidad con bloqueo de fila, y verifica
-- que el usuario pueda gestionarlo (autor o administrador).
create or replace function privado.obtener_comunicado_gestionable(p_id uuid)
returns public.comunicados
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_perfil record;
  v_c      public.comunicados;
begin
  select * into v_perfil from privado.exigir_personal();
  select * into v_c from public.comunicados c
  where c.id_comunicado = p_id and c.id_municipalidad = v_perfil.id_municipalidad
  for update;
  if v_c.id_comunicado is null then
    -- Mismo mensaje exista o no en otra municipalidad (evita enumeración).
    raise exception using errcode = 'P0002', message = 'Comunicado no encontrado en tu municipalidad.';
  end if;
  if v_perfil.nombre_rol <> 'administrador' and v_c.id_usuario <> v_perfil.id_usuario then
    raise exception using errcode = '42501',
      message = 'Solo el autor o un administrador pueden gestionar este comunicado.';
  end if;
  return v_c;
end;
$$;

create or replace function privado.resumen_comunicado(p_c public.comunicados)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
    'id_comunicado', p_c.id_comunicado,
    'estado', p_c.estado,
    'codigo_verificacion', p_c.codigo_verificacion,
    'hash_sha256', p_c.hash_sha256,
    'fecha_publicacion', p_c.fecha_publicacion,
    'fecha_vencimiento', p_c.fecha_vencimiento,
    'id_comunicado_anterior', p_c.id_comunicado_anterior
  );
$$;

-- Perfil del usuario autenticado (incluye estado aunque esté inactivo).
create or replace function public.mi_perfil()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
    'id_usuario', u.id_usuario,
    'nombre', u.nombre,
    'correo', u.correo,
    'estado', u.estado,
    'rol', r.nombre_rol,
    'municipalidad', pg_catalog.jsonb_build_object(
      'id_municipalidad', m.id_municipalidad,
      'nombre', m.nombre,
      'distrito', m.distrito,
      'estado', m.estado,
      'es_demostracion', m.es_demostracion
    )
  )
  from public.usuarios u
  join public.roles r on r.id_rol = u.id_rol
  join public.municipalidades m on m.id_municipalidad = u.id_municipalidad
  where u.id_usuario = auth.uid();
$$;

-- Crear comunicado (como borrador o publicándolo directamente).
create or replace function public.crear_comunicado(
  p_titulo text,
  p_contenido text,
  p_categoria text,
  p_fecha_vencimiento timestamptz default null,
  p_publicar boolean default false)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_perfil record;
  v_c      public.comunicados;
begin
  select * into v_perfil from privado.exigir_personal();
  perform privado.validar_datos_comunicado(p_titulo, p_contenido, p_categoria, p_fecha_vencimiento);

  insert into public.comunicados
    (id_municipalidad, id_usuario, titulo, contenido, categoria, fecha_vencimiento, estado)
  values
    (v_perfil.id_municipalidad, v_perfil.id_usuario, p_titulo, p_contenido, p_categoria,
     p_fecha_vencimiento, case when coalesce(p_publicar, false) then 'publicado' else 'borrador' end)
  returning * into v_c;

  return privado.resumen_comunicado(v_c);
end;
$$;

create or replace function public.actualizar_borrador(
  p_id_comunicado uuid,
  p_titulo text,
  p_contenido text,
  p_categoria text,
  p_fecha_vencimiento timestamptz default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_c public.comunicados;
begin
  v_c := privado.obtener_comunicado_gestionable(p_id_comunicado);
  if v_c.estado <> 'borrador' then
    raise exception using errcode = '42501',
      message = 'Solo los borradores pueden editarse. Para cambiar un comunicado publicado, cree una nueva versión.';
  end if;
  perform privado.validar_datos_comunicado(p_titulo, p_contenido, p_categoria, p_fecha_vencimiento);

  update public.comunicados c
     set titulo = p_titulo, contenido = p_contenido, categoria = p_categoria,
         fecha_vencimiento = p_fecha_vencimiento
   where c.id_comunicado = v_c.id_comunicado
  returning * into v_c;

  return privado.resumen_comunicado(v_c);
end;
$$;

create or replace function public.publicar_borrador(p_id_comunicado uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_c public.comunicados;
begin
  v_c := privado.obtener_comunicado_gestionable(p_id_comunicado);
  if v_c.estado <> 'borrador' then
    raise exception using errcode = '22023', message = 'El comunicado ya fue publicado anteriormente.';
  end if;
  perform privado.validar_datos_comunicado(v_c.titulo, v_c.contenido, v_c.categoria, v_c.fecha_vencimiento);

  update public.comunicados c set estado = 'publicado'
   where c.id_comunicado = v_c.id_comunicado
  returning * into v_c;

  return privado.resumen_comunicado(v_c);
end;
$$;

create or replace function public.eliminar_borrador(p_id_comunicado uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_c public.comunicados;
begin
  v_c := privado.obtener_comunicado_gestionable(p_id_comunicado);
  if v_c.estado <> 'borrador' then
    raise exception using errcode = '42501',
      message = 'Los comunicados publicados no pueden eliminarse. Utilice la opción de retiro.';
  end if;
  delete from public.comunicados c where c.id_comunicado = v_c.id_comunicado;
  return pg_catalog.jsonb_build_object('id_comunicado', v_c.id_comunicado, 'eliminado', true);
end;
$$;

create or replace function public.retirar_comunicado(p_id_comunicado uuid, p_motivo text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_c public.comunicados;
begin
  v_c := privado.obtener_comunicado_gestionable(p_id_comunicado);
  if v_c.estado <> 'publicado' then
    raise exception using errcode = '22023', message = 'Solo pueden retirarse comunicados publicados.';
  end if;
  if p_motivo is null or pg_catalog.char_length(pg_catalog.btrim(p_motivo)) not between 5 and 500 then
    raise exception using errcode = '22023', message = 'Indique un motivo de retiro de entre 5 y 500 caracteres.';
  end if;

  update public.comunicados c
     set estado = 'retirado', motivo_estado = pg_catalog.btrim(p_motivo)
   where c.id_comunicado = v_c.id_comunicado
  returning * into v_c;

  return privado.resumen_comunicado(v_c);
end;
$$;

-- Nueva versión: conserva la anterior como "reemplazado" y crea un nuevo
-- comunicado publicado con su propio código y hash. Todo en una transacción.
create or replace function public.crear_nueva_version(
  p_id_comunicado_anterior uuid,
  p_titulo text,
  p_contenido text,
  p_categoria text,
  p_fecha_vencimiento timestamptz,
  p_motivo text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_perfil   record;
  v_anterior public.comunicados;
  v_nuevo    public.comunicados;
begin
  v_anterior := privado.obtener_comunicado_gestionable(p_id_comunicado_anterior);
  select * into v_perfil from privado.exigir_personal();

  if v_anterior.estado <> 'publicado' then
    raise exception using errcode = '22023',
      message = 'Solo puede crearse una nueva versión de un comunicado publicado.';
  end if;
  perform privado.validar_datos_comunicado(p_titulo, p_contenido, p_categoria, p_fecha_vencimiento);
  if p_motivo is null or pg_catalog.char_length(pg_catalog.btrim(p_motivo)) not between 5 and 500 then
    raise exception using errcode = '22023',
      message = 'Indique el motivo de la actualización (entre 5 y 500 caracteres).';
  end if;
  if pg_catalog.btrim(p_titulo) = v_anterior.titulo
     and privado.normalizar_contenido(p_contenido) = v_anterior.contenido
     and p_categoria = v_anterior.categoria
     and p_fecha_vencimiento is not distinct from v_anterior.fecha_vencimiento then
    raise exception using errcode = '22023', message = 'La nueva versión no contiene cambios.';
  end if;

  insert into public.comunicados
    (id_municipalidad, id_usuario, titulo, contenido, categoria, fecha_vencimiento, estado, id_comunicado_anterior)
  values
    (v_anterior.id_municipalidad, v_perfil.id_usuario, p_titulo, p_contenido, p_categoria,
     p_fecha_vencimiento, 'publicado', v_anterior.id_comunicado)
  returning * into v_nuevo;

  update public.comunicados c
     set estado = 'reemplazado', motivo_estado = pg_catalog.btrim(p_motivo)
   where c.id_comunicado = v_anterior.id_comunicado;

  return privado.resumen_comunicado(v_nuevo);
end;
$$;

-- Estadísticas institucionales básicas (conteos reales de la BD).
create or replace function public.estadisticas_municipalidad()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_perfil record;
  v_res    jsonb;
begin
  select * into v_perfil from privado.exigir_personal();

  select pg_catalog.jsonb_build_object(
    'total', count(*),
    'borradores', count(*) filter (where c.estado = 'borrador'),
    'vigentes', count(*) filter (where privado.vigencia(c.estado, c.fecha_vencimiento) = 'vigente'),
    'vencidos', count(*) filter (where privado.vigencia(c.estado, c.fecha_vencimiento) = 'vencido'),
    'retirados', count(*) filter (where c.estado = 'retirado'),
    'reemplazados', count(*) filter (where c.estado = 'reemplazado')
  ) into v_res
  from public.comunicados c
  where c.id_municipalidad = v_perfil.id_municipalidad;

  if v_perfil.nombre_rol = 'administrador' then
    v_res := v_res || (
      select pg_catalog.jsonb_build_object(
        'usuarios_activos', count(*) filter (where u.estado = 'activo'),
        'usuarios_inactivos', count(*) filter (where u.estado = 'inactivo'))
      from public.usuarios u where u.id_municipalidad = v_perfil.id_municipalidad
    );
  end if;
  return v_res;
end;
$$;

-- =====================================================================
-- API DEL ADMINISTRADOR
-- =====================================================================
create or replace function privado.obtener_usuario_administrable(p_id_usuario uuid)
returns public.usuarios
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_perfil record;
  v_u      public.usuarios;
begin
  select * into v_perfil from privado.exigir_personal();
  if v_perfil.nombre_rol <> 'administrador' then
    raise exception using errcode = '42501', message = 'Solo un administrador puede gestionar usuarios.';
  end if;
  if p_id_usuario = v_perfil.id_usuario then
    raise exception using errcode = '42501', message = 'No puedes modificar tu propio rol ni tu propio estado.';
  end if;
  select * into v_u from public.usuarios u
  where u.id_usuario = p_id_usuario and u.id_municipalidad = v_perfil.id_municipalidad
  for update;
  if v_u.id_usuario is null then
    raise exception using errcode = 'P0002', message = 'Usuario no encontrado en tu municipalidad.';
  end if;
  return v_u;
end;
$$;

create or replace function public.admin_cambiar_rol_usuario(p_id_usuario uuid, p_nombre_rol text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_u      public.usuarios;
  v_id_rol smallint;
begin
  v_u := privado.obtener_usuario_administrable(p_id_usuario);
  select r.id_rol into v_id_rol from public.roles r where r.nombre_rol = p_nombre_rol;
  if v_id_rol is null then
    raise exception using errcode = '22023', message = 'El rol indicado no existe.';
  end if;
  update public.usuarios u set id_rol = v_id_rol where u.id_usuario = v_u.id_usuario;
  return pg_catalog.jsonb_build_object('id_usuario', v_u.id_usuario, 'rol', p_nombre_rol);
end;
$$;

create or replace function public.admin_cambiar_estado_usuario(p_id_usuario uuid, p_estado text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_u public.usuarios;
begin
  v_u := privado.obtener_usuario_administrable(p_id_usuario);
  if p_estado is null or p_estado not in ('activo', 'inactivo') then
    raise exception using errcode = '22023', message = 'El estado debe ser "activo" o "inactivo".';
  end if;
  update public.usuarios u set estado = p_estado where u.id_usuario = v_u.id_usuario;
  return pg_catalog.jsonb_build_object('id_usuario', v_u.id_usuario, 'estado', p_estado);
end;
$$;

-- =====================================================================
-- APROVISIONAMIENTO SEGURO (solo propietario de la BD / SQL Editor)
-- Vincula un usuario ya creado en Supabase Auth con su perfil
-- institucional. No es ejecutable desde la API.
-- =====================================================================
create or replace function privado.aprovisionar_usuario(
  p_correo text, p_nombre text, p_id_municipalidad uuid, p_nombre_rol text)
returns uuid
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_id_auth uuid;
  v_id_rol  smallint;
begin
  select a.id into v_id_auth from auth.users a where lower(a.email) = lower(p_correo);
  if v_id_auth is null then
    raise exception using errcode = 'P0002', message = pg_catalog.format(
      'No existe el usuario %s en Supabase Auth. Créelo primero en Authentication → Users.', p_correo);
  end if;
  select r.id_rol into v_id_rol from public.roles r where r.nombre_rol = p_nombre_rol;
  if v_id_rol is null then
    raise exception using errcode = '22023', message = 'Rol inexistente.';
  end if;
  insert into public.usuarios (id_usuario, id_municipalidad, id_rol, nombre, correo)
  values (v_id_auth, p_id_municipalidad, v_id_rol, p_nombre, lower(p_correo))
  on conflict (id_usuario) do update
    set id_rol = excluded.id_rol, nombre = excluded.nombre;
  return v_id_auth;
end;
$$;

-- =====================================================================
-- PRIVILEGIOS DE EJECUCIÓN
-- =====================================================================
revoke execute on all functions in schema privado from public, anon, authenticated;
grant execute on function
  privado.perfil_activo(),
  privado.mi_municipalidad(),
  privado.es_personal_activo(),
  privado.es_administrador()
to authenticated;

revoke execute on function
  public.verificar_comunicado(text, text),
  public.buscar_comunicado_por_contenido(text),
  public.mi_perfil(),
  public.crear_comunicado(text, text, text, timestamptz, boolean),
  public.actualizar_borrador(uuid, text, text, text, timestamptz),
  public.publicar_borrador(uuid),
  public.eliminar_borrador(uuid),
  public.retirar_comunicado(uuid, text),
  public.crear_nueva_version(uuid, text, text, text, timestamptz, text),
  public.estadisticas_municipalidad(),
  public.admin_cambiar_rol_usuario(uuid, text),
  public.admin_cambiar_estado_usuario(uuid, text)
from public, anon, authenticated;

-- Ciudadano (anon) y personal: verificación pública.
grant execute on function
  public.verificar_comunicado(text, text),
  public.buscar_comunicado_por_contenido(text)
to anon, authenticated;

-- Solo personal autenticado (cada función valida además rol y estado).
grant execute on function
  public.mi_perfil(),
  public.crear_comunicado(text, text, text, timestamptz, boolean),
  public.actualizar_borrador(uuid, text, text, text, timestamptz),
  public.publicar_borrador(uuid),
  public.eliminar_borrador(uuid),
  public.retirar_comunicado(uuid, text),
  public.crear_nueva_version(uuid, text, text, text, timestamptz, text),
  public.estadisticas_municipalidad(),
  public.admin_cambiar_rol_usuario(uuid, text),
  public.admin_cambiar_estado_usuario(uuid, text)
to authenticated;
