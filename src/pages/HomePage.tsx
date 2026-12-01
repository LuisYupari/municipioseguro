import { Database, ShieldCheck, TriangleAlert } from 'lucide-react';
import { LogoMark } from '@/components/brand/Logo';
import { supabaseConfigError } from '@/lib/supabase';

/**
 * Página de inicio — versión de la Fase 1 (inicialización).
 * La sección de verificación, comunicados recientes y recomendaciones
 * se implementan en las Fases 3 y 5.
 */
export function HomePage() {
  const conectado = supabaseConfigError === null;

  return (
    <div className="bg-gradient-to-b from-niebla-50 to-white">
      <section className="mx-auto max-w-6xl px-4 py-12 sm:py-16">
        <div className="flex flex-col items-start gap-6 sm:flex-row sm:items-center">
          <LogoMark className="h-16 w-16 sm:h-20 sm:w-20" title="" />
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-marino sm:text-4xl">
              MunicipioSeguro
            </h1>
            <p className="mt-1 text-lg font-medium text-turquesa">Verifica antes de confiar</p>
          </div>
        </div>
        <p className="mt-6 max-w-2xl text-base text-pizarra sm:text-lg">
          Contrasta los mensajes que recibes por SMS, WhatsApp o redes sociales con el registro
          oficial de comunicados de tu municipalidad.
        </p>

        <div
          className={`mt-8 flex max-w-2xl items-start gap-3 rounded-xl border p-4 text-sm ${
            conectado
              ? 'border-ok/30 bg-ok-bg text-ok'
              : 'border-aviso/30 bg-aviso-bg text-aviso'
          }`}
          role="status"
        >
          {conectado ? (
            <Database className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          ) : (
            <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          )}
          <div>
            <p className="font-semibold">
              {conectado
                ? 'Configuración de Supabase detectada.'
                : 'La base de datos todavía no está configurada.'}
            </p>
            <p className="mt-1 text-tinta/80">
              {conectado
                ? 'El portal ciudadano y el motor de verificación se habilitarán en las siguientes fases.'
                : 'Esta instalación aún no tiene las variables VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY. Consulta el archivo .env.example.'}
            </p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-16">
        <div className="flex items-start gap-3 rounded-xl border border-niebla bg-white p-5">
          <ShieldCheck className="mt-0.5 h-6 w-6 shrink-0 text-turquesa" aria-hidden="true" />
          <div className="text-sm text-pizarra">
            <h2 className="text-base font-semibold text-marino">Recuerda</h2>
            <p className="mt-1">
              Ninguna municipalidad te pedirá contraseñas, claves de tarjeta ni pagos a cuentas
              personales por mensajes. Ante la duda, confirma por los canales oficiales.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
