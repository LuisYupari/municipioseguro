import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ArrowLeft, Eye, Loader2, Pencil, Save, Send } from 'lucide-react';
import { Cargando, MensajeError } from '@/components/ui/Estado';
import { CATEGORIAS, formatearFecha } from '@/lib/formato';
import { actualizarBorrador, crearComunicado, crearNuevaVersion, obtenerComunicadoPanel } from '@/services/panel';
import type { Categoria } from '@/types/comunicado';
import type { ComunicadoPanel, DatosComunicado } from '@/types/panel';

type Modo = 'nuevo' | 'editar' | 'version';

/** Fecha ISO → yyyy-mm-dd en hora de Lima. */
const aFechaLocal = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date(iso)) : '';

function validar(d: DatosComunicado, modo: Modo, motivo: string): string | null {
  if (d.titulo.trim().length < 5 || d.titulo.trim().length > 200) return 'El título debe tener entre 5 y 200 caracteres.';
  if (d.contenido.trim().length < 10 || d.contenido.trim().length > 5000) return 'El contenido debe tener entre 10 y 5000 caracteres.';
  if (d.vence && new Date(`${d.vence}T23:59:59-05:00`) <= new Date()) return 'La fecha de vigencia debe ser futura.';
  if (modo === 'version' && (motivo.trim().length < 5 || motivo.trim().length > 500)) return 'Indica el motivo de la actualización (5 a 500 caracteres).';
  return null;
}

export function ComunicadoFormPage({ modo }: { modo: Modo }) {
  const { id } = useParams();
  const navegar = useNavigate();
  const [original, setOriginal] = useState<ComunicadoPanel | null>(null);
  const [cargandoOriginal, setCargandoOriginal] = useState(modo !== 'nuevo');
  const [datos, setDatos] = useState<DatosComunicado>({ titulo: '', contenido: '', categoria: 'otros', vence: '' });
  const [motivo, setMotivo] = useState('');
  const [vistaPrevia, setVistaPrevia] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (modo === 'nuevo' || !id) return;
    obtenerComunicadoPanel(id)
      .then((c) => {
        setOriginal(c);
        if (c) setDatos({ titulo: c.titulo, contenido: c.contenido, categoria: c.categoria, vence: aFechaLocal(c.fecha_vencimiento) });
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setCargandoOriginal(false));
  }, [id, modo]);

  if (cargandoOriginal) return <Cargando />;
  if (modo !== 'nuevo' && !original) return <MensajeError>{error ?? 'Comunicado no encontrado en tu municipalidad.'}</MensajeError>;
  if (modo === 'editar' && original?.estado !== 'borrador') return <MensajeError>Solo los borradores pueden editarse. Usa “Nueva versión”.</MensajeError>;
  if (modo === 'version' && original?.estado !== 'publicado') return <MensajeError>Solo puede crearse una nueva versión de un comunicado publicado.</MensajeError>;

  function irAVistaPrevia(e: FormEvent) {
    e.preventDefault();
    const err = validar(datos, modo, motivo);
    setError(err);
    if (!err) setVistaPrevia(true);
  }

  async function guardar(publicar: boolean) {
    setError(null);
    setEnviando(true);
    try {
      const r =
        modo === 'nuevo' ? await crearComunicado(datos, publicar)
        : modo === 'editar' ? await actualizarBorrador(id!, datos)
        : await crearNuevaVersion(id!, datos, motivo);
      navegar(`/panel/comunicados/${r.id_comunicado}`, { state: { aviso: publicar || modo === 'version' ? 'publicado' : 'guardado' } });
    } catch (e) {
      setError((e as Error).message);
      setEnviando(false);
    }
  }

  const titulo = modo === 'nuevo' ? 'Nuevo comunicado' : modo === 'editar' ? 'Editar borrador' : 'Nueva versión del comunicado';
  const campo = 'mt-1 w-full rounded-lg border border-pizarra/30 bg-white px-3 py-2 text-base';

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link to={id ? `/panel/comunicados/${id}` : '/panel/comunicados'} className="inline-flex items-center gap-1 text-sm text-acero">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Volver
      </Link>
      <h1 className="text-2xl font-bold text-marino">{titulo}</h1>
      {modo === 'version' && (
        <p className="rounded-lg bg-aviso-bg p-3 text-sm text-tinta">
          La versión actual (<span className="font-mono">{original?.codigo_verificacion}</span>) se conservará como
          <strong> reemplazada</strong> y la nueva versión tendrá su propio código y hash.
        </p>
      )}

      {!vistaPrevia ? (
        <form onSubmit={irAVistaPrevia} noValidate className="space-y-4 rounded-2xl border border-niebla bg-white p-5">
          <label className="block text-sm font-semibold text-marino">
            Título
            <input value={datos.titulo} maxLength={200} onChange={(e) => setDatos({ ...datos, titulo: e.target.value })} className={campo} />
          </label>
          <label className="block text-sm font-semibold text-marino">
            Contenido oficial
            <textarea value={datos.contenido} maxLength={5000} rows={9} onChange={(e) => setDatos({ ...datos, contenido: e.target.value })} className={campo} />
            <span className="text-xs font-normal text-pizarra">{datos.contenido.length}/5000 · Este es el texto exacto que los ciudadanos podrán comparar.</span>
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-semibold text-marino">
              Categoría
              <select value={datos.categoria} onChange={(e) => setDatos({ ...datos, categoria: e.target.value as Categoria })} className={campo}>
                {Object.entries(CATEGORIAS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
            <label className="block text-sm font-semibold text-marino">
              Vigente hasta (opcional)
              <input type="date" value={datos.vence} onChange={(e) => setDatos({ ...datos, vence: e.target.value })} className={campo} />
            </label>
          </div>
          {modo === 'version' && (
            <label className="block text-sm font-semibold text-marino">
              Motivo de la actualización
              <input value={motivo} maxLength={500} onChange={(e) => setMotivo(e.target.value)} className={campo} placeholder="Ej.: Cambio de fecha del evento" />
            </label>
          )}
          {error && <MensajeError>{error}</MensajeError>}
          <button type="submit" className="flex items-center gap-2 rounded-lg bg-marino px-4 py-2.5 text-sm font-semibold text-white hover:bg-marino-700">
            <Eye className="h-4 w-4" aria-hidden="true" /> Vista previa
          </button>
        </form>
      ) : (
        <div className="space-y-4">
          <article className="rounded-2xl border-2 border-dashed border-acero/40 bg-white p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-acero">Vista previa</p>
            <p className="mt-2 text-xs text-pizarra">{CATEGORIAS[datos.categoria]} · {datos.vence ? `Vigente hasta ${formatearFecha(`${datos.vence}T23:59:59-05:00`)}` : 'Sin vencimiento'}</p>
            <h2 className="mt-1 text-xl font-bold text-marino">{datos.titulo.trim()}</h2>
            <p className="mt-3 whitespace-pre-line text-tinta">{datos.contenido.trim()}</p>
            {modo === 'version' && <p className="mt-3 text-sm text-pizarra">Motivo: {motivo}</p>}
          </article>
          <p className="text-xs text-pizarra">Al publicar, el servidor generará el código de verificación y la huella SHA-256. Un comunicado publicado no puede editarse: solo retirarse o reemplazarse por una nueva versión.</p>
          {error && <MensajeError>{error}</MensajeError>}
          <div className="flex flex-wrap gap-2">
            <button onClick={() => setVistaPrevia(false)} disabled={enviando} className="flex items-center gap-2 rounded-lg border border-pizarra/30 bg-white px-4 py-2.5 text-sm font-semibold text-pizarra">
              <Pencil className="h-4 w-4" aria-hidden="true" /> Seguir editando
            </button>
            {modo !== 'version' && (
              <button onClick={() => void guardar(false)} disabled={enviando} className="flex items-center gap-2 rounded-lg border border-marino bg-white px-4 py-2.5 text-sm font-semibold text-marino">
                <Save className="h-4 w-4" aria-hidden="true" /> Guardar borrador
              </button>
            )}
            {modo !== 'editar' && (
              <button onClick={() => void guardar(true)} disabled={enviando} className="flex items-center gap-2 rounded-lg bg-turquesa px-4 py-2.5 text-sm font-semibold text-white hover:bg-turquesa-700 disabled:opacity-60">
                {enviando ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />}
                {modo === 'version' ? 'Publicar nueva versión' : 'Publicar ahora'}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
