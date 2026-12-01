import { useState } from 'react';
import { Link } from 'react-router';
import { Search } from 'lucide-react';
import { Cargando, InsigniaVigencia, MensajeError } from '@/components/ui/Estado';
import { useAuth } from '@/features/auth/AuthContext';
import { useAsync } from '@/hooks/useAsync';
import { CATEGORIAS, calcularVigencia, formatearFecha } from '@/lib/formato';
import { listarComunicadosPanel } from '@/services/panel';
import type { Vigencia } from '@/types/comunicado';

const PESTANAS: { valor: Vigencia | ''; texto: string }[] = [
  { valor: '', texto: 'Todos' },
  { valor: 'vigente', texto: 'Publicados vigentes' },
  { valor: 'borrador', texto: 'Borradores' },
  { valor: 'vencido', texto: 'Vencidos' },
  { valor: 'retirado', texto: 'Retirados' },
  { valor: 'reemplazado', texto: 'Reemplazados' },
];

export function ComunicadosPanelPage() {
  const { perfil } = useAuth();
  const idMuni = perfil!.municipalidad.id_municipalidad;
  const { datos, cargando, error } = useAsync(() => listarComunicadosPanel(idMuni), [idMuni]);
  const [pestana, setPestana] = useState<Vigencia | ''>('');
  const [texto, setTexto] = useState('');
  const [soloMios, setSoloMios] = useState(false);

  const t = texto.trim().toLowerCase();
  const filas = (datos ?? [])
    .map((c) => ({ ...c, vigencia: calcularVigencia(c.estado, c.fecha_vencimiento) }))
    .filter((c) => !pestana || c.vigencia === pestana)
    .filter((c) => !soloMios || c.id_usuario === perfil!.id_usuario)
    .filter((c) => !t || c.titulo.toLowerCase().includes(t) || (c.codigo_verificacion ?? '').toLowerCase().includes(t));

  const conteo = (v: Vigencia | '') =>
    (datos ?? []).filter((c) => !v || calcularVigencia(c.estado, c.fecha_vencimiento) === v).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-bold text-marino">Comunicados de mi municipalidad</h1>
        <Link to="/panel/comunicados/nuevo" className="rounded-lg bg-turquesa px-4 py-2 text-sm font-semibold text-white hover:bg-turquesa-700">
          Nuevo comunicado
        </Link>
      </div>

      <div className="flex gap-1 overflow-x-auto [scrollbar-width:none]" role="tablist">
        {PESTANAS.map((p) => (
          <button key={p.texto} role="tab" aria-selected={pestana === p.valor} onClick={() => setPestana(p.valor)}
            className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold ${pestana === p.valor ? 'bg-marino text-white' : 'bg-white text-pizarra ring-1 ring-niebla'}`}>
            {p.texto} ({conteo(p.valor)})
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label className="relative flex-1">
          <span className="sr-only">Buscar por título o código</span>
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-pizarra" aria-hidden="true" />
          <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Buscar por título o código"
            className="w-full rounded-lg border border-pizarra/30 bg-white py-2 pl-9 pr-3 text-sm" />
        </label>
        <label className="flex items-center gap-2 text-sm text-pizarra">
          <input type="checkbox" checked={soloMios} onChange={(e) => setSoloMios(e.target.checked)} /> Solo los míos
        </label>
      </div>

      {cargando && <Cargando />}
      {error && <MensajeError>{error}</MensajeError>}
      {datos && filas.length === 0 && <p className="py-6 text-center text-sm text-pizarra">No hay comunicados en esta vista.</p>}

      <ul className="divide-y divide-niebla overflow-hidden rounded-xl border border-niebla bg-white">
        {filas.map((c) => (
          <li key={c.id_comunicado}>
            <Link to={`/panel/comunicados/${c.id_comunicado}`} className="flex flex-col gap-1 p-4 hover:bg-niebla-50 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-semibold text-marino">{c.titulo}</p>
                <p className="text-xs text-pizarra">
                  {CATEGORIAS[c.categoria]} · {c.fecha_publicacion ? `Publicado ${formatearFecha(c.fecha_publicacion)}` : `Editado ${formatearFecha(c.updated_at)}`}
                  {c.codigo_verificacion && <span className="ml-1 font-mono">· {c.codigo_verificacion}</span>}
                </p>
              </div>
              <InsigniaVigencia vigencia={c.vigencia} />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
