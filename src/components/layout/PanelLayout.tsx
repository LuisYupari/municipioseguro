import { Link, NavLink, Outlet } from 'react-router';
import { FilePlus2, Files, LayoutDashboard, LogOut, ScrollText, Users } from 'lucide-react';
import { Logo } from '@/components/brand/Logo';
import { DemoBanner } from './DemoBanner';
import { useAuth } from '@/features/auth/AuthContext';

export function PanelLayout() {
  const { perfil, cerrarSesion } = useAuth();
  const esAdmin = perfil?.rol === 'administrador';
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
            <div>
              <p className="font-semibold text-marino">{perfil?.nombre}</p>
              <p className="text-pizarra">
                {perfil?.rol === 'administrador' ? 'Administrador' : 'Funcionario'} · {perfil?.municipalidad.nombre}
              </p>
            </div>
            <button onClick={() => void cerrarSesion()} className="flex items-center gap-1 rounded-lg border border-pizarra/30 px-2.5 py-1.5 font-semibold text-pizarra hover:text-marino">
              <LogOut className="h-4 w-4" aria-hidden="true" /> Salir
            </button>
          </div>
        </div>
        <nav aria-label="Panel" className="mx-auto max-w-6xl overflow-x-auto px-4 [scrollbar-width:none]">
          <ul className="flex gap-1 whitespace-nowrap text-sm font-medium">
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
      <main id="contenido" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}
