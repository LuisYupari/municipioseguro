import { Link } from 'react-router';
import { FilePlus2 } from 'lucide-react';
import { Cargando, MensajeError } from '@/components/ui/Estado';
import { useAuth } from '@/features/auth/AuthContext';
import { useAsync } from '@/hooks/useAsync';
import { obtenerEstadisticas } from '@/services/panel';

export function ResumenPage() {
  const { perfil } = useAuth();
  const { datos, cargando, error } = useAsync(obtenerEstadisticas, []);

  const tarjetas = datos
    ? [
        { t: 'Vigentes', v: datos.vigentes, c: 'text-ok' },
        { t: 'Borradores', v: datos.borradores, c: 'text-pizarra' },
        { t: 'Vencidos', v: datos.vencidos, c: 'text-inactivo' },
        { t: 'Retirados', v: datos.retirados, c: 'text-peligro' },
        { t: 'Reemplazados', v: datos.reemplazados, c: 'text-aviso' },
        { t: 'Total', v: datos.total, c: 'text-marino' },
        ...(datos.usuarios_activos !== undefined
          ? [
              { t: 'Usuarios activos', v: datos.usuarios_activos, c: 'text-turquesa' },
              { t: 'Usuarios inactivos', v: datos.usuarios_inactivos ?? 0, c: 'text-pizarra' },
            ]
          : []),
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-marino">Hola, {perfil?.nombre.split(' ')[0]}</h1>
          <p className="text-sm text-pizarra">
            {perfil?.municipalidad.nombre} · Distrito: {perfil?.municipalidad.distrito}
          </p>
        </div>
        <Link to="/panel/comunicados/nuevo" className="flex items-center gap-2 rounded-lg bg-turquesa px-4 py-2.5 text-sm font-semibold text-white hover:bg-turquesa-700">
          <FilePlus2 className="h-4 w-4" aria-hidden="true" /> Nuevo comunicado
        </Link>
      </div>
      {cargando && <Cargando />}
      {error && <MensajeError>{error}</MensajeError>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {tarjetas.map(({ t, v, c }) => (
          <div key={t} className="rounded-xl border border-niebla bg-white p-4">
            <p className="text-xs font-medium text-pizarra">{t}</p>
            <p className={`mt-1 text-3xl font-bold ${c}`}>{v}</p>
          </div>
        ))}
      </div>
      <p className="text-xs text-pizarra">Datos reales de tu municipalidad, calculados en la base de datos.</p>
    </div>
  );
}
