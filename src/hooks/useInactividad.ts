import { useCallback, useEffect, useRef, useState } from 'react';

const CLAVE = 'ms-ultima-actividad';
const EVENTOS = ['pointerdown', 'keydown', 'scroll', 'touchstart', 'mousemove'] as const;

function leerCompartida(): number {
  try {
    return Number(localStorage.getItem(CLAVE)) || 0;
  } catch {
    return 0;
  }
}

function escribirCompartida(t: number) {
  try {
    localStorage.setItem(CLAVE, String(t));
  } catch {
    /* sin almacenamiento: se usa solo la actividad de esta pestaña */
  }
}

interface Opciones {
  /** Minutos sin actividad antes de cerrar la sesión. */
  limiteMin: number;
  /** Minutos antes del límite en que se muestra el aviso. */
  avisoMin: number;
  onExpirar: () => void;
  /** Intervalo de comprobación (ms); configurable para las pruebas. */
  intervaloMs?: number;
}

/**
 * Cierra la sesión tras un periodo sin actividad (control de sesiones).
 * La última actividad se comparte entre pestañas mediante localStorage, de
 * modo que trabajar en una pestaña mantiene abiertas las demás.
 */
export function useInactividad({ limiteMin, avisoMin, onExpirar, intervaloMs = 15_000 }: Opciones) {
  const ultima = useRef(Date.now());
  const ultimaEscritura = useRef(0);
  const expirado = useRef(false);
  const onExpirarRef = useRef(onExpirar);
  onExpirarRef.current = onExpirar;
  const [segundosRestantes, setSegundosRestantes] = useState<number | null>(null);

  const registrarActividad = useCallback(() => {
    const ahora = Date.now();
    ultima.current = ahora;
    if (ahora - ultimaEscritura.current > 5_000) {
      ultimaEscritura.current = ahora;
      escribirCompartida(ahora);
    }
  }, []);

  useEffect(() => {
    registrarActividad();
    const opciones = { passive: true } as const;
    EVENTOS.forEach((e) => window.addEventListener(e, registrarActividad, opciones));

    const limiteMs = limiteMin * 60_000;
    const avisoMs = avisoMin * 60_000;
    const revisar = () => {
      if (expirado.current) return;
      const referencia = Math.max(ultima.current, leerCompartida());
      const restante = limiteMs - (Date.now() - referencia);
      if (restante <= 0) {
        expirado.current = true;
        setSegundosRestantes(null);
        onExpirarRef.current();
      } else if (restante <= avisoMs) {
        setSegundosRestantes(Math.ceil(restante / 1000));
      } else {
        setSegundosRestantes(null);
      }
    };
    const id = window.setInterval(revisar, intervaloMs);
    return () => {
      window.clearInterval(id);
      EVENTOS.forEach((e) => window.removeEventListener(e, registrarActividad));
    };
  }, [limiteMin, avisoMin, intervaloMs, registrarActividad]);

  const seguirConectado = useCallback(() => {
    ultimaEscritura.current = 0;
    registrarActividad();
    setSegundosRestantes(null);
  }, [registrarActividad]);

  return { segundosRestantes, seguirConectado };
}
