import { Link } from 'react-router';
import { CircleHelp, FileSearch, WifiOff } from 'lucide-react';
import { InsigniaVigencia } from '@/components/ui/Estado';
import { formatearFecha } from '@/lib/formato';
import type { RespuestaBusquedaContenido } from '@/types/comunicado';

export function ResultadoBusqueda({ respuesta }: { respuesta: RespuestaBusquedaContenido }) {
  const { resultado } = respuesta;

  if (resultado === 'COINCIDENCIA_ENCONTRADA' && respuesta.coincidencias?.length) {
    return (
      <section aria-live="polite" className="rounded-xl border-2 border-ok/40 bg-ok-bg p-4 sm:p-5" data-resultado={resultado}>
        <h2 className="flex items-center gap-2 text-lg font-bold uppercase tracking-wide text-ok">
          <FileSearch className="h-6 w-6" aria-hidden="true" /> Coincidencia en el registro oficial
        </h2>
        <p className="mt-2 text-sm text-tinta">
          El texto coincide exactamente con este comunicado. Revisa que siga vigente:
        </p>
        <ul className="mt-3 space-y-2">
          {respuesta.coincidencias.map((c) => (
            <li key={c.id_comunicado} className="rounded-lg border border-niebla bg-white p-3">
              <div className="flex flex-wrap items-center gap-2">
                <InsigniaVigencia vigencia={c.vigencia ?? 'vigente'} />
                <Link to={`/c/${c.codigo_verificacion}`} className="font-semibold text-marino underline">
                  {c.titulo}
                </Link>
              </div>
              <p className="mt-1 text-xs text-pizarra">
                {c.municipalidad.nombre} · {formatearFecha(c.fecha_publicacion)} ·{' '}
                <span className="font-mono">{c.codigo_verificacion}</span>
              </p>
            </li>
          ))}
        </ul>
      </section>
    );
  }

  if (resultado === 'SIN_COINCIDENCIAS') {
    return (
      <section aria-live="polite" className="rounded-xl border-2 border-aviso/40 bg-aviso-bg p-4 sm:p-5" data-resultado={resultado}>
        <h2 className="flex items-center gap-2 text-lg font-bold uppercase tracking-wide text-aviso">
          <CircleHelp className="h-6 w-6" aria-hidden="true" /> Sin coincidencias exactas
        </h2>
        <p className="mt-2 text-sm text-tinta">
          No encontramos un comunicado oficial con exactamente ese texto. Esto <strong>no demuestra</strong> que sea
          fraudulento: pudo cambiar una letra al copiarlo. Busca por palabras clave en el{' '}
          <Link to="/registro" className="font-semibold underline">
            registro oficial
          </Link>{' '}
          o confirma por los canales oficiales de tu municipalidad. No realices pagos ni entregues datos mientras tanto.
        </p>
      </section>
    );
  }

  const mensajes: Record<string, string> = {
    LIMITE_EXCEDIDO: 'Has realizado muchas consultas en poco tiempo. Espera un minuto e inténtalo nuevamente.',
    CONTENIDO_DEMASIADO_LARGO: 'El texto supera los 10 000 caracteres permitidos.',
    CONTENIDO_VACIO: 'Pega el texto del mensaje que recibiste.',
  };
  return (
    <section aria-live="polite" className="rounded-xl border-2 border-pizarra/40 bg-niebla-50 p-4 sm:p-5" data-resultado={resultado}>
      <h2 className="flex items-center gap-2 text-lg font-bold uppercase tracking-wide text-tinta">
        <WifiOff className="h-6 w-6" aria-hidden="true" /> No fue posible completar la búsqueda
      </h2>
      <p className="mt-2 text-sm text-tinta">
        {mensajes[resultado] ??
          'Ocurrió un problema de conexión o disponibilidad. Esto NO indica si el comunicado existe o no. Inténtalo nuevamente.'}
      </p>
    </section>
  );
}
