import { useRef, useState } from 'react';
import { QRCodeCanvas, QRCodeSVG } from 'qrcode.react';
import { Check, Copy, Download, Megaphone } from 'lucide-react';
import { enlaceOficial } from '@/lib/formato';
import { mensajeParaDifundir } from '@/lib/pieOficial';

interface Props {
  codigo: string;
  contenido: string;
  titulo: string;
}

/** Descarga un archivo generado en el navegador (sin servicios externos). */
function descargar(nombre: string, url: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/**
 * Herramientas de difusión para el funcionario: el texto oficial con su pie
 * (código + enlace), listo para WhatsApp/SMS, y el código QR descargable
 * para afiches o comunicados impresos.
 */
export function Difusion({ codigo, contenido, titulo }: Props) {
  const mensaje = mensajeParaDifundir(contenido, codigo);
  const url = enlaceOficial(codigo);
  const [copiado, setCopiado] = useState(false);
  const [falloCopia, setFalloCopia] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(mensaje);
      setCopiado(true);
      setFalloCopia(false);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      setFalloCopia(true);
    }
  }

  function descargarSvg() {
    if (!svgRef.current) return;
    const xml = new XMLSerializer().serializeToString(svgRef.current);
    const blob = new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n${xml}`], { type: 'image/svg+xml' });
    const href = URL.createObjectURL(blob);
    descargar(`qr-${codigo}.svg`, href);
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  }

  function descargarPng() {
    if (canvasRef.current) descargar(`qr-${codigo}.png`, canvasRef.current.toDataURL('image/png'));
  }

  const boton = 'flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold';

  return (
    <section className="space-y-4 rounded-2xl border border-niebla bg-white p-5" aria-labelledby="titulo-difusion">
      <h2 id="titulo-difusion" className="flex items-center gap-2 text-base font-bold text-marino">
        <Megaphone className="h-5 w-5 text-turquesa" aria-hidden="true" /> Difusión oficial
      </h2>

      <div>
        <label htmlFor="mensaje-difusion" className="text-sm font-semibold text-marino">
          Mensaje para WhatsApp, SMS o redes
        </label>
        <textarea
          id="mensaje-difusion"
          readOnly
          value={mensaje}
          rows={7}
          className="mt-1 w-full resize-y rounded-lg border border-pizarra/30 bg-niebla-50 px-3 py-2 text-sm"
          onFocus={(e) => e.currentTarget.select()}
        />
        <p className="mt-1 text-xs text-pizarra">
          Incluye el código y el enlace oficial al final. Si el ciudadano pega el mensaje completo, el verificador reconoce
          este pie; cualquier otro texto o enlace añadido se detecta como discrepancia.
        </p>
        <button onClick={copiar} className={`${boton} mt-2 w-full bg-marino text-white hover:bg-marino-700`}>
          {copiado ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
          {copiado ? 'Mensaje copiado' : 'Copiar mensaje oficial'}
        </button>
        {falloCopia && <p className="mt-1 text-xs text-peligro">No se pudo copiar automáticamente: selecciona el texto y cópialo.</p>}
      </div>

      <div className="border-t border-niebla pt-4 text-center">
        <QRCodeSVG ref={svgRef} value={url} size={170} level="M" marginSize={2} title={`Código QR de ${codigo}`} className="mx-auto" />
        {/* Versión de alta resolución solo para la descarga en PNG */}
        <QRCodeCanvas ref={canvasRef} value={url} size={1024} level="M" marginSize={4} className="hidden" aria-hidden="true" />
        <p className="mt-2 break-all text-xs text-pizarra">{url}</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button onClick={descargarPng} className={`${boton} border border-marino text-marino hover:bg-niebla`} aria-label={`Descargar QR de ${titulo} en PNG`}>
            <Download className="h-4 w-4" aria-hidden="true" /> PNG
          </button>
          <button onClick={descargarSvg} className={`${boton} border border-marino text-marino hover:bg-niebla`} aria-label={`Descargar QR de ${titulo} en SVG`}>
            <Download className="h-4 w-4" aria-hidden="true" /> SVG
          </button>
        </div>
        <p className="mt-1 text-xs text-pizarra">PNG para documentos; SVG para imprimir afiches sin pérdida de calidad.</p>
      </div>
    </section>
  );
}
