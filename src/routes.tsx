import { lazy, Suspense, type ComponentType, type ReactNode } from 'react';
import { Outlet, type RouteObject } from 'react-router';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { Cargando, Contenedor } from '@/components/ui/Estado';
import { AuthProvider } from '@/features/auth/AuthContext';
import { RutaProtegida } from '@/features/auth/RutaProtegida';
import { HomePage } from '@/pages/HomePage';
import { NotFoundPage } from '@/pages/NotFoundPage';

/** Carga diferida: cada página se descarga solo cuando se visita (menos datos móviles). */
function diferida<P extends object>(cargar: () => Promise<ComponentType<P>>, props?: P): ReactNode {
  const Pagina = lazy(() => cargar().then((c) => ({ default: c })));
  return (
    <Suspense fallback={<Contenedor><Cargando /></Contenedor>}>
      <Pagina {...(props as P)} />
    </Suspense>
  );
}

const panel = (cargar: () => Promise<ComponentType>) => diferida(cargar);

export const routes: RouteObject[] = [
  {
    element: (
      <AuthProvider>
        <Outlet />
      </AuthProvider>
    ),
    children: [
      {
        path: '/',
        element: <PublicLayout />,
        children: [
          { index: true, element: <HomePage /> },
          { path: 'verificar', element: diferida(() => import('@/pages/VerificarPage').then((m) => m.VerificarPage)) },
          { path: 'registro', element: diferida(() => import('@/pages/RegistroPage').then((m) => m.RegistroPage)) },
          { path: 'c/:codigo', element: diferida(() => import('@/pages/ComunicadoPage').then((m) => m.ComunicadoPage)) },
          { path: 'prevencion', element: diferida(() => import('@/pages/PrevencionPage').then((m) => m.PrevencionPage)) },
          { path: 'acceso', element: diferida(() => import('@/pages/LoginPage').then((m) => m.LoginPage)) },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
      {
        path: '/panel',
        element: (
          <RutaProtegida>
            {diferida(() => import('@/components/layout/PanelLayout').then((m) => m.PanelLayout))}
          </RutaProtegida>
        ),
        children: [
          { index: true, element: panel(() => import('@/pages/panel/ResumenPage').then((m) => m.ResumenPage)) },
          { path: 'comunicados', element: panel(() => import('@/pages/panel/ComunicadosPanelPage').then((m) => m.ComunicadosPanelPage)) },
          { path: 'comunicados/nuevo', element: diferida(() => import('@/pages/panel/ComunicadoFormPage').then((m) => m.ComunicadoFormPage), { modo: 'nuevo' as const }) },
          { path: 'comunicados/:id', element: panel(() => import('@/pages/panel/ComunicadoPanelDetallePage').then((m) => m.ComunicadoPanelDetallePage)) },
          { path: 'comunicados/:id/editar', element: diferida(() => import('@/pages/panel/ComunicadoFormPage').then((m) => m.ComunicadoFormPage), { modo: 'editar' as const }) },
          { path: 'comunicados/:id/version', element: diferida(() => import('@/pages/panel/ComunicadoFormPage').then((m) => m.ComunicadoFormPage), { modo: 'version' as const }) },
          { path: 'cuenta', element: panel(() => import('@/pages/panel/MiCuentaPage').then((m) => m.MiCuentaPage)) },
          {
            path: 'usuarios',
            element: <RutaProtegida rol="administrador">{panel(() => import('@/pages/panel/UsuariosPage').then((m) => m.UsuariosPage))}</RutaProtegida>,
          },
          {
            path: 'auditoria',
            element: <RutaProtegida rol="administrador">{panel(() => import('@/pages/panel/AuditoriaPage').then((m) => m.AuditoriaPage))}</RutaProtegida>,
          },
        ],
      },
    ],
  },
];
