import { getSupabase } from '@/lib/supabase';
import type {
  Categoria,
  ComunicadoPublico,
  MunicipalidadPublica,
  RespuestaBusquedaContenido,
  RespuestaVerificacion,
} from '@/types/comunicado';

/**
 * Acceso público (rol anon) al registro oficial.
 * Se listan las columnas explícitamente: el ciudadano no tiene permiso
 * sobre id_usuario (protegido por privilegios de columna en la BD).
 */
const COLUMNAS = `id_comunicado, codigo_verificacion, titulo, contenido, categoria, hash_sha256,
  fecha_publicacion, fecha_vencimiento, estado, motivo_estado, id_comunicado_anterior,
  municipalidad:municipalidades(id_municipalidad, nombre, distrito, es_demostracion, sitio_web_oficial, telefono_oficial)`;

export class ErrorServicio extends Error {}

const ERROR_GENERICO =
  'No fue posible conectarse con el registro oficial. Revisa tu conexión e inténtalo nuevamente.';

export interface FiltrosRegistro {
  texto?: string;
  idMunicipalidad?: string;
  categoria?: Categoria | '';
  desde?: string; // yyyy-mm-dd
  hasta?: string; // yyyy-mm-dd
  /** Solo comunicados publicados y no vencidos (portada). */
  soloVigentes?: boolean;
}

export const TAMANO_PAGINA = 20;

/** Quita caracteres con significado especial en los filtros de PostgREST. */
export function limpiarTextoBusqueda(texto: string): string {
  return texto
    .replace(/[,()*\\%:"']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
}

export async function listarComunicados(
  filtros: FiltrosRegistro = {},
  pagina = 0,
): Promise<{ datos: ComunicadoPublico[]; hayMas: boolean }> {
  let q = getSupabase()
    .from('comunicados')
    .select(COLUMNAS)
    .neq('estado', 'borrador')
    .order('fecha_publicacion', { ascending: false })
    .range(pagina * TAMANO_PAGINA, pagina * TAMANO_PAGINA + TAMANO_PAGINA);

  const texto = limpiarTextoBusqueda(filtros.texto ?? '');
  if (texto) {
    q = q.or(`titulo.ilike.*${texto}*,contenido.ilike.*${texto}*,codigo_verificacion.ilike.*${texto}*`);
  }
  if (filtros.soloVigentes) {
    q = q
      .eq('estado', 'publicado')
      .or(`fecha_vencimiento.is.null,fecha_vencimiento.gt.${new Date().toISOString()}`);
  }
  if (filtros.idMunicipalidad) q = q.eq('id_municipalidad', filtros.idMunicipalidad);
  if (filtros.categoria) q = q.eq('categoria', filtros.categoria);
  if (filtros.desde) q = q.gte('fecha_publicacion', `${filtros.desde}T00:00:00-05:00`);
  if (filtros.hasta) q = q.lte('fecha_publicacion', `${filtros.hasta}T23:59:59-05:00`);

  const { data, error } = await q;
  if (error) throw new ErrorServicio(ERROR_GENERICO);
  const filas = (data ?? []) as unknown as ComunicadoPublico[];
  return { datos: filas.slice(0, TAMANO_PAGINA), hayMas: filas.length > TAMANO_PAGINA };
}

export async function obtenerComunicadoPorCodigo(codigo: string): Promise<ComunicadoPublico | null> {
  const { data, error } = await getSupabase()
    .from('comunicados')
    .select(COLUMNAS)
    .eq('codigo_verificacion', codigo)
    .neq('estado', 'borrador')
    .maybeSingle();
  if (error) throw new ErrorServicio(ERROR_GENERICO);
  return data as unknown as ComunicadoPublico | null;
}

/** Código de la versión que reemplazó a un comunicado (si existe). */
export async function obtenerVersionSiguiente(idComunicado: string): Promise<string | null> {
  const { data, error } = await getSupabase()
    .from('comunicados')
    .select('codigo_verificacion')
    .eq('id_comunicado_anterior', idComunicado)
    .maybeSingle();
  if (error) throw new ErrorServicio(ERROR_GENERICO);
  return (data?.codigo_verificacion as string | undefined) ?? null;
}

export async function listarMunicipalidades(): Promise<(MunicipalidadPublica & { id_municipalidad: string })[]> {
  const { data, error } = await getSupabase()
    .from('municipalidades')
    .select('id_municipalidad, nombre, distrito, es_demostracion, sitio_web_oficial, telefono_oficial')
    .order('nombre');
  if (error) throw new ErrorServicio(ERROR_GENERICO);
  return data ?? [];
}

export async function verificarComunicado(codigo: string, contenido?: string): Promise<RespuestaVerificacion> {
  try {
    const { data, error } = await getSupabase().rpc('verificar_comunicado', {
      p_codigo: codigo,
      p_contenido: contenido?.trim() ? contenido : null,
    });
    if (error || !data) return { resultado: 'ERROR_VERIFICACION' };
    return data as RespuestaVerificacion;
  } catch {
    return { resultado: 'ERROR_VERIFICACION' };
  }
}

export async function buscarPorContenido(contenido: string): Promise<RespuestaBusquedaContenido> {
  try {
    const { data, error } = await getSupabase().rpc('buscar_comunicado_por_contenido', {
      p_contenido: contenido,
    });
    if (error || !data) return { resultado: 'ERROR_VERIFICACION' };
    return data as RespuestaBusquedaContenido;
  } catch {
    return { resultado: 'ERROR_VERIFICACION' };
  }
}
