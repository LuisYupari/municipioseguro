import { useSearchParams } from 'react-router';
import { Contenedor } from '@/components/ui/Estado';
import { Verificador } from '@/features/verificacion/Verificador';

/** /verificar?codigo=MS-... — destino de los enlaces de comparación. */
export function VerificarPage() {
  const [params] = useSearchParams();
  const codigo = (params.get('codigo') ?? '').slice(0, 40);
  return (
    <Contenedor className="max-w-2xl py-8">
      <h1 className="text-2xl font-bold text-marino">Verificar un comunicado</h1>
      <p className="mt-1 mb-6 text-sm text-pizarra">
        Ingresa el código y, si lo tienes, pega el texto que recibiste para detectar modificaciones.
      </p>
      <Verificador key={codigo} codigoInicial={codigo} autoVerificar={Boolean(codigo)} />
    </Contenedor>
  );
}
