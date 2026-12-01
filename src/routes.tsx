import { lazy, Suspense, type ComponentType } from 'react';
import type { RouteObject } from 'react-router';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { Cargando, Contenedor } from '@/components/ui/Estado';
import { HomePage } from '@/pages/HomePage';
import { NotFoundPage } from '@/pages/NotFoundPage';

/** Carga diferida: cada página se descarga solo cuando se visita (menos datos móviles). */
function diferida(cargar: () => Promise<{ default: ComponentType }>) {
  const Pagina = lazy(cargar);
  return (
    <Suspense fallback={<Contenedor><Cargando /></Contenedor>}>
      <Pagina />
    </Suspense>
  );
}

export const routes: RouteObject[] = [
  {
    path: '/',
    element: <PublicLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'verificar', element: diferida(() => import('@/pages/VerificarPage').then((m) => ({ default: m.VerificarPage }))) },
      { path: 'registro', element: diferida(() => import('@/pages/RegistroPage').then((m) => ({ default: m.RegistroPage }))) },
      { path: 'c/:codigo', element: diferida(() => import('@/pages/ComunicadoPage').then((m) => ({ default: m.ComunicadoPage }))) },
      { path: 'prevencion', element: diferida(() => import('@/pages/PrevencionPage').then((m) => ({ default: m.PrevencionPage }))) },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
