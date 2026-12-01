-- =====================================================================
-- MunicipioSeguro · Datos de DEMOSTRACIÓN (ficticios)
--
-- ⚠️ Todas las municipalidades, personas y comunicados son FICTICIOS.
--    No representan a ninguna municipalidad real.
--
-- REQUISITO PREVIO (procedimiento seguro de aprovisionamiento):
--   Crear en Supabase → Authentication → Users → "Add user" →
--   "Create new user" (marcando "Auto Confirm User") estas 3 cuentas,
--   con contraseñas que SOLO tú conozcas (no se guardan en el repositorio):
--     · admin.demo@municipioseguro.test        (administrador, Nueva Esperanza)
--     · funcionario.demo@municipioseguro.test  (funcionario,   Nueva Esperanza)
--     · funcionario.norte@municipioseguro.test (funcionario,   Los Álamos)
--
-- Luego ejecutar este archivo completo en el SQL Editor.
-- Es idempotente: si los datos ya existen, no los duplica.
-- =====================================================================

do $$
declare
  c_admin      constant text := 'admin.demo@municipioseguro.test';
  c_func       constant text := 'funcionario.demo@municipioseguro.test';
  c_func_norte constant text := 'funcionario.norte@municipioseguro.test';

  v_muni       uuid;
  v_muni_norte uuid;
  v_admin      uuid;
  v_func       uuid;
  v_func_norte uuid;
  v_id         uuid;
  v_pred_v1    uuid;
begin
  -- 1. Verificar que las cuentas de Auth existan --------------------------
  if (select count(*) from auth.users where lower(email) in (c_admin, c_func, c_func_norte)) < 3 then
    raise exception 'Faltan cuentas de demostración en Supabase Auth. Cree: %, %, % (Authentication → Users → Add user).',
      c_admin, c_func, c_func_norte;
  end if;

  -- 2. Municipalidades ficticias ----------------------------------------
  insert into public.municipalidades (nombre, distrito, estado, es_demostracion, sitio_web_oficial, telefono_oficial)
  values ('Municipalidad Distrital de Nueva Esperanza (DEMO)', 'Nueva Esperanza (distrito ficticio)', 'activa', true,
          null, '(01) 555-0100')
  on conflict (nombre) do nothing;
  insert into public.municipalidades (nombre, distrito, estado, es_demostracion, sitio_web_oficial, telefono_oficial)
  values ('Municipalidad Distrital de Los Álamos (DEMO)', 'Los Álamos (distrito ficticio)', 'activa', true,
          null, '(01) 555-0200')
  on conflict (nombre) do nothing;

  select id_municipalidad into v_muni from public.municipalidades
   where nombre = 'Municipalidad Distrital de Nueva Esperanza (DEMO)';
  select id_municipalidad into v_muni_norte from public.municipalidades
   where nombre = 'Municipalidad Distrital de Los Álamos (DEMO)';

  -- 3. Perfiles institucionales -----------------------------------------
  v_admin      := privado.aprovisionar_usuario(c_admin, 'Ana Demo Administradora', v_muni, 'administrador');
  v_func       := privado.aprovisionar_usuario(c_func, 'Carlos Demo Funcionario', v_muni, 'funcionario');
  v_func_norte := privado.aprovisionar_usuario(c_func_norte, 'Elena Demo Funcionaria Norte', v_muni_norte, 'funcionario');

  -- 4. Comunicados (solo si aún no existen) ------------------------------
  if exists (select 1 from public.comunicados where id_municipalidad = v_muni) then
    raise notice 'Los comunicados de demostración ya estaban cargados. No se duplicaron.';
    return;
  end if;

  -- Vigentes
  insert into public.comunicados (id_municipalidad, id_usuario, titulo, contenido, categoria, estado, fecha_publicacion, fecha_vencimiento) values
  (v_muni, v_func, 'Campaña gratuita de vacunación contra la influenza',
   E'La Municipalidad Distrital de Nueva Esperanza informa que el sábado y domingo se realizará una campaña gratuita de vacunación contra la influenza en el Centro de Salud Municipal, de 8:00 a. m. a 2:00 p. m.\n\nDirigido a adultos mayores, gestantes y niños menores de 5 años. Llevar DNI.\n\nLa vacunación es totalmente GRATUITA. Ningún personal municipal solicitará pagos ni datos bancarios.',
   'salud', 'publicado', now() - interval '2 days', now() + interval '30 days'),
  (v_muni, v_func, 'Nuevo horario de recolección de residuos sólidos',
   E'A partir del lunes, el camión recolector pasará por las zonas A y B de lunes a sábado entre las 7:00 p. m. y las 9:00 p. m.\n\nSaque sus residuos solo en el horario indicado y en bolsas cerradas. Para consultas, comuníquese al (01) 555-0100.',
   'residuos', 'publicado', now() - interval '5 days', null),
  (v_muni, v_admin, 'Feria de emprendedores en la plaza principal',
   E'Invitamos a la comunidad a la Feria de Emprendedores que se realizará en la plaza principal el último domingo del mes, de 10:00 a. m. a 6:00 p. m.\n\nLa inscripción de emprendedores es gratuita y presencial en la Subgerencia de Desarrollo Económico.',
   'actividades', 'publicado', now() - interval '1 day', now() + interval '20 days'),
  (v_muni, v_func, 'Cierre temporal de la Av. Los Pinos por mantenimiento',
   E'Por trabajos de mantenimiento de pistas, la Av. Los Pinos (cuadras 3 a 7) permanecerá cerrada al tránsito vehicular durante 10 días.\n\nUse como vías alternas la Av. Las Flores y el Jr. Los Cedros. Agradecemos su comprensión.',
   'vias', 'publicado', now() - interval '3 days', now() + interval '10 days'),
  (v_muni, v_admin, 'Requisitos para obtener la licencia de funcionamiento',
   E'Para tramitar la licencia de funcionamiento presente en la Plataforma de Atención al Ciudadano:\n1. Solicitud con carácter de declaración jurada.\n2. Copia del DNI del titular.\n3. Pago de la tasa en caja municipal o agentes autorizados.\n\nEl trámite es personal y no requiere intermediarios.',
   'tramites', 'publicado', now() - interval '10 days', null),
  (v_muni, v_admin, 'Descuento de arbitrios por pago puntual',
   E'Los contribuyentes que paguen sus arbitrios municipales hasta el día 15 obtendrán un descuento del 10 %.\n\nEl pago se realiza ÚNICAMENTE en la caja municipal o en los agentes bancarios autorizados publicados en este registro.\n\nLa Municipalidad NUNCA solicita depósitos a cuentas personales ni pagos por WhatsApp.',
   'tributos', 'publicado', now() - interval '4 days', now() + interval '25 days'),
  (v_muni, v_admin, 'Alerta: mensajes falsos que suplantan a la municipalidad',
   E'Se han detectado mensajes por WhatsApp y SMS que suplantan a esta municipalidad y solicitan pagos de supuestas multas mediante enlaces desconocidos.\n\nNo abra esos enlaces ni comparta sus datos personales. Verifique todo comunicado en este registro oficial antes de confiar.',
   'alertas', 'publicado', now() - interval '6 hours', null),
  (v_muni, v_func, 'Festival de danzas folclóricas',
   E'La Gerencia de Cultura invita al Festival de Danzas Folclóricas que se realizará en el anfiteatro municipal el sábado a las 4:00 p. m.\n\nIngreso libre. Participan agrupaciones de los colegios del distrito.',
   'cultura', 'publicado', now() - interval '2 days', now() + interval '15 days');

  -- Vencido
  insert into public.comunicados (id_municipalidad, id_usuario, titulo, contenido, categoria, estado, fecha_publicacion, fecha_vencimiento)
  values (v_muni, v_func, 'Campaña de salud visual gratuita',
   E'Se realizará una campaña de despistaje de problemas visuales en el local comunal del Sector 4 los días 10 y 11 del presente mes.\n\nAtención gratuita por orden de llegada.',
   'salud', 'publicado', now() - interval '60 days', now() - interval '30 days');

  -- Retirado
  insert into public.comunicados (id_municipalidad, id_usuario, titulo, contenido, categoria, estado, fecha_publicacion, fecha_vencimiento)
  values (v_muni, v_func, 'Jornada de limpieza comunitaria en el parque central',
   E'Convocamos a los vecinos a la jornada de limpieza comunitaria del parque central el domingo a las 8:00 a. m.\n\nLa municipalidad proporcionará guantes y bolsas.',
   'residuos', 'publicado', now() - interval '8 days', now() + interval '5 days')
  returning id_comunicado into v_id;
  update public.comunicados set estado = 'retirado',
         motivo_estado = 'Actividad cancelada por condiciones climáticas. Se anunciará una nueva fecha.'
   where id_comunicado = v_id;

  -- Reemplazado (v1) y su nueva versión (v2)
  insert into public.comunicados (id_municipalidad, id_usuario, titulo, contenido, categoria, estado, fecha_publicacion, fecha_vencimiento)
  values (v_muni, v_admin, 'Cronograma de pago del impuesto predial',
   E'El pago de la primera cuota del impuesto predial vence el último día hábil de febrero.\n\nPuede pagar en la caja municipal de lunes a viernes de 8:00 a. m. a 4:00 p. m.',
   'tributos', 'publicado', now() - interval '20 days', now() + interval '40 days')
  returning id_comunicado into v_pred_v1;

  insert into public.comunicados (id_municipalidad, id_usuario, titulo, contenido, categoria, estado, fecha_publicacion, fecha_vencimiento, id_comunicado_anterior)
  values (v_muni, v_admin, 'Cronograma de pago del impuesto predial (actualizado)',
   E'El pago de la primera cuota del impuesto predial vence el último día hábil de marzo (fecha prorrogada).\n\nPuede pagar en la caja municipal de lunes a sábado de 8:00 a. m. a 6:00 p. m.',
   'tributos', 'publicado', now() - interval '7 days', now() + interval '60 days', v_pred_v1);
  update public.comunicados set estado = 'reemplazado',
         motivo_estado = 'Prórroga del plazo y ampliación del horario de atención.'
   where id_comunicado = v_pred_v1;

  -- Borrador (no debe ser visible públicamente)
  insert into public.comunicados (id_municipalidad, id_usuario, titulo, contenido, categoria, estado)
  values (v_muni, v_func, 'Taller de prevención de fraudes digitales (borrador)',
   E'Borrador interno: taller para adultos mayores sobre cómo identificar mensajes fraudulentos. Fecha por confirmar.',
   'actividades', 'borrador');

  -- Segunda municipalidad (para demostrar aislamiento entre municipalidades)
  insert into public.comunicados (id_municipalidad, id_usuario, titulo, contenido, categoria, estado, fecha_publicacion, fecha_vencimiento)
  values (v_muni_norte, v_func_norte, 'Mantenimiento de áreas verdes en Los Álamos',
   E'La Municipalidad Distrital de Los Álamos realizará el mantenimiento de parques y bermas centrales durante el presente mes.\n\nSe solicita no estacionar vehículos en las zonas señalizadas.',
   'vias', 'publicado', now() - interval '3 days', now() + interval '30 days');
  insert into public.comunicados (id_municipalidad, id_usuario, titulo, contenido, categoria, estado)
  values (v_muni_norte, v_func_norte, 'Borrador interno de Los Álamos',
   E'Este borrador pertenece a otra municipalidad y no debe ser visible para Nueva Esperanza.',
   'otros', 'borrador');

  raise notice 'Datos de demostración cargados correctamente.';
end;
$$;

-- Resumen para la demostración: códigos generados y escenario de cada uno.
select
  m.nombre as municipalidad,
  c.codigo_verificacion,
  c.estado,
  privado.vigencia(c.estado, c.fecha_vencimiento) as vigencia,
  c.titulo
from public.comunicados c
join public.municipalidades m on m.id_municipalidad = c.id_municipalidad
where m.es_demostracion
order by m.nombre, c.fecha_publicacion desc nulls last;
