import { AlertCircle, Loader2 } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Vigencia } from '@/types/comunicado';

const estilosVigencia: Record<Vigencia, { texto: string; clase: string }> = {
  vigente: { texto: 'Vigente', clase: 'bg-ok-bg text-ok ring-ok/25' },
  vencido: { texto: 'Vencido', clase: 'bg-inactivo-bg text-inactivo ring-inactivo/25' },
  retirado: { texto: 'Retirado', clase: 'bg-peligro-bg text-peligro ring-peligro/25' },
  reemplazado: { texto: 'Reemplazado', clase: 'bg-aviso-bg text-aviso ring-aviso/25' },
  borrador: { texto: 'Borrador', clase: 'bg-niebla text-pizarra ring-pizarra/25' },
};

export function InsigniaVigencia({ vigencia }: { vigencia: Vigencia }) {
  const e = estilosVigencia[vigencia];
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ${e.clase}`}>
      {e.texto}
    </span>
  );
}

export function Cargando({ texto = 'Cargando…' }: { texto?: string }) {
  return (
    <p className="flex items-center gap-2 py-8 text-sm text-pizarra" role="status">
      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> {texto}
    </p>
  );
}

export function MensajeError({ children }: { children: ReactNode }) {
  return (
    <div role="alert" className="flex items-start gap-2 rounded-lg border border-peligro/30 bg-peligro-bg p-3 text-sm text-peligro">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}

export function Contenedor({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-6xl px-4 ${className}`}>{children}</div>;
}
