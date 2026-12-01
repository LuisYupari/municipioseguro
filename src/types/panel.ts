import type { Categoria, EstadoComunicado } from './comunicado';

export type Rol = 'administrador' | 'funcionario';

export interface Perfil {
  id_usuario: string;
  nombre: string;
  correo: string;
  estado: 'activo' | 'inactivo';
  rol: Rol;
  municipalidad: {
    id_municipalidad: string;
    nombre: string;
    distrito: string;
    estado: 'activa' | 'inactiva';
    es_demostracion: boolean;
  };
}

export interface ComunicadoPanel {
  id_comunicado: string;
  id_municipalidad: string;
  id_usuario: string;
  codigo_verificacion: string | null;
  titulo: string;
  contenido: string;
  categoria: Categoria;
  hash_sha256: string | null;
  fecha_publicacion: string | null;
  fecha_vencimiento: string | null;
  estado: EstadoComunicado;
  motivo_estado: string | null;
  id_comunicado_anterior: string | null;
  created_at: string;
  updated_at: string;
}

export interface UsuarioPanel {
  id_usuario: string;
  nombre: string;
  correo: string;
  estado: 'activo' | 'inactivo';
  created_at: string;
  rol: { nombre_rol: Rol } | null;
}

export interface RegistroAuditoria {
  id_auditoria: string;
  id_usuario: string | null;
  id_comunicado: string | null;
  accion: string;
  detalles: Record<string, unknown>;
  fecha: string;
  actor: { nombre: string } | null;
}

export interface Estadisticas {
  total: number;
  borradores: number;
  vigentes: number;
  vencidos: number;
  retirados: number;
  reemplazados: number;
  usuarios_activos?: number;
  usuarios_inactivos?: number;
}

export interface DatosComunicado {
  titulo: string;
  contenido: string;
  categoria: Categoria;
  /** yyyy-mm-dd o vacío */
  vence: string;
}
