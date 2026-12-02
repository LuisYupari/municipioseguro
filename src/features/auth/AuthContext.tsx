import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { obtenerPerfil } from '@/services/panel';
import type { Perfil } from '@/types/panel';

interface ValorAuth {
  sesion: Session | null;
  perfil: Perfil | null;
  cargando: boolean;
  iniciarSesion: (correo: string, contrasena: string) => Promise<string | null>;
  cerrarSesion: (motivo?: MotivoCierre) => Promise<void>;
  refrescarPerfil: () => Promise<void>;
  /** Por qué se cerró la última sesión (se muestra en la pantalla de acceso). */
  motivoCierre: MotivoCierre | null;
}

export type MotivoCierre = 'inactividad' | 'usuario';

const Contexto = createContext<ValorAuth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [sesion, setSesion] = useState<Session | null>(null);
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [cargando, setCargando] = useState(Boolean(supabase));
  const [motivoCierre, setMotivoCierre] = useState<MotivoCierre | null>(null);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setSesion(data.session);
      if (!data.session) setCargando(false);
    });
    const { data } = supabase.auth.onAuthStateChange((_evento, s) => setSesion(s));
    return () => data.subscription.unsubscribe();
  }, []);

  const refrescarPerfil = useCallback(async () => {
    try {
      setPerfil(await obtenerPerfil());
    } catch {
      setPerfil(null);
    }
  }, []);

  // El perfil (rol, estado, municipalidad) SIEMPRE se lee de la BD, no del token.
  const idUsuario = sesion?.user.id;
  useEffect(() => {
    if (!idUsuario) {
      setPerfil(null);
      return;
    }
    setCargando(true);
    refrescarPerfil().finally(() => setCargando(false));
  }, [idUsuario, refrescarPerfil]);

  async function iniciarSesion(correo: string, contrasena: string): Promise<string | null> {
    if (!supabase) return 'La aplicación no está conectada a la base de datos.';
    const { error } = await supabase.auth.signInWithPassword({ email: correo.trim(), password: contrasena });
    if (!error) {
      setMotivoCierre(null);
      return null;
    }
    if (error.status === 429) return 'Demasiados intentos. Espera unos minutos antes de volver a intentarlo.';
    if (error.status === 400 || error.status === 401) return 'Correo o contraseña incorrectos.';
    return 'No fue posible iniciar sesión. Revisa tu conexión e inténtalo nuevamente.';
  }

  async function cerrarSesion(motivo: MotivoCierre = 'usuario') {
    setMotivoCierre(motivo);
    await supabase?.auth.signOut();
    setPerfil(null);
  }

  return (
    <Contexto.Provider value={{ sesion, perfil, cargando, iniciarSesion, cerrarSesion, refrescarPerfil, motivoCierre }}>
      {children}
    </Contexto.Provider>
  );
}

export function useAuth(): ValorAuth {
  const v = useContext(Contexto);
  if (!v) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return v;
}
