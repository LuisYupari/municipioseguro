import { Link } from 'react-router';
import { CalendarDays, Landmark } from 'lucide-react';
import { InsigniaVigencia } from '@/components/ui/Estado';
import { CATEGORIAS, calcularVigencia, formatearFecha } from '@/lib/formato';
import type { ComunicadoPublico } from '@/types/comunicado';

export function TarjetaComunicado({ c }: { c: ComunicadoPublico }) {
  const vigencia = calcularVigencia(c.estado, c.fecha_vencimiento);
  return (
    <article className="flex h-full flex-col rounded-xl border border-niebla bg-white p-4 transition hover:border-acero/50 hover:shadow-sm">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <InsigniaVigencia vigencia={vigencia} />
        <span className="rounded-full bg-niebla-50 px-2 py-0.5 text-pizarra">{CATEGORIAS[c.categoria]}</span>
      </div>
      <h3 className="mt-3 text-base font-semibold leading-snug text-marino">
        <Link to={`/c/${c.codigo_verificacion}`} className="hover:underline">
          {c.titulo}
        </Link>
      </h3>
      <p className="mt-2 line-clamp-3 text-sm text-pizarra">{c.contenido}</p>
      <div className="mt-auto space-y-1 pt-4 text-xs text-pizarra">
        <p className="flex items-center gap-1.5">
          <Landmark className="h-3.5 w-3.5" aria-hidden="true" /> {c.municipalidad?.nombre}
        </p>
        <p className="flex items-center gap-1.5">
          <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" /> {formatearFecha(c.fecha_publicacion)}
        </p>
        <p className="font-mono text-[0.7rem] text-acero">{c.codigo_verificacion}</p>
      </div>
    </article>
  );
}
