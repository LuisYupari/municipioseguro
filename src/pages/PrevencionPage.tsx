import { Link } from 'react-router';
import { BadgeCheck, Building2, CreditCard, IdCard, Link2Off, MessageSquareWarning, type LucideIcon } from 'lucide-react';
import { Contenedor } from '@/components/ui/Estado';

interface Tema {
  icono: LucideIcon;
  titulo: string;
  senales: string[];
  accion: string;
}

const temas: Tema[] = [
  {
    icono: MessageSquareWarning,
    titulo: 'Mensajes fraudulentos',
    senales: [
      'Urgencia o amenazas: “último día”, “su cuenta será bloqueada”, “multa inmediata”.',
      'Faltas de ortografía, saludos genéricos o remitentes desconocidos.',
      'Premios, bonos o devoluciones que no solicitaste.',
    ],
    accion: 'Tómate un momento. Verifica el código del comunicado en MunicipioSeguro antes de responder.',
  },
  {
    icono: Link2Off,
    titulo: 'Enlaces sospechosos',
    senales: [
      'Enlaces acortados (bit.ly, etc.) o dominios parecidos al oficial con letras cambiadas.',
      'Páginas que imitan el logo municipal y piden iniciar sesión o pagar.',
      'Archivos adjuntos (.apk, .zip) enviados por chat.',
    ],
    accion: 'No abras el enlace. Escribe tú mismo la dirección oficial o busca el comunicado en el registro.',
  },
  {
    icono: Building2,
    titulo: 'Suplantación de identidad institucional',
    senales: [
      'Perfiles de Facebook o números de WhatsApp que usan el nombre de la municipalidad sin ser oficiales.',
      'Supuestos funcionarios que te contactan por iniciativa propia.',
    ],
    accion: 'Confirma por el teléfono oficial publicado en el comunicado o acudiendo a la municipalidad.',
  },
  {
    icono: CreditCard,
    titulo: 'Solicitudes falsas de pagos',
    senales: [
      'Piden depositar a cuentas de personas naturales o pagar por Yape/Plin a un número particular.',
      'Montos de multas o tributos que no conocías.',
    ],
    accion: 'Los pagos municipales se realizan en caja municipal o canales oficiales. Nunca a cuentas personales.',
  },
  {
    icono: IdCard,
    titulo: 'Solicitudes de datos personales',
    senales: [
      'Te piden contraseñas, claves de tarjeta, códigos que llegan por SMS o fotos de tu DNI.',
      'Formularios “para actualizar datos” enviados por chat.',
    ],
    accion: 'Ninguna municipalidad necesita tus claves. No compartas códigos de verificación con nadie.',
  },
  {
    icono: BadgeCheck,
    titulo: 'Verificación mediante canales oficiales',
    senales: [
      'El comunicado tiene un código MS-XXXX-XXXX-XXXX o un QR que lleva a esta plataforma.',
      'El texto coincide exactamente con el registro oficial.',
    ],
    accion: 'Usa el verificador: si hay discrepancia o no está registrado, confirma antes de actuar.',
  },
];

export function PrevencionPage() {
  return (
    <Contenedor className="py-8">
      <h1 className="text-2xl font-bold text-marino">Centro de prevención del phishing</h1>
      <p className="mt-2 max-w-3xl text-pizarra">
        El <strong>phishing</strong> es un engaño en el que alguien se hace pasar por una institución para robar dinero o
        datos personales. Estas recomendaciones te ayudan a reconocerlo.
      </p>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {temas.map(({ icono: Icono, titulo, senales, accion }) => (
          <section key={titulo} className="rounded-xl border border-niebla bg-white p-5">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-marino">
              <Icono className="h-5 w-5 text-turquesa" aria-hidden="true" /> {titulo}
            </h2>
            <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-pizarra">Señales de alerta</p>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-tinta">
              {senales.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
            <p className="mt-3 rounded-lg bg-ok-bg p-3 text-sm text-ok">
              <strong>Qué hacer:</strong> {accion}
            </p>
          </section>
        ))}
      </div>

      <div className="mt-8 rounded-xl border border-aviso/30 bg-aviso-bg p-5 text-sm text-tinta">
        <p className="font-semibold text-aviso">Importante</p>
        <p className="mt-1">
          Que un mensaje no aparezca en el registro no demuestra que sea fraudulento, y un código válido no garantiza que
          el texto recibido no haya sido modificado. Por eso te recomendamos comparar el texto completo.
        </p>
        <Link to="/verificar" className="mt-3 inline-block font-semibold text-acero underline">
          Verificar un comunicado ahora
        </Link>
      </div>
    </Contenedor>
  );
}
