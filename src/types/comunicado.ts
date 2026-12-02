export type EstadoComunicado = 'borrador' | 'publicado' | 'retirado' | 'reemplazado';
export type Vigencia = 'vigente' | 'vencido' | 'retirado' | 'reemplazado' | 'borrador';
export type Categoria =
  | 'salud'
  | 'residuos'
  | 'actividades'
  | 'vias'
  | 'tramites'
  | 'tributos'
  | 'alertas'
  | 'cultura'
  | 'otros';

export interface MunicipalidadPublica {
  id_municipalidad?: string;
  nombre: string;
  distrito: string;
  es_demostracion: boolean;
  sitio_web_oficial: string | null;
  telefono_oficial: string | null;
}

export interface ComunicadoPublico {
  id_comunicado: string;
  codigo_verificacion: string;
  titulo: string;
  contenido: string;
  categoria: Categoria;
  hash_sha256: string;
  fecha_publicacion: string;
  fecha_vencimiento: string | null;
  estado: EstadoComunicado;
  motivo_estado: string | null;
  id_comunicado_anterior: string | null;
  municipalidad: MunicipalidadPublica;
  /** Solo en respuestas del motor de verificación. */
  vigencia?: Vigencia;
  codigo_version_vigente?: string | null;
}

export type ResultadoVerificacionCodigo =
  | 'REGISTRO_OFICIAL_ENCONTRADO'
  | 'COMUNICADO_VERIFICADO'
  | 'COMUNICADO_NO_REGISTRADO'
  | 'DISCREPANCIA_DETECTADA'
  | 'COMUNICADO_NO_VIGENTE'
  | 'CODIGO_INVALIDO'
  | 'CONTENIDO_DEMASIADO_LARGO'
  | 'LIMITE_EXCEDIDO'
  | 'ERROR_VERIFICACION';

export interface RespuestaVerificacion {
  resultado: ResultadoVerificacionCodigo;
  codigo_consultado?: string;
  vigencia?: Vigencia;
  contenido_comparado?: boolean;
  contenido_coincide?: boolean | null;
  /** El mensaje incluía el pie oficial (código + enlace) y se excluyó de la comparación. */
  pie_oficial_detectado?: boolean;
  hash_contenido_recibido?: string | null;
  comunicado?: ComunicadoPublico;
}

export interface RespuestaBusquedaContenido {
  resultado:
    | 'COINCIDENCIA_ENCONTRADA'
    | 'SIN_COINCIDENCIAS'
    | 'CONTENIDO_VACIO'
    | 'CONTENIDO_DEMASIADO_LARGO'
    | 'LIMITE_EXCEDIDO'
    | 'ERROR_VERIFICACION';
  hash_contenido_recibido?: string;
  coincidencias?: ComunicadoPublico[];
}
