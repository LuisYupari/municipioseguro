import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { Search, SlidersHorizontal } from 'lucide-react';
import { TarjetaComunicado } from '@/components/comunicados/TarjetaComunicado';
import { Cargando, Contenedor, MensajeError } from '@/components/ui/Estado';
import { useAsync } from '@/hooks/useAsync';
import { CATEGORIAS, calcularVigencia } from '@/lib/formato';
import { listarComunicados, listarMunicipalidades } from '@/services/comunicados';
import type { Categoria, ComunicadoPublico } from '@/types/comunicado';

type FiltroVigencia = '' | 'vigentes' | 'no_vigentes';

export function RegistroPage() {
  const [params, setParams] = useSearchParams();
  const filtros = {
    texto: params.get('q') ?? '',
    idMunicipalidad: params.get('municipalidad') ?? '',
    categoria: (params.get('categoria') ?? '') as Categoria | '',
    desde: params.get('desde') ?? '',
    hasta: params.get('hasta') ?? '',
  };
  const vigencia = (params.get('vigencia') ?? '') as FiltroVigencia;
  const clave = params.toString();

  const [texto, setTexto] = useState(filtros.texto);
  const [pagina, setPagina] = useState(0);
  const [items, setItems] = useState<ComunicadoPublico[]>([]);
  const [hayMas, setHayMas] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const munis = useAsync(listarMunicipalidades, []);

  useEffect(() => {
    setPagina(0);
  }, [clave]);

  useEffect(() => {
    let activo = true;
    setCargando(true);
    setError(null);
    listarComunicados(filtros, pagina)
      .then((r) => {
        if (!activo) return;
        setItems((prev) => (pagina === 0 ? r.datos : [...prev, ...r.datos]));
        setHayMas(r.hayMas);
      })
      .catch((e: Error) => activo && setError(e.message))
      .finally(() => activo && setCargando(false));
    return () => {
      activo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave, pagina]);

  function actualizar(nombre: string, valor: string) {
    const p = new URLSearchParams(params);
    if (valor) p.set(nombre, valor);
    else p.delete(nombre);
    setParams(p, { replace: true });
  }

  function buscar(e: FormEvent) {
    e.preventDefault();
    actualizar('q', texto.trim());
  }

  const visibles = items.filter((c) => {
    if (!vigencia) return true;
    const v = calcularVigencia(c.estado, c.fecha_vencimiento);
    return vigencia === 'vigentes' ? v === 'vigente' : v !== 'vigente';
  });

  const campo = 'mt-1 w-full rounded-lg border border-pizarra/30 bg-white px-3 py-2 text-sm';

  return (
    <Contenedor className="py-8">
      <h1 className="text-2xl font-bold text-marino">Registro de comunicados oficiales</h1>
      <p className="mt-1 text-sm text-pizarra">
        Todos los comunicados publicados por funcionarios autorizados. Los borradores no se muestran.
      </p>

      <form onSubmit={buscar} role="search" className="mt-6 flex gap-2">
        <label htmlFor="q" className="sr-only">
          Buscar por título, código o palabras clave
        </label>
        <input
          id="q"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          maxLength={80}
          placeholder="Buscar por título, código o palabras clave"
          className="w-full rounded-lg border border-pizarra/30 px-3 py-2.5 text-base"
        />
        <button className="flex items-center gap-1.5 rounded-lg bg-marino px-4 text-sm font-semibold text-white hover:bg-marino-700">
          <Search className="h-4 w-4" aria-hidden="true" /> <span className="hidden sm:inline">Buscar</span>
        </button>
      </form>

      <details className="mt-3 rounded-xl border border-niebla bg-niebla-50 p-3" open={Boolean(filtros.idMunicipalidad || filtros.categoria || filtros.desde || filtros.hasta || vigencia)}>
        <summary className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-marino">
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" /> Filtros
        </summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <label className="text-xs font-medium text-pizarra">
            Municipalidad
            <select className={campo} value={filtros.idMunicipalidad} onChange={(e) => actualizar('municipalidad', e.target.value)}>
              <option value="">Todas</option>
              {munis.datos?.map((m) => (
                <option key={m.id_municipalidad} value={m.id_municipalidad}>
                  {m.nombre}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-medium text-pizarra">
            Categoría
            <select className={campo} value={filtros.categoria} onChange={(e) => actualizar('categoria', e.target.value)}>
              <option value="">Todas</option>
              {Object.entries(CATEGORIAS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs font-medium text-pizarra">
            Vigencia
            <select className={campo} value={vigencia} onChange={(e) => actualizar('vigencia', e.target.value)}>
              <option value="">Todas</option>
              <option value="vigentes">Solo vigentes</option>
              <option value="no_vigentes">No vigentes</option>
            </select>
          </label>
          <label className="text-xs font-medium text-pizarra">
            Publicado desde
            <input type="date" className={campo} value={filtros.desde} onChange={(e) => actualizar('desde', e.target.value)} />
          </label>
          <label className="text-xs font-medium text-pizarra">
            Publicado hasta
            <input type="date" className={campo} value={filtros.hasta} onChange={(e) => actualizar('hasta', e.target.value)} />
          </label>
        </div>
        {clave && (
          <button type="button" onClick={() => { setTexto(''); setParams({}, { replace: true }); }} className="mt-3 text-sm font-semibold text-acero underline">
            Limpiar filtros
          </button>
        )}
      </details>

      {error && (
        <div className="mt-6">
          <MensajeError>{error}</MensajeError>
        </div>
      )}

      {!error && !cargando && visibles.length === 0 && (
        <p className="mt-8 rounded-xl border border-dashed border-pizarra/30 p-6 text-center text-sm text-pizarra">
          No se encontraron comunicados con esos criterios. Que un mensaje no aparezca aquí no demuestra que sea falso:
          confirma por los canales oficiales.
        </p>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visibles.map((c) => (
          <TarjetaComunicado key={c.id_comunicado} c={c} />
        ))}
      </div>

      {cargando && <Cargando />}
      {!cargando && hayMas && (
        <button
          onClick={() => setPagina((p) => p + 1)}
          className="mx-auto mt-6 block rounded-lg border border-marino px-4 py-2 text-sm font-semibold text-marino hover:bg-niebla"
        >
          Cargar más comunicados
        </button>
      )}
    </Contenedor>
  );
}
