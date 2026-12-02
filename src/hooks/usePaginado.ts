import { useCallback, useEffect, useState } from 'react';

export interface PaginaResultado<T> {
  datos: T[];
  total: number;
  hayMas: boolean;
}

interface EstadoPaginado<T> {
  items: T[];
  total: number;
  hayMas: boolean;
  cargando: boolean;
  error: string | null;
  cargarMas: () => void;
  recargar: () => void;
}

/**
 * Lista paginada en el servidor. `clave` identifica la combinación de filtros:
 * al cambiar, la lista se reinicia en la página 0 con una sola consulta.
 * Las respuestas obsoletas (de filtros anteriores) se descartan.
 */
export function usePaginado<T>(
  obtener: (pagina: number) => Promise<PaginaResultado<T>>,
  clave: string,
): EstadoPaginado<T> {
  const [paginaDe, setPaginaDe] = useState({ clave, n: 0, version: 0 });
  const vigente = paginaDe.clave === clave;
  const pagina = vigente ? paginaDe.n : 0;
  const version = vigente ? paginaDe.version : 0;

  const [items, setItems] = useState<T[]>([]);
  const [total, setTotal] = useState(0);
  const [hayMas, setHayMas] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let activo = true;
    setCargando(true);
    setError(null);
    obtener(pagina)
      .then((r) => {
        if (!activo) return;
        setItems((prev) => (pagina === 0 ? r.datos : [...prev, ...r.datos]));
        setTotal(r.total);
        setHayMas(r.hayMas);
      })
      .catch((e: unknown) => activo && setError(e instanceof Error ? e.message : 'Ocurrió un error inesperado.'))
      .finally(() => activo && setCargando(false));
    return () => {
      activo = false;
    };
    // `obtener` cambia en cada render; la clave y la página definen la consulta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave, pagina, version]);

  const cargarMas = useCallback(
    () => setPaginaDe({ clave, n: pagina + 1, version }),
    [clave, pagina, version],
  );
  const recargar = useCallback(() => setPaginaDe({ clave, n: 0, version: version + 1 }), [clave, version]);

  return { items, total, hayMas, cargando, error, cargarMas, recargar };
}

/** Valor que se actualiza solo tras `ms` milisegundos sin cambios (búsquedas al escribir). */
export function useDebounce<T>(valor: T, ms = 350): T {
  const [v, setV] = useState(valor);
  useEffect(() => {
    const t = setTimeout(() => setV(valor), ms);
    return () => clearTimeout(t);
  }, [valor, ms]);
  return v;
}
