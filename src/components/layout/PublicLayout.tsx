import { Link, NavLink, Outlet } from 'react-router';
import { Logo } from '@/components/brand/Logo';
import { DemoBanner } from './DemoBanner';

/**
 * Las entradas de navegación se agregan a medida que cada página existe
 * realmente (regla: no mostrar enlaces ni botones sin funcionalidad).
 */
const navItems: { to: string; label: string }[] = [
  { to: '/', label: 'Inicio' },
  { to: '/verificar', label: 'Verificar' },
  { to: '/registro', label: 'Registro oficial' },
  { to: '/prevencion', label: 'Prevención' },
  { to: '/acceso', label: 'Acceso institucional' },
];

export function PublicLayout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-white focus:px-3 focus:py-2 focus:text-marino"
      >
        Saltar al contenido
      </a>
      <DemoBanner />
      <header className="border-b border-niebla bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
          <Link to="/" aria-label="MunicipioSeguro, ir al inicio">
            <Logo />
          </Link>
          <nav aria-label="Navegación principal" className="-mx-1 w-full overflow-x-auto [scrollbar-width:none] md:mx-0 md:w-auto">
            <ul className="flex items-center gap-1 whitespace-nowrap text-sm font-medium">
              {navItems.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.to === '/'}
                    className={({ isActive }) =>
                      `rounded-md px-3 py-2 ${isActive ? 'bg-niebla text-marino' : 'text-pizarra hover:text-marino'}`
                    }
                  >
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </header>

      <main id="contenido" className="flex-1">
        <Outlet />
      </main>

      <footer className="bg-marino-900 text-niebla">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 text-sm sm:grid-cols-2">
          <div className="space-y-2">
            <Logo variant="claro" showSlogan />
            <p className="max-w-sm text-niebla/80">
              Plataforma académica para verificar comunicaciones municipales y prevenir el phishing
              en gobiernos locales de Lima.
            </p>
          </div>
          <div className="space-y-1 text-niebla/80 sm:text-right">
            <p>Proyecto Para Computación II</p>
            <p>Autor: Luis Eduardo Yupari Chaccha</p>
            <p>Docente: Victor Leonardo Francia Rios</p>
            <p className="pt-2 text-xs text-niebla/60">
              Entorno de demostración. No es un servicio oficial de ninguna municipalidad real.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
