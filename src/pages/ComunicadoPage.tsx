import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, FileSearch, Landmark, Phone, Share2, TriangleAlert } from 'lucide-react';
import { Cargando, Contenedor, InsigniaVigencia, MensajeError } from '@/components/ui/Estado';
import { useAsync } from '@/hooks/useAsync';
import { CATEGORIAS, calcularVigencia, enlaceOficial, formatearFecha, normalizarCodigo } from '@/lib/formato';
import { obtenerComunicadoPorCodigo, obtenerVersionSiguiente } from '@/services/comunicados';

export function ComunicadoPage() {
  const { codigo: crudo = '' } = useParams();
  const codigo = normalizarCodigo(crudo);
  const { datos, cargando, error } = useAsync(async () => {
    if (!codigo) return null;
    const c = await obtenerComunicadoPorCodigo(codigo);
    const siguiente = c?.estado === 'reemplazado' ? await obtenerVersionSiguiente(c.id_comunicado) : null;
    return c ? { c, siguiente } : null;
  }, [codigo]);

  if (cargando) return <Contenedor className="py-8"><Cargando /></Contenedor>;
  if (error) return <Contenedor className="py-8"><MensajeError>{error}</MensajeError></Contenedor>;
  if (!datos) {
    return (
      <Contenedor className="max-w-2xl py-12">
        <div className="rounded-xl border-2 border-aviso/40 bg-aviso-bg p-5">
          <h1 className="text-lg font-bold uppercase text-aviso">Comunicado no registrado</h1>
          <p className="mt-2 text-sm text-tinta">
            No existe un comunicado público con el código <span className="font-mono">{crudo.slice(0, 40)}</span>. Esto no
            demuestra que un mensaje sea fraudulento; confirma la información por los canales oficiales de tu municipalidad.
          </p>
          <Link to="/registro" className="mt-3 inline-block text-sm font-semibold text-acero underline">
            Buscar en el registro oficial
          </Link>
        </div>
      </Contenedor>
    );
  }

  const { c, siguiente } = datos;
  const vigencia = calcularVigencia(c.estado, c.fecha_vencimiento);
  const url = enlaceOficial(c.codigo_verificacion);

  return (
    <Contenedor className="grid gap-6 py-8 lg:grid-cols-[1fr_300px]">
      <article className="rounded-2xl border border-niebla bg-white p-5 sm:p-7">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <InsigniaVigencia vigencia={vigencia} />
          <span className="rounded-full bg-niebla-50 px-2 py-0.5 text-pizarra">{CATEGORIAS[c.categoria]}</span>
          {c.municipalidad.es_demostracion && (
            <span className="rounded-full bg-marino px-2 py-0.5 font-semibold text-white">DEMO · ficticio</span>
          )}
        </div>
        <p className="mt-4 flex items-center gap-1.5 text-sm font-medium text-acero">
          <Landmark className="h-4 w-4" aria-hidden="true" /> {c.municipalidad.nombre}
        </p>
        <h1 className="mt-1 text-2xl font-bold leading-tight text-marino">{c.titulo}</h1>

        {vigencia !== 'vigente' && (
          <div role="alert" className="mt-4 flex gap-2 rounded-lg border border-inactivo/30 bg-inactivo-bg p-3 text-sm text-inactivo">
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>
              <p className="font-semibold">Este comunicado no está vigente ({vigencia}).</p>
              {c.motivo_estado && <p className="text-tinta">Motivo: {c.motivo_estado}</p>}
              {siguiente && (
                <p className="text-tinta">
                  Consulte la versión vigente:{' '}
                  <Link className="font-mono font-semibold underline" to={`/c/${siguiente}`}>
                    {siguiente}
                  </Link>
                </p>
              )}
            </div>
          </div>
        )}

        <p className="mt-5 whitespace-pre-line text-base leading-relaxed text-tinta">{c.contenido}</p>

        <dl className="mt-6 grid gap-3 border-t border-niebla pt-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-pizarra">Fecha de publicación</dt>
            <dd className="font-medium">{formatearFecha(c.fecha_publicacion)}</dd>
          </div>
          <div>
            <dt className="text-pizarra">Vigente hasta</dt>
            <dd className="font-medium">{c.fecha_vencimiento ? formatearFecha(c.fecha_vencimiento) : 'Sin fecha de vencimiento'}</dd>
          </div>
          <div>
            <dt className="text-pizarra">Código de verificación</dt>
            <dd className="font-mono font-semibold text-marino">{c.codigo_verificacion}</dd>
          </div>
          {c.municipalidad.telefono_oficial && (
            <div>
              <dt className="text-pizarra">Teléfono oficial</dt>
              <dd className="flex items-center gap-1 font-medium">
                <Phone className="h-3.5 w-3.5" aria-hidden="true" /> {c.municipalidad.telefono_oficial}
              </dd>
            </div>
          )}
          <div className="sm:col-span-2">
            <dt className="text-pizarra">Huella SHA-256 del contenido</dt>
            <dd className="break-all font-mono text-xs text-pizarra">{c.hash_sha256}</dd>
          </div>
        </dl>
      </article>

      <aside className="space-y-4">
        <div className="rounded-2xl border border-niebla bg-white p-5 text-center">
          <QRCodeSVG value={url} size={180} level="M" className="mx-auto" title={`Código QR de ${c.codigo_verificacion}`} />
          <p className="mt-2 text-xs text-pizarra">Escanéalo para abrir esta página oficial.</p>
          <BotonesCompartir url={url} titulo={c.titulo} />
        </div>
        <Link
          to={`/verificar?codigo=${encodeURIComponent(c.codigo_verificacion)}`}
          className="flex items-center justify-center gap-2 rounded-xl bg-turquesa px-4 py-3 text-sm font-semibold text-white hover:bg-turquesa-700"
        >
          <FileSearch className="h-4 w-4" aria-hidden="true" /> Comparar con un mensaje recibido
        </Link>
      </aside>
    </Contenedor>
  );
}

export function BotonesCompartir({ url, titulo }: { url: string; titulo: string }) {
  const [copiado, setCopiado] = useState(false);
  const [falloCopia, setFalloCopia] = useState(false);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(url);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      setFalloCopia(true);
    }
  }

  async function compartir() {
    try {
      await navigator.share({ title: titulo, text: `Comunicado oficial verificado: ${titulo}`, url });
    } catch {
      /* el usuario canceló */
    }
  }

  return (
    <div className="mt-4 space-y-2">
      <button onClick={copiar} className="flex w-full items-center justify-center gap-2 rounded-lg border border-marino px-3 py-2 text-sm font-semibold text-marino hover:bg-niebla">
        {copiado ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
        {copiado ? 'Enlace copiado' : 'Copiar enlace oficial'}
      </button>
      {typeof navigator !== 'undefined' && 'share' in navigator && (
        <button onClick={compartir} className="flex w-full items-center justify-center gap-2 rounded-lg bg-marino px-3 py-2 text-sm font-semibold text-white hover:bg-marino-700">
          <Share2 className="h-4 w-4" aria-hidden="true" /> Compartir
        </button>
      )}
      {falloCopia && <p className="break-all text-xs text-pizarra">Copia manualmente: {url}</p>}
    </div>
  );
}
