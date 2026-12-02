import type { PostgrestError } from '@supabase/supabase-js';
import { condicionTexto, condicionVigencia, unirCondiciones } from '@/lib/filtros';
import { getSupabase } from '@/lib/supabase';
import type { Vigencia } from '@/types/comunicado';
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

export const TAMANO_PAGINA_PANEL = 25;

export interface FiltrosPanel {
  vigencia?: Vigencia | '';
  texto?: string;
  /** Si se indica, solo los comunicados de este autor. */
  idAutor?: string;
}

export interface Pagina<T> {
  datos: T[];
  total: number;
  hayMas: boolean;
}

export async function listarComunicadosPanel(
  idMunicipalidad: string,
  filtros: FiltrosPanel = {},
  pagina = 0,
): Promise<Pagina<ComunicadoPanel>> {
  const desde = pagina * TAMANO_PAGINA_PANEL;
  let q = getSupabase()
    .from('comunicados')
    .select('*', { count: 'exact' })
    .eq('id_municipalidad', idMunicipalidad)
    .order('updated_at', { ascending: false })
    .range(desde, desde + TAMANO_PAGINA_PANEL - 1);
  if (filtros.idAutor) q = q.eq('id_usuario', filtros.idAutor);
  const logico = unirCondiciones([
    filtros.vigencia ? condicionVigencia(filtros.vigencia) : null,
    condicionTexto(filtros.texto ?? '', ['titulo', 'codigo_verificacion']),
  ]);
  if (logico) q = q.or(logico);
  const { data, error, count } = await q;
  traducir(error);
  const total = count ?? 0;
  return { datos: (data ?? []) as ComunicadoPanel[], total, hayMas: desde + (data?.length ?? 0) < total };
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

// ------------------------- Mi cuenta -------------------------

/**
 * Cambia la contraseña del usuario autenticado. Primero vuelve a autenticarlo
 * con la contraseña actual, para que una sesión abierta y desatendida no
 * permita cambiarla.
 */
export async function cambiarContrasena(correo: string, actual: string, nueva: string): Promise<void> {
  const sb = getSupabase();
  const { error: errorAuth } = await sb.auth.signInWithPassword({ email: correo, password: actual });
  if (errorAuth) {
    if (errorAuth.status === 429) throw new ErrorPanel('Demasiados intentos. Espera unos minutos.');
    throw new ErrorPanel('La contraseña actual no es correcta.');
  }
  const { error } = await sb.auth.updateUser({ password: nueva });
  if (!error) return;
  const codigo = (error as { code?: string }).code;
  if (codigo === 'same_password') throw new ErrorPanel('La nueva contraseña debe ser distinta de la actual.');
  if (codigo === 'weak_password') {
    throw new ErrorPanel('El servidor rechazó la contraseña por ser débil. Usa una más larga y variada.');
  }
  throw new ErrorPanel('No fue posible cambiar la contraseña. Inténtalo nuevamente.');
}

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

export const TAMANO_PAGINA_AUDITORIA = 50;

export async function listarAuditoria(f: FiltrosAuditoria, pagina = 0): Promise<Pagina<RegistroAuditoria>> {
  const desde = pagina * TAMANO_PAGINA_AUDITORIA;
  let q = getSupabase()
    .from('auditoria')
    .select('id_auditoria, id_usuario, id_comunicado, accion, detalles, fecha, actor:usuarios(nombre)', {
      count: 'exact',
    })
    .order('fecha', { ascending: false })
    .range(desde, desde + TAMANO_PAGINA_AUDITORIA - 1);
  if (f.idUsuario) q = q.eq('id_usuario', f.idUsuario);
  if (f.accion) q = q.eq('accion', f.accion);
  if (f.desde) q = q.gte('fecha', `${f.desde}T00:00:00-05:00`);
  if (f.hasta) q = q.lte('fecha', `${f.hasta}T23:59:59-05:00`);
  const { data, error, count } = await q;
  traducir(error);
  const total = count ?? 0;
  return {
    datos: (data ?? []) as unknown as RegistroAuditoria[],
    total,
    hayMas: desde + (data?.length ?? 0) < total,
  };
}
