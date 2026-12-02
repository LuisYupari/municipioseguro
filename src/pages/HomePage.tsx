import { Link } from 'react-router';
import { ArrowRight, ClipboardPaste, KeyRound, Link2Off, ShieldCheck, Wallet, UserX } from 'lucide-react';
import { LogoMark } from '@/components/brand/Logo';
import { TarjetaComunicado } from '@/components/comunicados/TarjetaComunicado';
import { Cargando, Contenedor, MensajeError } from '@/components/ui/Estado';
import { Verificador } from '@/features/verificacion/Verificador';
import { useAsync } from '@/hooks/useAsync';
import { listarComunicados } from '@/services/comunicados';

const pasos = [
  { icono: KeyRound, titulo: '1. Copia el código', texto: 'Los comunicados oficiales incluyen un código MS-XXXX-XXXX-XXXX o un QR.' },
  { icono: ClipboardPaste, titulo: '2. Pega el mensaje', texto: 'Opcionalmente pega el texto que recibiste para compararlo.' },
  { icono: ShieldCheck, titulo: '3. Revisa el resultado', texto: 'Te diremos si existe, si sigue vigente y si el texto fue modificado.' },
];

const consejos = [
  { icono: Wallet, texto: 'La municipalidad no pide depósitos a cuentas personales ni pagos por WhatsApp.' },
  { icono: Link2Off, texto: 'No abras enlaces acortados o desconocidos que te piden pagar “multas”.' },
  { icono: UserX, texto: 'Nunca compartas claves, códigos SMS ni datos de tu tarjeta.' },
];

export function HomePage() {
  const recientes = useAsync(() => listarComunicados({ vigencia: 'vigentes' }, 0).then((r) => r.datos.slice(0, 6)), []);

  return (
    <>
      <section className="bg-gradient-to-b from-niebla to-white">
        <Contenedor className="grid gap-8 py-10 sm:py-14 lg:grid-cols-2 lg:items-start">
          <div>
            <div className="flex items-center gap-3">
              <LogoMark className="h-12 w-12" title="" />
              <p className="text-sm font-semibold uppercase tracking-widest text-turquesa">Verifica antes de confiar</p>
            </div>
            <h1 className="mt-4 text-3xl font-bold leading-tight tracking-tight text-marino sm:text-4xl">
              ¿Recibiste un mensaje de tu municipalidad? Compruébalo aquí.
            </h1>
            <p className="mt-4 text-base text-pizarra sm:text-lg">
              Contrasta los comunicados que llegan por SMS, WhatsApp o Facebook con el registro oficial publicado por
              funcionarios autorizados. Gratis y sin registrarte.
            </p>
            <ol className="mt-6 space-y-3">
              {pasos.map(({ icono: Icono, titulo, texto }) => (
                <li key={titulo} className="flex gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-turquesa ring-1 ring-niebla">
                    <Icono className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block text-sm font-semibold text-marino">{titulo}</span>
                    <span className="block text-sm text-pizarra">{texto}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>
          <div id="verificar">
            <Verificador />
          </div>
        </Contenedor>
      </section>

      <section className="py-10">
        <Contenedor>
          <div className="flex items-end justify-between gap-4">
            <h2 className="text-xl font-bold text-marino">Comunicados oficiales vigentes</h2>
            <Link to="/registro" className="flex items-center gap-1 text-sm font-semibold text-acero hover:underline">
              Ver todos <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          {recientes.cargando && <Cargando />}
          {recientes.error && (
            <div className="mt-4">
              <MensajeError>{recientes.error}</MensajeError>
            </div>
          )}
          {recientes.datos && (
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {recientes.datos.map((c) => (
                <TarjetaComunicado key={c.id_comunicado} c={c} />
              ))}
            </div>
          )}
        </Contenedor>
      </section>

      <section className="bg-niebla-50 py-10">
        <Contenedor>
          <h2 className="text-xl font-bold text-marino">Recomendaciones de seguridad</h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-3">
            {consejos.map(({ icono: Icono, texto }) => (
              <li key={texto} className="flex gap-3 rounded-xl border border-niebla bg-white p-4 text-sm text-tinta">
                <Icono className="h-5 w-5 shrink-0 text-peligro" aria-hidden="true" />
                {texto}
              </li>
            ))}
          </ul>
          <Link
            to="/prevencion"
            className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-acero hover:underline"
          >
            Ir al Centro de prevención del phishing <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Contenedor>
      </section>
    </>
  );
}
