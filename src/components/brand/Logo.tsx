interface LogoMarkProps {
  className?: string;
  /** Texto alternativo; si es vacío, el logotipo se considera decorativo. */
  title?: string;
}

/**
 * Isotipo de MunicipioSeguro: escudo de seguridad que contiene un edificio
 * municipal (frontón y columnas) y un símbolo de verificación.
 * SVG en línea: sin solicitudes de red adicionales.
 */
export function LogoMark({ className = 'h-10 w-10', title = 'MunicipioSeguro' }: LogoMarkProps) {
  const decorative = title === '';
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      role={decorative ? undefined : 'img'}
      aria-hidden={decorative ? true : undefined}
      aria-label={decorative ? undefined : title}
    >
      <path d="M32 4 8 13v17c0 15 10.2 25.7 24 30 13.8-4.3 24-15 24-30V13L32 4Z" fill="#253D61" />
      <path
        d="M32 9.5 13 16.6V30c0 12 8 20.8 19 24.6C43 50.8 51 42 51 30V16.6L32 9.5Z"
        fill="#168A88"
      />
      <path d="M20 26 32 19l12 7H20Z" fill="#fff" />
      <path d="M22 28h3v11h-3zM30.5 28h3v11h-3zM39 28h3v11h-3z" fill="#fff" opacity=".55" />
      <path d="M19 40h26v3H19z" fill="#fff" />
      <path
        d="m24.5 33.5 5.2 5.2L41 27.4"
        fill="none"
        stroke="#fff"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface LogoProps {
  variant?: 'oscuro' | 'claro';
  showSlogan?: boolean;
}

/** Logotipo completo: isotipo + nombre (+ eslogan opcional). */
export function Logo({ variant = 'oscuro', showSlogan = false }: LogoProps) {
  const nameColor = variant === 'oscuro' ? 'text-marino' : 'text-white';
  const sloganColor = variant === 'oscuro' ? 'text-pizarra' : 'text-niebla';
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark className="h-9 w-9 shrink-0" title="" />
      <span className="flex flex-col leading-tight">
        <span className={`text-lg font-bold tracking-tight ${nameColor}`}>
          Municipio<span className={variant === 'oscuro' ? 'text-turquesa' : 'text-turquesa-claro'}>Seguro</span>
        </span>
        {showSlogan && <span className={`text-xs ${sloganColor}`}>Verifica antes de confiar</span>}
      </span>
    </span>
  );
}
