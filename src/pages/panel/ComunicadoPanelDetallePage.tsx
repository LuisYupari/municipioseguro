import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { ArrowLeft, CircleCheck, ExternalLink, FilePen, GitBranchPlus, Send, Trash2, Undo2 } from 'lucide-react';
import { useConfirmacion } from '@/components/ui/Dialogo';
import { Cargando, InsigniaVigencia, MensajeError } from '@/components/ui/Estado';
import { useAuth } from '@/features/auth/AuthContext';
import { useAsync } from '@/hooks/useAsync';
import { CATEGORIAS, calcularVigencia, formatearFecha, formatearFechaHora } from '@/lib/formato';
import { Difusion } from '@/features/comunicados/Difusion';
import { eliminarBorrador, obtenerComunicadoPanel, publicarBorrador, retirarComunicado } from '@/services/panel';

export function ComunicadoPanelDetallePage() {
  const { id = '' } = useParams();
  const { perfil } = useAuth();
  const navegar = useNavigate();
  const aviso = (useLocation().state as { aviso?: string } | null)?.aviso;
  const [recarga, setRecarga] = useState(0);
  const { datos: c, cargando, error } = useAsync(() => obtenerComunicadoPanel(id), [id, recarga]);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [retirando, setRetirando] = useState(false);
  const [motivo, setMotivo] = useState('');
  const { confirmar, dialogo } = useConfirmacion();

  if (cargando) return <Cargando />;
  if (error) return <MensajeError>{error}</MensajeError>;
  if (!c || c.id_municipalidad !== perfil?.municipalidad.id_municipalidad) return <MensajeError>Comunicado no encontrado en tu municipalidad.</MensajeError>;

  const vigencia = calcularVigencia(c.estado, c.fecha_vencimiento);
  const puedeGestionar = perfil?.rol === 'administrador' || c.id_usuario === perfil?.id_usuario;

  async function accion(
    fn: () => Promise<unknown>,
    confirmacion?: Parameters<typeof confirmar>[0],
    despues?: () => void,
  ) {
    if (confirmacion && !(await confirmar(confirmacion))) return;
    setErrorAccion(null);
    setOcupado(true);
    try {
      await fn();
      if (despues) despues();
      else setRecarga((r) => r + 1);
      setRetirando(false);
    } catch (e) {
      setErrorAccion((e as Error).message);
    } finally {
      setOcupado(false);
    }
  }

  const boton = 'flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold disabled:opacity-60';

  return (
    <div className="space-y-4">
      {dialogo}
      <Link to="/panel/comunicados" className="inline-flex items-center gap-1 text-sm text-acero">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Volver a comunicados
      </Link>
      {aviso && (
        <p role="status" className="flex items-center gap-2 rounded-lg bg-ok-bg p-3 text-sm font-medium text-ok">
          <CircleCheck className="h-4 w-4" aria-hidden="true" />
          {aviso === 'publicado' ? 'Comunicado publicado. Ya puede verificarse con su código.' : 'Borrador guardado.'}
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <article className="rounded-2xl border border-niebla bg-white p-5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <InsigniaVigencia vigencia={vigencia} />
            <span className="text-pizarra">{CATEGORIAS[c.categoria]}</span>
          </div>
          <h1 className="mt-2 text-xl font-bold text-marino">{c.titulo}</h1>
          <p className="mt-3 whitespace-pre-line text-tinta">{c.contenido}</p>
          <dl className="mt-5 grid gap-3 border-t border-niebla pt-4 text-sm sm:grid-cols-2">
            <div><dt className="text-pizarra">Publicado</dt><dd>{formatearFechaHora(c.fecha_publicacion)}</dd></div>
            <div><dt className="text-pizarra">Vigente hasta</dt><dd>{c.fecha_vencimiento ? formatearFecha(c.fecha_vencimiento) : 'Sin vencimiento'}</dd></div>
            <div><dt className="text-pizarra">Última modificación</dt><dd>{formatearFechaHora(c.updated_at)}</dd></div>
            {c.motivo_estado && <div><dt className="text-pizarra">Motivo ({c.estado})</dt><dd>{c.motivo_estado}</dd></div>}
            <div className="sm:col-span-2"><dt className="text-pizarra">Código de verificación</dt><dd className="font-mono font-semibold text-marino">{c.codigo_verificacion ?? 'Se generará al publicar'}</dd></div>
            <div className="sm:col-span-2"><dt className="text-pizarra">Hash SHA-256 (calculado por el servidor)</dt><dd className="break-all font-mono text-xs">{c.hash_sha256 ?? 'Se calculará al publicar'}</dd></div>
          </dl>

          {errorAccion && <div className="mt-4"><MensajeError>{errorAccion}</MensajeError></div>}

          {puedeGestionar ? (
            <div className="mt-5 flex flex-wrap gap-2">
              {c.estado === 'borrador' && (
                <>
                  <button disabled={ocupado} onClick={() => void accion(() => publicarBorrador(c.id_comunicado), {
                    titulo: '¿Publicar este comunicado?',
                    mensaje: 'El servidor generará su código de verificación y su huella SHA-256. Una vez publicado no podrá editarse: solo retirarse o reemplazarse por una nueva versión.',
                    textoConfirmar: 'Publicar',
                  })} className={`${boton} bg-turquesa text-white`}>
                    <Send className="h-4 w-4" aria-hidden="true" /> Publicar
                  </button>
                  <Link to={`/panel/comunicados/${c.id_comunicado}/editar`} className={`${boton} border border-marino text-marino`}>
                    <FilePen className="h-4 w-4" aria-hidden="true" /> Editar
                  </Link>
                  <button disabled={ocupado} onClick={() => void accion(() => eliminarBorrador(c.id_comunicado), {
                    titulo: '¿Eliminar este borrador?',
                    mensaje: 'El borrador se eliminará de forma permanente. La eliminación quedará registrada en la auditoría.',
                    textoConfirmar: 'Eliminar borrador',
                    peligro: true,
                  }, () => navegar('/panel/comunicados'))} className={`${boton} border border-peligro text-peligro`}>
                    <Trash2 className="h-4 w-4" aria-hidden="true" /> Eliminar borrador
                  </button>
                </>
              )}
              {c.estado === 'publicado' && (
                <>
                  <Link to={`/panel/comunicados/${c.id_comunicado}/version`} className={`${boton} bg-marino text-white`}>
                    <GitBranchPlus className="h-4 w-4" aria-hidden="true" /> Nueva versión
                  </Link>
                  <button disabled={ocupado} onClick={() => setRetirando(true)} className={`${boton} border border-peligro text-peligro`}>
                    <Undo2 className="h-4 w-4" aria-hidden="true" /> Retirar
                  </button>
                </>
              )}
            </div>
          ) : (
            <p className="mt-5 text-xs text-pizarra">Solo el autor o un administrador pueden gestionar este comunicado.</p>
          )}

          {retirando && (
            <form onSubmit={(e) => {
              e.preventDefault();
              const m = motivo.trim();
              if (m.length < 5) { setErrorAccion('Indica un motivo de retiro de al menos 5 caracteres.'); return; }
              void accion(() => retirarComunicado(c.id_comunicado, m), {
                titulo: '¿Retirar este comunicado?',
                mensaje: 'Los ciudadanos verán que fue retirado y el motivo indicado. El retiro no se puede deshacer; si necesitas corregirlo, crea una nueva versión.',
                textoConfirmar: 'Retirar comunicado',
                peligro: true,
              });
            }} className="mt-4 space-y-2 rounded-lg border border-peligro/30 bg-peligro-bg p-3">
              <label className="block text-sm font-semibold text-peligro">
                Motivo del retiro (visible para los ciudadanos)
                <input value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={500} className="mt-1 w-full rounded-lg border border-pizarra/30 bg-white px-3 py-2 text-sm font-normal text-tinta" />
              </label>
              <div className="flex gap-2">
                <button disabled={ocupado} className={`${boton} bg-peligro text-white`}>Confirmar retiro</button>
                <button type="button" onClick={() => setRetirando(false)} className={`${boton} text-pizarra`}>Cancelar</button>
              </div>
            </form>
          )}
        </article>

        {c.codigo_verificacion && (
          <aside className="h-fit space-y-3">
            {vigencia === 'vigente' ? (
              <Difusion codigo={c.codigo_verificacion} contenido={c.contenido} titulo={c.titulo} />
            ) : (
              <p role="note" className="rounded-2xl border border-inactivo/30 bg-inactivo-bg p-4 text-sm text-tinta">
                Este comunicado no está vigente ({vigencia}). <strong>No lo difundas.</strong> Los ciudadanos que lo
                verifiquen verán que dejó de estar vigente.
              </p>
            )}
            <Link to={`/c/${c.codigo_verificacion}`} target="_blank" className="inline-flex items-center gap-1 text-sm font-semibold text-acero">
              Ver página pública <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </aside>
        )}
      </div>
    </div>
  );
}
