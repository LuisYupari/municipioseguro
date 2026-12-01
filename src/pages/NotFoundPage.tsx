import { Link } from 'react-router';
import { SearchX } from 'lucide-react';

export function NotFoundPage() {
  return (
    <section className="mx-auto max-w-xl px-4 py-20 text-center">
      <SearchX className="mx-auto h-12 w-12 text-acero" aria-hidden="true" />
      <h1 className="mt-4 text-2xl font-bold text-marino">Página no encontrada</h1>
      <p className="mt-2 text-pizarra">
        La dirección que ingresaste no existe en MunicipioSeguro. Verifica que esté bien escrita.
      </p>
      <Link
        to="/"
        className="mt-6 inline-flex rounded-lg bg-marino px-4 py-2.5 text-sm font-semibold text-white hover:bg-marino-700"
      >
        Volver al inicio
      </Link>
    </section>
  );
}
