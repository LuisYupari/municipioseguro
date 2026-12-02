// Exportación lógica de los datos (compartida por scripts/respaldo.mjs y las pruebas).
// `consultar(sql)` debe devolver { rows: [...] } (cliente pg o PGlite).

export const TABLAS_RESPALDO = [
  ['municipalidades', 'created_at, id_municipalidad'],
  ['roles', 'id_rol'],
  ['usuarios', 'created_at, id_usuario'],
  ['comunicados', 'created_at, id_comunicado'],
  ['auditoria', 'fecha, id_auditoria'],
];

export async function exportarDatos(consultar) {
  const datos = {};
  const conteos = {};
  for (const [tabla, orden] of TABLAS_RESPALDO) {
    const r = await consultar(
      `select coalesce(jsonb_agg(to_jsonb(t) order by ${orden}), '[]'::jsonb) as filas from public.${tabla} t`,
    );
    datos[tabla] = r.rows[0].filas;
    conteos[tabla] = datos[tabla].length;
  }
  const auth = await consultar(`select coalesce(jsonb_agg(jsonb_build_object('id', u.id, 'email', u.email) order by u.email), '[]'::jsonb) as filas
                                  from auth.users u where u.id in (select id_usuario from public.usuarios)`);
  datos.auth_users = auth.rows[0].filas;
  conteos.auth_users = datos.auth_users.length;
  return { datos, conteos };
}
