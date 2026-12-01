import type { PostgrestError } from '@supabase/supabase-js';
import { getSupabase } from '@/lib/supabase';
import type {
  ComunicadoPanel,
  DatosComunicado,
  Estadisticas,
  Perfil,
  RegistroAuditoria,
  Rol,
  UsuarioPanel,
} from '@/types/panel';

/**
 * Operaciones del personal municipal. TODAS las escrituras pasan por
 * funciones RPC que validan permisos en la base de datos: el frontend
 * solo refleja lo que el servidor autoriza.
 */
export class ErrorPanel extends Error {}

// Códigos SQLSTATE cuyos mensajes escribimos nosotros (en español y seguros de mostrar).
const CODIGOS_PROPIOS = new Set(['22023', '42501', 'P0001', 'P0002']);

function traducir(error: PostgrestError | null): never | void {
  if (!error) return;
  if (CODIGOS_PROPIOS.has(error.code) && error.message) throw new ErrorPanel(error.message);
  throw new ErrorPanel('No fue posible completar la operación. Inténtalo nuevamente.');
}

/** "2026-12-31" → fin del día en hora de Lima. */
export const venceAIso = (vence: string) => (vence ? `${vence}T23:59:59-05:00` : null);

export async function obtenerPerfil(): Promise<Perfil | null> {
  const { data, error } = await getSupabase().rpc('mi_perfil');
  traducir(error);
  return (data as Perfil | null) ?? null;
}

export async function obtenerEstadisticas(): Promise<Estadisticas> {
  const { data, error } = await getSupabase().rpc('estadisticas_municipalidad');
  traducir(error);
  return data as Estadisticas;
}

export async function listarComunicadosPanel(idMunicipalidad: string): Promise<ComunicadoPanel[]> {
  const { data, error } = await getSupabase()
    .from('comunicados')
    .select('*')
    .eq('id_municipalidad', idMunicipalidad)
    .order('updated_at', { ascending: false })
    .limit(300);
  traducir(error);
  return (data ?? []) as ComunicadoPanel[];
}

export async function obtenerComunicadoPanel(id: string): Promise<ComunicadoPanel | null> {
  const { data, error } = await getSupabase().from('comunicados').select('*').eq('id_comunicado', id).maybeSingle();
  traducir(error);
  return data as ComunicadoPanel | null;
}

interface Resumen {
  id_comunicado: string;
  codigo_verificacion: string | null;
  estado: string;
}

async function llamar<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await getSupabase().rpc(fn, args);
  traducir(error);
  return data as T;
}

export const crearComunicado = (d: DatosComunicado, publicar: boolean) =>
  llamar<Resumen>('crear_comunicado', {
    p_titulo: d.titulo,
    p_contenido: d.contenido,
    p_categoria: d.categoria,
    p_fecha_vencimiento: venceAIso(d.vence),
    p_publicar: publicar,
  });

export const actualizarBorrador = (id: string, d: DatosComunicado) =>
  llamar<Resumen>('actualizar_borrador', {
    p_id_comunicado: id,
    p_titulo: d.titulo,
    p_contenido: d.contenido,
    p_categoria: d.categoria,
    p_fecha_vencimiento: venceAIso(d.vence),
  });

export const publicarBorrador = (id: string) => llamar<Resumen>('publicar_borrador', { p_id_comunicado: id });
export const eliminarBorrador = (id: string) => llamar<unknown>('eliminar_borrador', { p_id_comunicado: id });
export const retirarComunicado = (id: string, motivo: string) =>
  llamar<Resumen>('retirar_comunicado', { p_id_comunicado: id, p_motivo: motivo });

export const crearNuevaVersion = (idAnterior: string, d: DatosComunicado, motivo: string) =>
  llamar<Resumen>('crear_nueva_version', {
    p_id_comunicado_anterior: idAnterior,
    p_titulo: d.titulo,
    p_contenido: d.contenido,
    p_categoria: d.categoria,
    p_fecha_vencimiento: venceAIso(d.vence),
    p_motivo: motivo,
  });

// ------------------------- Administrador -------------------------

export async function listarUsuarios(): Promise<UsuarioPanel[]> {
  const { data, error } = await getSupabase()
    .from('usuarios')
    .select('id_usuario, nombre, correo, estado, created_at, rol:roles(nombre_rol)')
    .order('nombre');
  traducir(error);
  return (data ?? []) as unknown as UsuarioPanel[];
}

export const cambiarRol = (id: string, rol: Rol) =>
  llamar<unknown>('admin_cambiar_rol_usuario', { p_id_usuario: id, p_nombre_rol: rol });
export const cambiarEstado = (id: string, estado: 'activo' | 'inactivo') =>
  llamar<unknown>('admin_cambiar_estado_usuario', { p_id_usuario: id, p_estado: estado });

export async function crearFuncionario(datos: { nombre: string; correo: string; rol: Rol }) {
  const { data, error } = await getSupabase().functions.invoke('crear-funcionario', { body: datos });
  if (error) {
    let mensaje = 'No fue posible crear la cuenta. Verifica que la función "crear-funcionario" esté desplegada.';
    try {
      const cuerpo = await (error as { context?: Response }).context?.json();
      if (cuerpo?.error) mensaje = cuerpo.error;
    } catch {
      /* se mantiene el mensaje genérico */
    }
    throw new ErrorPanel(mensaje);
  }
  return data as { id_usuario: string; correo: string; contrasena_temporal: string };
}

export interface FiltrosAuditoria {
  idUsuario?: string;
  accion?: string;
  desde?: string;
  hasta?: string;
}

export async function listarAuditoria(f: FiltrosAuditoria): Promise<RegistroAuditoria[]> {
  let q = getSupabase()
    .from('auditoria')
    .select('id_auditoria, id_usuario, id_comunicado, accion, detalles, fecha, actor:usuarios(nombre)')
    .order('fecha', { ascending: false })
    .limit(200);
  if (f.idUsuario) q = q.eq('id_usuario', f.idUsuario);
  if (f.accion) q = q.eq('accion', f.accion);
  if (f.desde) q = q.gte('fecha', `${f.desde}T00:00:00-05:00`);
  if (f.hasta) q = q.lte('fecha', `${f.hasta}T23:59:59-05:00`);
  const { data, error } = await q;
  traducir(error);
  return (data ?? []) as unknown as RegistroAuditoria[];
}
