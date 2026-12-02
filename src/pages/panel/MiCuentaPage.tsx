import { useState, type FormEvent } from 'react';
import { CircleCheck, KeyRound, Loader2 } from 'lucide-react';
import { MensajeError } from '@/components/ui/Estado';
import { useAuth } from '@/features/auth/AuthContext';
import { LONGITUD_MINIMA, validarContrasena } from '@/lib/contrasena';
import { cambiarContrasena } from '@/services/panel';

export function MiCuentaPage() {
  const { perfil } = useAuth();
  const [actual, setActual] = useState('');
  const [nueva, setNueva] = useState('');
  const [repetir, setRepetir] = useState('');
  const [errores, setErrores] = useState<string[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [listo, setListo] = useState(false);

  if (!perfil) return null;

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setListo(false);
    const lista = validarContrasena(nueva, perfil!.correo);
    if (!actual) lista.unshift('Ingresa tu contraseña actual.');
    if (nueva && nueva === actual) lista.push('La nueva contraseña debe ser distinta de la actual.');
    if (nueva !== repetir) lista.push('La confirmación no coincide con la nueva contraseña.');
    setErrores(lista);
    if (lista.length) return;
    setEnviando(true);
    try {
      await cambiarContrasena(perfil!.correo, actual, nueva);
      setListo(true);
      setActual('');
      setNueva('');
      setRepetir('');
    } catch (err) {
      setErrores([(err as Error).message]);
    } finally {
      setEnviando(false);
    }
  }

  const campo = 'mt-1 w-full rounded-lg border border-pizarra/30 bg-white px-3 py-2.5 text-base font-normal';

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold text-marino">Mi cuenta</h1>

      <section className="rounded-2xl border border-niebla bg-white p-5">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-pizarra">Datos institucionales</h2>
        <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
          <div><dt className="text-pizarra">Nombre</dt><dd className="font-medium">{perfil.nombre}</dd></div>
          <div><dt className="text-pizarra">Correo</dt><dd className="font-medium break-all">{perfil.correo}</dd></div>
          <div><dt className="text-pizarra">Rol</dt><dd className="font-medium">{perfil.rol === 'administrador' ? 'Administrador' : 'Funcionario'}</dd></div>
          <div><dt className="text-pizarra">Municipalidad</dt><dd className="font-medium">{perfil.municipalidad.nombre}</dd></div>
        </dl>
        <p className="mt-3 text-xs text-pizarra">Solo un administrador de tu municipalidad puede cambiar tu rol o estado.</p>
      </section>

      <section className="rounded-2xl border border-niebla bg-white p-5">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-marino">
          <KeyRound className="h-5 w-5 text-turquesa" aria-hidden="true" /> Cambiar contraseña
        </h2>
        <p className="mt-1 text-sm text-pizarra">
          Si recibiste una contraseña temporal, cámbiala ahora. Usa al menos {LONGITUD_MINIMA} caracteres con letras y números.
        </p>
        <form onSubmit={enviar} noValidate className="mt-4 space-y-4">
          <label className="block text-sm font-semibold text-marino">
            Contraseña actual
            <input type="password" autoComplete="current-password" value={actual} maxLength={128} onChange={(e) => setActual(e.target.value)} className={campo} />
          </label>
          <label className="block text-sm font-semibold text-marino">
            Nueva contraseña
            <input type="password" autoComplete="new-password" value={nueva} maxLength={72} onChange={(e) => setNueva(e.target.value)} className={campo} />
          </label>
          <label className="block text-sm font-semibold text-marino">
            Repite la nueva contraseña
            <input type="password" autoComplete="new-password" value={repetir} maxLength={72} onChange={(e) => setRepetir(e.target.value)} className={campo} />
          </label>
          {errores.length > 0 && (
            <MensajeError>
              <ul className="list-disc pl-4">{errores.map((x) => <li key={x}>{x}</li>)}</ul>
            </MensajeError>
          )}
          {listo && (
            <p role="status" className="flex items-center gap-2 rounded-lg bg-ok-bg p-3 text-sm font-medium text-ok">
              <CircleCheck className="h-4 w-4" aria-hidden="true" /> Contraseña actualizada correctamente.
            </p>
          )}
          <button type="submit" disabled={enviando} className="flex items-center gap-2 rounded-lg bg-marino px-4 py-2.5 text-sm font-semibold text-white hover:bg-marino-700 disabled:opacity-60">
            {enviando && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {enviando ? 'Guardando…' : 'Cambiar contraseña'}
          </button>
        </form>
      </section>
    </div>
  );
}
