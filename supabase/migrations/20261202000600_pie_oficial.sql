-- =====================================================================
-- MunicipioSeguro · Migración 6: pie oficial de difusión
--
-- Problema: la municipalidad difunde el comunicado por WhatsApp/SMS con un
-- pie que indica el código y el enlace de verificación. El ciudadano copia
-- el mensaje COMPLETO; si el pie formara parte del texto comparado, un
-- comunicado auténtico daría "DISCREPANCIA".
--
-- Solución: antes de comparar, se retira el pie SOLO si es exactamente el
-- pie oficial (mismo formato, MISMO código consultado y enlace al dominio
-- oficial). Cualquier otro texto o enlace añadido permanece en el mensaje
-- y produce DISCREPANCIA (un atacante no puede añadir un enlace falso a un
-- texto auténtico y obtener "verificado").
--
-- Formato del pie (al final del mensaje, en líneas propias):
--   Código de verificación: MS-XXXX-XXXX-XXXX
--   Verifícalo en: https://municipioseguro.vercel.app/c/MS-XXXX-XXXX-XXXX
-- La segunda línea es opcional. Si el dominio oficial cambia, se actualiza
-- privado.dominio_oficial() con una nueva migración.
-- =====================================================================

create or replace function privado.dominio_oficial()
returns text
language sql
immutable
set search_path = ''
as $$
  select 'https://municipioseguro.vercel.app';
$$;

create or replace function privado.pie_oficial(p_codigo text)
returns text
language sql
immutable
set search_path = ''
as $$
  select 'Código de verificación: ' || p_codigo || E'\n'
      || 'Verifícalo en: ' || privado.dominio_oficial() || '/c/' || p_codigo;
$$;

-- Devuelve el texto normalizado sin el pie oficial del código indicado.
-- Si no termina exactamente con ese pie, lo devuelve normalizado y sin cambios.
create or replace function privado.quitar_pie_oficial(p_texto text, p_codigo text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v        text;
  v_linea1 text;
  v_pie    text;
  v_resto  text;
begin
  if p_texto is null or p_codigo is null then
    return privado.normalizar_contenido(p_texto);
  end if;
  v := privado.normalizar_contenido(p_texto);
  v_linea1 := 'Código de verificación: ' || p_codigo;
  v_pie := privado.pie_oficial(p_codigo);

  if pg_catalog.right(v, pg_catalog.char_length(v_pie)) = v_pie then
    v_resto := pg_catalog.left(v, pg_catalog.char_length(v) - pg_catalog.char_length(v_pie));
  elsif pg_catalog.right(v, pg_catalog.char_length(v_linea1)) = v_linea1 then
    v_resto := pg_catalog.left(v, pg_catalog.char_length(v) - pg_catalog.char_length(v_linea1));
  else
    return v;
  end if;

  -- El pie debe ocupar líneas propias (o ser todo el texto).
  if v_resto <> '' and pg_catalog.right(v_resto, 1) <> E'\n' then
    return v;
  end if;
  return privado.normalizar_contenido(v_resto);
end;
$$;

-- Extrae el código de un pie oficial al final del texto (para la búsqueda
-- solo por contenido). Devuelve NULL si no hay pie oficial.
create or replace function privado.codigo_en_pie(p_texto text)
returns text
language sql
immutable
set search_path = ''
as $$
  select (pg_catalog.regexp_match(
    privado.normalizar_contenido(p_texto),
    '(?:^|\n)Código de verificación: (MS-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4}-[0-9A-HJKMNP-TV-Z]{4})(?:\nVerifícalo en: [^\n]+)?$'
  ))[1];
$$;

-- ---------------------------------------------------------------------
-- verificar_comunicado: igual que en la migración 4, pero compara el
-- contenido sin el pie oficial del código consultado.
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
  v_cuerpo    text;
  v_con_pie   boolean := false;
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

  if p_contenido is not null then
    v_cuerpo := privado.quitar_pie_oficial(p_contenido, v_codigo);
    v_con_pie := v_cuerpo <> privado.normalizar_contenido(p_contenido);
    if v_cuerpo <> '' then
      v_hash_rec := privado.calcular_hash(v_cuerpo);
      v_coincide := (v_hash_rec = v_hash);
    end if;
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
    'pie_oficial_detectado', v_con_pie,
    'hash_contenido_recibido', v_hash_rec,
    'comunicado', privado.comunicado_publico_json(v_id)
  );
end;
$$;

-- ---------------------------------------------------------------------
-- buscar_comunicado_por_contenido: si el texto trae el pie oficial, lo
-- retira (para el código que indica) antes de calcular el hash.
-- ---------------------------------------------------------------------
create or replace function public.buscar_comunicado_por_contenido(p_contenido text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_codigo_pie    text;
  v_cuerpo        text;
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

  v_codigo_pie := privado.codigo_en_pie(p_contenido);
  v_cuerpo := case when v_codigo_pie is null then privado.normalizar_contenido(p_contenido)
                   else privado.quitar_pie_oficial(p_contenido, v_codigo_pie) end;
  if v_cuerpo = '' then
    return pg_catalog.jsonb_build_object('resultado', 'CONTENIDO_VACIO');
  end if;
  v_hash := privado.calcular_hash(v_cuerpo);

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
    'pie_oficial_detectado', v_codigo_pie is not null,
    'hash_contenido_recibido', v_hash,
    'coincidencias', v_coincidencias
  );
end;
$$;

-- Privilegios: las funciones internas no son ejecutables desde la API.
revoke execute on function
  privado.dominio_oficial(),
  privado.pie_oficial(text),
  privado.quitar_pie_oficial(text, text),
  privado.codigo_en_pie(text)
from public, anon, authenticated;

-- create or replace conserva los privilegios; se reafirman por claridad.
revoke execute on function public.verificar_comunicado(text, text), public.buscar_comunicado_por_contenido(text)
  from public;
grant execute on function public.verificar_comunicado(text, text), public.buscar_comunicado_por_contenido(text)
  to anon, authenticated;
