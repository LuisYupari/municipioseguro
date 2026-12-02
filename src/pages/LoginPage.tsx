import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { Loader2, LockKeyhole } from 'lucide-react';
import { LogoMark } from '@/components/brand/Logo';
import { MensajeError } from '@/components/ui/Estado';
import { useAuth } from '@/features/auth/AuthContext';

export function LoginPage() {
  const { sesion, perfil, iniciarSesion, motivoCierre } = useAuth();
  const navegar = useNavigate();
  const desde = (useLocation().state as { desde?: string } | null)?.desde ?? '/panel';
  const [correo, setCorreo] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  if (sesion && perfil) return <Navigate to="/panel" replace />;

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!correo.trim() || !contrasena) {
      setError('Ingresa tu correo y tu contraseña.');
      return;
    }
    setEnviando(true);
    const err = await iniciarSesion(correo, contrasena);
    setEnviando(false);
    if (err) setError(err);
    else navegar(desde.startsWith('/panel') ? desde : '/panel', { replace: true });
  }

  return (
    <div className="mx-auto max-w-sm px-4 py-12">
      <div className="text-center">
        <LogoMark className="mx-auto h-14 w-14" title="" />
        <h1 className="mt-3 text-2xl font-bold text-marino">Acceso institucional</h1>
        <p className="mt-1 text-sm text-pizarra">Solo para funcionarios y administradores autorizados.</p>
      </div>
      {motivoCierre === 'inactividad' && (
        <p role="status" className="mt-6 rounded-lg border border-aviso/30 bg-aviso-bg p-3 text-sm text-tinta">
          Tu sesión se cerró automáticamente tras un periodo sin actividad. Vuelve a ingresar para continuar.
        </p>
      )}
      <form onSubmit={enviar} noValidate className="mt-6 space-y-4 rounded-2xl border border-niebla bg-white p-5 shadow-sm">
        <div>
          <label htmlFor="correo" className="block text-sm font-semibold text-marino">Correo institucional</label>
          <input id="correo" type="email" autoComplete="username" value={correo} onChange={(e) => setCorreo(e.target.value)}
            maxLength={254} className="mt-1 w-full rounded-lg border border-pizarra/30 px-3 py-2.5 text-base" />
        </div>
        <div>
          <label htmlFor="contrasena" className="block text-sm font-semibold text-marino">Contraseña</label>
          <input id="contrasena" type="password" autoComplete="current-password" value={contrasena}
            onChange={(e) => setContrasena(e.target.value)} maxLength={128}
            className="mt-1 w-full rounded-lg border border-pizarra/30 px-3 py-2.5 text-base" />
        </div>
        {error && <MensajeError>{error}</MensajeError>}
        <button type="submit" disabled={enviando}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-marino px-4 py-3 font-semibold text-white hover:bg-marino-700 disabled:opacity-60">
          {enviando ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <LockKeyhole className="h-4 w-4" aria-hidden="true" />}
          {enviando ? 'Ingresando…' : 'Iniciar sesión'}
        </button>
      </form>
      <p className="mt-4 text-center text-xs text-pizarra">
        Las cuentas las crea el administrador de cada municipalidad. Los ciudadanos no necesitan cuenta para verificar.
      </p>
    </div>
  );
}
