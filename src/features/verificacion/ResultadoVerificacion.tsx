import { Link } from 'react-router';
import {
  CircleCheck,
  CircleHelp,
  FileSearch,
  OctagonAlert,
  ShieldX,
  TriangleAlert,
  WifiOff,
  type LucideIcon,
} from 'lucide-react';
import { CATEGORIAS, formatearFecha } from '@/lib/formato';
import type { ComunicadoPublico, RespuestaVerificacion } from '@/types/comunicado';

interface Presentacion {
  titulo: string;
  icono: LucideIcon;
  clase: string;
  mensaje: string;
}

const PRESENTACION: Record<RespuestaVerificacion['resultado'], Presentacion> = {
  REGISTRO_OFICIAL_ENCONTRADO: {
    titulo: 'Registro oficial encontrado',
    icono: FileSearch,
    clase: 'border-acero/40 bg-niebla-50 text-marino',
    mensaje:
      'El código existe y corresponde a un comunicado vigente. Esto NO confirma que el mensaje que recibiste sea idéntico: pega su texto para compararlo con el original.',
  },
  COMUNICADO_VERIFICADO: {
    titulo: 'Comunicado verificado',
    icono: CircleCheck,
    clase: 'border-ok/40 bg-ok-bg text-ok',
    mensaje:
      'El código es válido, el comunicado está vigente y el texto que pegaste coincide exactamente con el registro oficial.',
  },
  COMUNICADO_NO_REGISTRADO: {
    titulo: 'Comunicado no registrado',
    icono: CircleHelp,
    clase: 'border-aviso/40 bg-aviso-bg text-aviso',
    mensaje:
      'No existe un comunicado público con ese código. Esto no significa necesariamente que sea fraudulento, pero confirma la información por los canales oficiales de tu municipalidad antes de actuar.',
  },
  DISCREPANCIA_DETECTADA: {
    titulo: 'Discrepancia detectada',
    icono: OctagonAlert,
    clase: 'border-peligro/40 bg-peligro-bg text-peligro',
    mensaje:
      'El código existe, pero el texto que recibiste es DIFERENTE al comunicado oficial. No realices pagos ni compartas datos personales hasta confirmar su procedencia. Compara con el original que aparece abajo.',
  },
  COMUNICADO_NO_VIGENTE: {
    titulo: 'Comunicado no vigente',
    icono: TriangleAlert,
    clase: 'border-inactivo/40 bg-inactivo-bg text-inactivo',
    mensaje: 'Este comunicado existió, pero ya no está vigente. No actúes en base a él.',
  },
  CODIGO_INVALIDO: {
    titulo: 'Código con formato incorrecto',
    icono: ShieldX,
    clase: 'border-aviso/40 bg-aviso-bg text-aviso',
    mensaje: 'Los códigos de MunicipioSeguro tienen la forma MS-XXXX-XXXX-XXXX. Revisa que lo hayas copiado completo.',
  },
  CONTENIDO_DEMASIADO_LARGO: {
    titulo: 'Texto demasiado largo',
    icono: ShieldX,
    clase: 'border-aviso/40 bg-aviso-bg text-aviso',
    mensaje: 'El texto pegado supera los 10 000 caracteres permitidos.',
  },
  LIMITE_EXCEDIDO: {
    titulo: 'Demasiadas consultas',
    icono: TriangleAlert,
    clase: 'border-aviso/40 bg-aviso-bg text-aviso',
    mensaje: 'Has realizado muchas verificaciones en poco tiempo. Espera un minuto e inténtalo nuevamente.',
  },
  ERROR_VERIFICACION: {
    titulo: 'Error de verificación',
    icono: WifiOff,
    clase: 'border-pizarra/40 bg-niebla-50 text-tinta',
    mensaje:
      'No fue posible completar la verificación por un problema de conexión o disponibilidad. Esto NO indica si el comunicado existe o no. Inténtalo nuevamente en unos minutos.',
  },
};

const MOTIVO_NO_VIGENTE: Record<string, string> = {
  vencido: 'Su periodo de vigencia terminó.',
  retirado: 'Fue retirado por la municipalidad.',
  reemplazado: 'Fue reemplazado por una versión más reciente.',
};

export function ResultadoVerificacion({ respuesta }: { respuesta: RespuestaVerificacion }) {
  const p = PRESENTACION[respuesta.resultado];
  const Icono = p.icono;
  const c = respuesta.comunicado;

  return (
    <section aria-live="polite" className={`rounded-xl border-2 p-4 sm:p-5 ${p.clase}`} data-resultado={respuesta.resultado}>
      <h2 className="flex items-center gap-2 text-lg font-bold uppercase tracking-wide">
        <Icono className="h-6 w-6 shrink-0" aria-hidden="true" /> {p.titulo}
      </h2>
      <p className="mt-2 text-sm text-tinta">{p.mensaje}</p>

      {respuesta.resultado === 'COMUNICADO_NO_VIGENTE' && c && (
        <div className="mt-3 space-y-1 text-sm text-tinta">
          <p className="font-semibold">{MOTIVO_NO_VIGENTE[c.vigencia ?? ''] ?? ''}</p>
          {c.motivo_estado && <p>Motivo indicado: {c.motivo_estado}</p>}
          {c.vigencia === 'vencido' && <p>Venció el {formatearFecha(c.fecha_vencimiento)}.</p>}
          {c.codigo_version_vigente && (
            <p>
              Versión vigente:{' '}
              <Link className="font-mono font-semibold underline" to={`/c/${c.codigo_version_vigente}`}>
                {c.codigo_version_vigente}
              </Link>
            </p>
          )}
          {respuesta.contenido_comparado && (
            <p>
              Además, el texto que pegaste {respuesta.contenido_coincide ? 'coincide' : 'NO coincide'} con esa versión.
            </p>
          )}
        </div>
      )}

      {respuesta.pie_oficial_detectado && (
        <p className="mt-2 text-xs text-tinta">
          El mensaje incluía el pie oficial de MunicipioSeguro (código y enlace); se comparó el texto sin ese pie.
        </p>
      )}

      {c && <ResumenOficial c={c} destacar={respuesta.resultado === 'DISCREPANCIA_DETECTADA'} />}

      {respuesta.hash_contenido_recibido && c && (
        <details className="mt-3 text-xs text-pizarra">
          <summary className="cursor-pointer">Detalle técnico (SHA-256)</summary>
          <p className="mt-1 break-all font-mono">Oficial: {c.hash_sha256}</p>
          <p className="break-all font-mono">Recibido: {respuesta.hash_contenido_recibido}</p>
        </details>
      )}
    </section>
  );
}

function ResumenOficial({ c, destacar }: { c: ComunicadoPublico; destacar: boolean }) {
  return (
    <div className="mt-4 rounded-lg border border-niebla bg-white p-4 text-tinta">
      <p className="text-xs font-semibold uppercase tracking-wide text-pizarra">
        {destacar ? 'Texto oficial registrado' : 'Comunicado oficial'}
      </p>
      <h3 className="mt-1 font-semibold text-marino">{c.titulo}</h3>
      <p className="mt-1 text-xs text-pizarra">
        {c.municipalidad.nombre} · {CATEGORIAS[c.categoria]} · Publicado el {formatearFecha(c.fecha_publicacion)}
      </p>
      <p className="mt-3 whitespace-pre-line text-sm">{c.contenido}</p>
      <Link to={`/c/${c.codigo_verificacion}`} className="mt-3 inline-block text-sm font-semibold text-acero underline">
        Ver página oficial del comunicado
      </Link>
    </div>
  );
}
