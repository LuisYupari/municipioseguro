import { useEffect, useState, type DependencyList } from 'react';

interface Estado<T> {
  datos: T | null;
  cargando: boolean;
  error: string | null;
}

/** Ejecuta una función asíncrona y expone datos, estado de carga y error. */
export function useAsync<T>(fn: () => Promise<T>, deps: DependencyList): Estado<T> {
  const [estado, setEstado] = useState<Estado<T>>({ datos: null, cargando: true, error: null });

  useEffect(() => {
    let activo = true;
    setEstado((e) => ({ ...e, cargando: true, error: null }));
    fn()
      .then((datos) => activo && setEstado({ datos, cargando: false, error: null }))
      .catch((e: unknown) =>
        activo &&
        setEstado({
          datos: null,
          cargando: false,
          error: e instanceof Error ? e.message : 'Ocurrió un error inesperado.',
        }),
      );
    return () => {
      activo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return estado;
}
