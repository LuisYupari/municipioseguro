import { useState } from 'react';
import { Link } from 'react-router';
import { Search } from 'lucide-react';
import { Cargando, InsigniaVigencia, MensajeError } from '@/components/ui/Estado';
import { useAuth } from '@/features/auth/AuthContext';
import { useAsync } from '@/hooks/useAsync';
import { useDebounce, usePaginado } from '@/hooks/usePaginado';
import { CATEGORIAS, calcularVigencia, formatearFecha } from '@/lib/formato';
import { listarComunicadosPanel, obtenerEstadisticas } from '@/services/panel';
import type { Vigencia } from '@/types/comunicado';
import type { Estadisticas } from '@/types/panel';

const PESTANAS: { valor: Vigencia | ''; texto: string; conteo: keyof Estadisticas }[] = [
  { valor: '', texto: 'Todos', conteo: 'total' },
  { valor: 'vigente', texto: 'Publicados vigentes', conteo: 'vigentes' },
  { valor: 'borrador', texto: 'Borradores', conteo: 'borradores' },
  { valor: 'vencido', texto: 'Vencidos', conteo: 'vencidos' },
  { valor: 'retirado', texto: 'Retirados', conteo: 'retirados' },
  { valor: 'reemplazado', texto: 'Reemplazados', conteo: 'reemplazados' },
];

export function ComunicadosPanelPage() {
  const { perfil } = useAuth();
  const idMuni = perfil!.municipalidad.id_municipalidad;
  const [pestana, setPestana] = useState<Vigencia | ''>('');
  const [texto, setTexto] = useState('');
  const [soloMios, setSoloMios] = useState(false);
  const textoBuscado = useDebounce(texto.trim());

  const filtros = { vigencia: pestana, texto: textoBuscado, idAutor: soloMios ? perfil!.id_usuario : undefined };
  const lista = usePaginado((p) => listarComunicadosPanel(idMuni, filtros, p), JSON.stringify(filtros));
  const stats = useAsync(obtenerEstadisticas, [idMuni]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-bold text-marino">Comunicados de mi municipalidad</h1>
        <Link to="/panel/comunicados/nuevo" className="rounded-lg bg-turquesa px-4 py-2 text-sm font-semibold text-white hover:bg-turquesa-700">
          Nuevo comunicado
        </Link>
      </div>

      <div className="flex flex-wrap gap-1" role="tablist" aria-label="Filtrar por estado">
        {PESTANAS.map((p) => (
          <button key={p.texto} role="tab" aria-selected={pestana === p.valor} onClick={() => setPestana(p.valor)}
            className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold ${pestana === p.valor ? 'bg-marino text-white' : 'bg-white text-pizarra ring-1 ring-niebla'}`}>
            {p.texto}
            {stats.datos && ` (${stats.datos[p.conteo] ?? 0})`}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label className="relative flex-1">
          <span className="sr-only">Buscar por título o código</span>
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-pizarra" aria-hidden="true" />
          <input value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={80} placeholder="Buscar por título o código"
            className="w-full rounded-lg border border-pizarra/30 bg-white py-2 pl-9 pr-3 text-sm" />
        </label>
        <label className="flex items-center gap-2 text-sm text-pizarra">
          <input type="checkbox" checked={soloMios} onChange={(e) => setSoloMios(e.target.checked)} /> Solo los míos
        </label>
      </div>

      {lista.error && <MensajeError>{lista.error}</MensajeError>}
      {!lista.cargando && !lista.error && (
        <p className="text-xs text-pizarra" aria-live="polite">
          {lista.total === 0 ? 'No hay comunicados en esta vista.' : `Mostrando ${lista.items.length} de ${lista.total}.`}
        </p>
      )}

      {lista.items.length > 0 && (
        <ul className="divide-y divide-niebla overflow-hidden rounded-xl border border-niebla bg-white">
          {lista.items.map((c) => (
            <li key={c.id_comunicado}>
              <Link to={`/panel/comunicados/${c.id_comunicado}`} className="flex flex-col gap-1 p-4 hover:bg-niebla-50 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-semibold text-marino">{c.titulo}</p>
                  <p className="text-xs text-pizarra">
                    {CATEGORIAS[c.categoria]} · {c.fecha_publicacion ? `Publicado ${formatearFecha(c.fecha_publicacion)}` : `Editado ${formatearFecha(c.updated_at)}`}
                    {/* El código nunca se parte en dos líneas: así se lee y se copia completo. */}
                    {c.codigo_verificacion && <span className="ml-1 whitespace-nowrap font-mono">· {c.codigo_verificacion}</span>}
                  </p>
                </div>
                <span className="self-start sm:self-auto sm:shrink-0">
                  <InsigniaVigencia vigencia={calcularVigencia(c.estado, c.fecha_vencimiento)} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {lista.cargando && <Cargando />}
      {!lista.cargando && lista.hayMas && (
        <button onClick={lista.cargarMas} className="mx-auto block rounded-lg border border-marino bg-white px-4 py-2 text-sm font-semibold text-marino hover:bg-niebla">
          Cargar más
        </button>
      )}
    </div>
  );
}
