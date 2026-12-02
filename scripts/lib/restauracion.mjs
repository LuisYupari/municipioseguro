// Genera el SQL de restauración de un respaldo de MunicipioSeguro.
// El mismo SQL se usa en la prueba de restauración (PGlite) y para restaurar
// en un proyecto Supabase nuevo (SQL Editor), sobre un esquema recién creado
// con las migraciones.

/** Orden topológico: cada versión después de la que reemplaza. */
export function ordenarComunicados(filas) {
  const porId = new Map(filas.map((f) => [f.id_comunicado, f]));
  const salida = [];
  const visitados = new Set();
  const visitar = (f) => {
    if (visitados.has(f.id_comunicado)) return;
    visitados.add(f.id_comunicado);
    const anterior = f.id_comunicado_anterior && porId.get(f.id_comunicado_anterior);
    if (anterior) visitar(anterior);
    salida.push(f);
  };
  filas.forEach(visitar);
  return salida;
}

const literal = (valor) => `'${JSON.stringify(valor).replace(/'/g, "''")}'::jsonb`;

export function generarSqlRestauracion(respaldo) {
  if (respaldo.formato !== 'municipioseguro-respaldo-v1') throw new Error('Formato de respaldo no reconocido.');
  const d = respaldo.datos;
  const comunicados = ordenarComunicados(d.comunicados);
  return `-- =====================================================================
-- MunicipioSeguro · Restauración del respaldo del ${respaldo.fecha}
-- Requisitos: esquema creado con las migraciones (${respaldo.migraciones.length} archivos) y
-- las cuentas de Supabase Auth existentes con los MISMOS identificadores.
-- Se ejecuta en una sola transacción: si algo falla, no se aplica nada.
-- =====================================================================
begin;

-- 1. Comprobaciones previas
do $$
declare v_faltan text;
begin
  if exists (select 1 from public.comunicados) or exists (select 1 from public.usuarios) then
    raise exception 'La base de destino ya contiene datos. Restaure sobre un esquema vacío.';
  end if;
  select string_agg(a->>'email', ', ') into v_faltan
  from jsonb_array_elements(${literal(d.auth_users)}) a
  where not exists (select 1 from auth.users u where u.id = (a->>'id')::uuid);
  if v_faltan is not null then
    raise exception 'Faltan cuentas en Supabase Auth con el identificador original: %', v_faltan;
  end if;
end $$;

-- 2. Durante la carga se desactivan SOLO los triggers de negocio (generación de
--    código/hash, inmutabilidad y auditoría), para conservar los valores
--    originales. Las claves foráneas y restricciones siguen validándose.
alter table public.municipalidades disable trigger user;
alter table public.usuarios disable trigger user;
alter table public.comunicados disable trigger user;
alter table public.auditoria disable trigger user;

-- 3. Datos (en orden de dependencias)
insert into public.municipalidades
  select * from jsonb_populate_recordset(null::public.municipalidades, ${literal(d.municipalidades)});

delete from public.roles;
insert into public.roles overriding system value
  select * from jsonb_populate_recordset(null::public.roles, ${literal(d.roles)});
select setval(pg_get_serial_sequence('public.roles', 'id_rol'), coalesce((select max(id_rol) from public.roles), 1));

insert into public.usuarios
  select * from jsonb_populate_recordset(null::public.usuarios, ${literal(d.usuarios)});

insert into public.comunicados
  select * from jsonb_populate_recordset(null::public.comunicados, ${literal(comunicados)});

insert into public.auditoria
  select * from jsonb_populate_recordset(null::public.auditoria, ${literal(d.auditoria)});

alter table public.municipalidades enable trigger user;
alter table public.usuarios enable trigger user;
alter table public.comunicados enable trigger user;
alter table public.auditoria enable trigger user;

-- 4. Verificación de integridad: los conteos y TODOS los hashes deben coincidir
do $$
begin
  if (select count(*) from public.municipalidades) <> ${d.municipalidades.length}
     or (select count(*) from public.usuarios) <> ${d.usuarios.length}
     or (select count(*) from public.comunicados) <> ${d.comunicados.length}
     or (select count(*) from public.auditoria) <> ${d.auditoria.length} then
    raise exception 'Los conteos restaurados no coinciden con el respaldo.';
  end if;
  if exists (select 1 from public.comunicados
             where estado <> 'borrador' and hash_sha256 <> privado.calcular_hash(contenido)) then
    raise exception 'Hay comunicados cuyo hash no coincide con su contenido: respaldo alterado o dañado.';
  end if;
end $$;

commit;
`;
}
