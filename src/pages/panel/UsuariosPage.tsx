import { useState, type FormEvent } from 'react';
import { KeyRound, Loader2, UserPlus } from 'lucide-react';
import { useConfirmacion } from '@/components/ui/Dialogo';
import { Cargando, MensajeError } from '@/components/ui/Estado';
import { useAuth } from '@/features/auth/AuthContext';
import { useAsync } from '@/hooks/useAsync';
import { formatearFecha } from '@/lib/formato';
import { cambiarEstado, cambiarRol, crearFuncionario, listarUsuarios } from '@/services/panel';
import type { Rol } from '@/types/panel';

/** Columnas de la lista desde el tamaño "sm": nombre, rol, estado, alta, acciones. */
const COLUMNAS = 'sm:grid-cols-[minmax(0,2fr)_9.5rem_6rem_minmax(0,1.2fr)_7rem] sm:gap-4';

export function UsuariosPage() {
  const { perfil } = useAuth();
  const [recarga, setRecarga] = useState(0);
  const { datos, cargando, error } = useAsync(listarUsuarios, [recarga]);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const { confirmar, dialogo } = useConfirmacion();

  async function ejecutar(
    id: string,
    fn: () => Promise<unknown>,
    confirmacion: Parameters<typeof confirmar>[0],
    exito: string,
  ) {
    if (!(await confirmar(confirmacion))) return;
    setErrorAccion(null);
    setAviso(null);
    setOcupado(id);
    try {
      await fn();
      setAviso(exito);
      setRecarga((r) => r + 1);
    } catch (e) {
      setErrorAccion((e as Error).message);
    } finally {
      setOcupado(null);
    }
  }

  return (
    <div className="space-y-6">
      {dialogo}
      <div>
        <h1 className="text-2xl font-bold text-marino">Funcionarios y roles</h1>
        <p className="text-sm text-pizarra">Usuarios de {perfil?.municipalidad.nombre}. No puedes cambiar tu propio rol ni desactivarte.</p>
      </div>

      <NuevoUsuario onCreado={() => setRecarga((r) => r + 1)} />

      {cargando && <Cargando />}
      {error && <MensajeError>{error}</MensajeError>}
      {errorAccion && <MensajeError>{errorAccion}</MensajeError>}
      {aviso && <p role="status" className="rounded-lg bg-ok-bg p-3 text-sm font-medium text-ok">{aviso}</p>}

      {/*
        Una sola estructura para todos los tamaños: en celular cada usuario es una
        tarjeta (rol, estado y acción siempre visibles); desde "sm" es una fila de
        cinco columnas. Así no se duplican controles ni se esconde "Desactivar"
        detrás de un desplazamiento horizontal.
      */}
      <div className="overflow-hidden rounded-xl border border-niebla bg-white text-sm">
        <div aria-hidden="true" className={`hidden bg-niebla-50 p-3 text-xs font-semibold uppercase text-pizarra sm:grid ${COLUMNAS}`}>
          <span>Nombre</span><span>Rol</span><span>Estado</span><span>Alta</span><span>Acciones</span>
        </div>
        <ul className="divide-y divide-niebla" aria-label="Funcionarios de la municipalidad">
            {datos?.map((u) => {
              const yo = u.id_usuario === perfil?.id_usuario;
              const rol = u.rol?.nombre_rol ?? 'funcionario';
              return (
                <li key={u.id_usuario} className={`flex flex-col gap-3 p-4 sm:grid sm:items-center sm:p-3 ${COLUMNAS}`}>
                  <div className="min-w-0"><p className="font-semibold text-marino">{u.nombre}{yo && ' (tú)'}</p><p className="break-all text-xs text-pizarra">{u.correo}</p></div>
                  <div className="flex flex-wrap items-center gap-2 sm:contents">
                    <select aria-label={`Rol de ${u.nombre}`} value={rol} disabled={yo || ocupado === u.id_usuario}
                      onChange={(e) => {
                        const nuevo = e.target.value as Rol;
                        void ejecutar(u.id_usuario, () => cambiarRol(u.id_usuario, nuevo), {
                          titulo: 'Cambiar rol',
                          mensaje: `${u.nombre} pasará a tener el rol de ${nuevo}. El cambio quedará registrado en la auditoría.`,
                          textoConfirmar: 'Cambiar rol',
                        }, `Rol de ${u.nombre} actualizado a ${nuevo}.`);
                      }}
                      className="rounded-lg border border-pizarra/30 bg-white px-2 py-1 text-sm sm:justify-self-start">
                      <option value="funcionario">Funcionario</option>
                      <option value="administrador">Administrador</option>
                    </select>
                    <span className={`justify-self-start rounded-full px-2 py-0.5 text-xs font-semibold ${u.estado === 'activo' ? 'bg-ok-bg text-ok' : 'bg-peligro-bg text-peligro'}`}>{u.estado === 'activo' ? 'Activo' : 'Inactivo'}</span>
                    <span className="w-full text-xs text-pizarra sm:w-auto"><span className="sm:hidden">Alta: </span>{formatearFecha(u.created_at)}</span>
                    <div>
                    {!yo && (
                      <button disabled={ocupado === u.id_usuario}
                        onClick={() => void ejecutar(u.id_usuario, () => cambiarEstado(u.id_usuario, u.estado === 'activo' ? 'inactivo' : 'activo'),
                          u.estado === 'activo'
                          ? { titulo: 'Desactivar cuenta', mensaje: `${u.nombre} perderá el acceso al panel de inmediato. Podrás reactivarla después.`, textoConfirmar: 'Desactivar', peligro: true }
                          : { titulo: 'Reactivar cuenta', mensaje: `${u.nombre} recuperará el acceso al panel con su rol actual.`, textoConfirmar: 'Reactivar' },
                          u.estado === 'activo' ? `Cuenta de ${u.nombre} desactivada.` : `Cuenta de ${u.nombre} reactivada.`)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${u.estado === 'activo' ? 'border border-peligro text-peligro' : 'bg-turquesa text-white'}`}>
                        {u.estado === 'activo' ? 'Desactivar' : 'Activar'}
                      </button>
                    )}
                    </div>
                  </div>
                </li>
              );
            })}
        </ul>
      </div>
    </div>
  );
}

function NuevoUsuario({ onCreado }: { onCreado: () => void }) {
  const [abierto, setAbierto] = useState(false);
  const [nombre, setNombre] = useState('');
  const [correo, setCorreo] = useState('');
  const [rol, setRol] = useState<Rol>('funcionario');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [credencial, setCredencial] = useState<{ correo: string; contrasena: string } | null>(null);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (nombre.trim().length < 3) return setError('El nombre debe tener al menos 3 caracteres.');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(correo.trim())) return setError('Ingresa un correo válido.');
    setEnviando(true);
    try {
      const r = await crearFuncionario({ nombre: nombre.trim(), correo: correo.trim(), rol });
      setCredencial({ correo: r.correo, contrasena: r.contrasena_temporal });
      setNombre('');
      setCorreo('');
      onCreado();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setEnviando(false);
    }
  }

  if (credencial) {
    return (
      <div role="status" className="rounded-xl border border-ok/30 bg-ok-bg p-4 text-sm text-tinta">
        <p className="flex items-center gap-2 font-semibold text-ok"><KeyRound className="h-4 w-4" aria-hidden="true" /> Cuenta creada</p>
        <p className="mt-2">Entrega estos datos a la persona por un canal seguro. <strong>La contraseña temporal no volverá a mostrarse</strong> y no se guarda en la plataforma. Al ingresar, la persona debe cambiarla en <strong>Mi cuenta</strong>.</p>
        <p className="mt-2 font-mono">Correo: {credencial.correo}</p>
        <p className="font-mono">Contraseña temporal: {credencial.contrasena}</p>
        <button onClick={() => setCredencial(null)} className="mt-3 rounded-lg bg-marino px-3 py-1.5 text-xs font-semibold text-white">Entendido</button>
      </div>
    );
  }

  if (!abierto) {
    return (
      <button onClick={() => setAbierto(true)} className="flex items-center gap-2 rounded-lg bg-turquesa px-4 py-2 text-sm font-semibold text-white hover:bg-turquesa-700">
        <UserPlus className="h-4 w-4" aria-hidden="true" /> Registrar funcionario
      </button>
    );
  }

  const campo = 'mt-1 w-full rounded-lg border border-pizarra/30 bg-white px-3 py-2 text-sm font-normal';
  return (
    <form onSubmit={enviar} noValidate className="grid gap-3 rounded-xl border border-niebla bg-white p-4 sm:grid-cols-4 sm:items-end">
      <label className="text-xs font-semibold text-marino">Nombre completo<input value={nombre} maxLength={120} onChange={(e) => setNombre(e.target.value)} className={campo} /></label>
      <label className="text-xs font-semibold text-marino">Correo<input type="email" value={correo} maxLength={254} onChange={(e) => setCorreo(e.target.value)} className={campo} /></label>
      <label className="text-xs font-semibold text-marino">Rol
        <select value={rol} onChange={(e) => setRol(e.target.value as Rol)} className={campo}>
          <option value="funcionario">Funcionario</option><option value="administrador">Administrador</option>
        </select>
      </label>
      <div className="flex gap-2">
        <button disabled={enviando} className="flex items-center gap-1 rounded-lg bg-turquesa px-3 py-2 text-sm font-semibold text-white disabled:opacity-60">
          {enviando && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />} Crear cuenta
        </button>
        <button type="button" onClick={() => setAbierto(false)} className="px-2 text-sm text-pizarra">Cancelar</button>
      </div>
      {error && <div className="sm:col-span-4"><MensajeError>{error}</MensajeError></div>}
    </form>
  );
}
