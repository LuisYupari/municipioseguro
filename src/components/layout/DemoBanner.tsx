import { FlaskConical } from 'lucide-react';

/** Aviso permanente: los datos y la municipalidad son ficticios. */
export function DemoBanner() {
  return (
    <div className="bg-marino text-white">
      <p className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-1.5 text-xs">
        <FlaskConical className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          <strong className="font-semibold">Entorno de demostración académica.</strong> Los datos y
          la municipalidad son ficticios.
        </span>
      </p>
    </div>
  );
}
