import { Link, NavLink, Outlet } from 'react-router';
import { FilePlus2, Files, LayoutDashboard, LogOut, ScrollText, UserCog, Users } from 'lucide-react';
import { Logo } from '@/components/brand/Logo';
import { DemoBanner } from './DemoBanner';
import { useAuth } from '@/features/auth/AuthContext';
import { useInactividad } from '@/hooks/useInactividad';

/** Minutos sin actividad antes de cerrar la sesión del panel. */
export const LIMITE_INACTIVIDAD_MIN = 30;

export function PanelLayout() {
  const { perfil, cerrarSesion } = useAuth();
  const esAdmin = perfil?.rol === 'administrador';
  const { segundosRestantes, seguirConectado } = useInactividad({
    limiteMin: LIMITE_INACTIVIDAD_MIN,
    avisoMin: 2,
    onExpirar: () => void cerrarSesion('inactividad'),
  });
  const items = [
    { to: '/panel', label: 'Resumen', icono: LayoutDashboard, end: true },
    { to: '/panel/comunicados', label: 'Comunicados', icono: Files, end: true },
    { to: '/panel/comunicados/nuevo', label: 'Nuevo', icono: FilePlus2, end: true },
    ...(esAdmin
      ? [
          { to: '/panel/usuarios', label: 'Usuarios', icono: Users, end: true },
          { to: '/panel/auditoria', label: 'Auditoría', icono: ScrollText, end: true },
        ]
      : []),
  ];

  return (
    <div className="flex min-h-dvh flex-col bg-niebla-50">
      <DemoBanner />
      <header className="border-b border-niebla bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Link to="/panel" aria-label="Panel institucional"><Logo /></Link>
          <div className="flex items-center gap-3 text-right text-xs">
            <Link to="/panel/cuenta" className="group rounded-lg px-1 hover:bg-niebla-50" title="Mi cuenta">
              <p className="flex items-center justify-end gap-1 font-semibold text-marino group-hover:underline">
                <UserCog className="h-3.5 w-3.5" aria-hidden="true" /> {perfil?.nombre}
              </p>
              <p className="text-pizarra">
                {perfil?.rol === 'administrador' ? 'Administrador' : 'Funcionario'} · {perfil?.municipalidad.nombre}
              </p>
            </Link>
            <button onClick={() => void cerrarSesion()} className="flex items-center gap-1 rounded-lg border border-pizarra/30 px-2.5 py-1.5 font-semibold text-pizarra hover:text-marino">
              <LogOut className="h-4 w-4" aria-hidden="true" /> Salir
            </button>
          </div>
        </div>
        {/* En celular el menú pasa a dos líneas: todas las secciones quedan a la vista, sin desplazamiento oculto. */}
        <nav aria-label="Panel" className="mx-auto max-w-6xl px-2 sm:px-4">
          <ul className="flex flex-wrap gap-x-1 whitespace-nowrap text-sm font-medium">
            {items.map(({ to, label, icono: Icono, end }) => (
              <li key={to}>
                <NavLink to={to} end={end}
                  className={({ isActive }) => `flex items-center gap-1.5 border-b-2 px-3 py-2 ${isActive ? 'border-turquesa text-marino' : 'border-transparent text-pizarra hover:text-marino'}`}>
                  <Icono className="h-4 w-4" aria-hidden="true" /> {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </header>
      {segundosRestantes !== null && (
        <div role="alertdialog" aria-live="assertive" aria-label="Sesión por expirar"
          className="sticky top-0 z-40 border-b border-aviso/30 bg-aviso-bg">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-sm text-tinta">
            <p>
              Por seguridad, tu sesión se cerrará en <strong>{Math.max(1, Math.ceil(segundosRestantes / 60))} min</strong> por inactividad.
            </p>
            <button onClick={seguirConectado} className="rounded-lg bg-marino px-3 py-1.5 text-xs font-semibold text-white">
              Seguir conectado
            </button>
          </div>
        </div>
      )}
      <main id="contenido" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}
