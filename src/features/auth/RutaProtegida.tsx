import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { ShieldAlert } from 'lucide-react';
import { Cargando, Contenedor } from '@/components/ui/Estado';
import { useAuth } from './AuthContext';
import type { Rol } from '@/types/panel';

/**
 * Protección VISUAL de rutas. La protección real la imponen RLS y las
 * funciones de la base de datos: aunque alguien manipule el frontend,
 * el servidor rechazará cualquier operación no autorizada.
 */
export function RutaProtegida({ children, rol }: { children: ReactNode; rol?: Rol }) {
  const { sesion, perfil, cargando, cerrarSesion } = useAuth();
  const ubicacion = useLocation();

  if (cargando) return <Contenedor><Cargando texto="Verificando sesión…" /></Contenedor>;
  if (!sesion) return <Navigate to="/acceso" replace state={{ desde: ubicacion.pathname }} />;

  const sinAcceso =
    !perfil ? 'Tu cuenta no tiene un perfil institucional asignado.'
    : perfil.estado !== 'activo' ? 'Tu cuenta se encuentra desactivada. Comunícate con el administrador de tu municipalidad.'
    : perfil.municipalidad.estado !== 'activa' ? 'Tu municipalidad se encuentra inactiva en la plataforma.'
    : rol && perfil.rol !== rol ? 'Esta sección es solo para administradores.'
    : null;

  if (sinAcceso) {
    return (
      <Contenedor className="max-w-lg py-16 text-center">
        <ShieldAlert className="mx-auto h-12 w-12 text-peligro" aria-hidden="true" />
        <h1 className="mt-3 text-xl font-bold text-marino">Acceso no autorizado</h1>
        <p className="mt-2 text-sm text-pizarra">{sinAcceso}</p>
        <button onClick={() => void cerrarSesion()} className="mt-5 rounded-lg bg-marino px-4 py-2 text-sm font-semibold text-white">
          Cerrar sesión
        </button>
      </Contenedor>
    );
  }
  return <>{children}</>;
}
