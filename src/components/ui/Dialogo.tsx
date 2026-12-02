import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { TriangleAlert } from 'lucide-react';

interface OpcionesConfirmacion {
  titulo: string;
  mensaje: ReactNode;
  textoConfirmar?: string;
  textoCancelar?: string;
  /** Acción destructiva o irreversible: botón rojo. */
  peligro?: boolean;
}

interface PropsDialogo extends OpcionesConfirmacion {
  abierto: boolean;
  onConfirmar: () => void;
  onCancelar: () => void;
}

/**
 * Diálogo modal accesible basado en <dialog> nativo:
 * - showModal() bloquea el resto de la página y atrapa el foco.
 * - Esc cancela. El foco inicial va al botón "Cancelar" (opción segura).
 * - aria-labelledby / aria-describedby anuncian título y mensaje.
 */
export function DialogoConfirmacion({
  abierto,
  titulo,
  mensaje,
  textoConfirmar = 'Confirmar',
  textoCancelar = 'Cancelar',
  peligro = false,
  onConfirmar,
  onCancelar,
}: PropsDialogo) {
  const ref = useRef<HTMLDialogElement>(null);
  const cancelarRef = useRef<HTMLButtonElement>(null);
  const idTitulo = useId();
  const idMensaje = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (abierto && !d.open) {
      if (typeof d.showModal === 'function') d.showModal();
      else d.setAttribute('open', '');
      cancelarRef.current?.focus();
    } else if (!abierto && d.open) {
      if (typeof d.close === 'function') d.close();
      else d.removeAttribute('open');
    }
  }, [abierto]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={idTitulo}
      aria-describedby={idMensaje}
      onCancel={(e) => {
        e.preventDefault();
        onCancelar();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-niebla bg-white p-0 text-tinta shadow-xl backdrop:bg-marino-900/50"
    >
      <div className="p-5">
        <h2 id={idTitulo} className="flex items-center gap-2 text-lg font-bold text-marino">
          {peligro && <TriangleAlert className="h-5 w-5 shrink-0 text-peligro" aria-hidden="true" />}
          {titulo}
        </h2>
        <div id={idMensaje} className="mt-2 text-sm text-pizarra">
          {mensaje}
        </div>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button
            ref={cancelarRef}
            type="button"
            onClick={onCancelar}
            className="rounded-lg border border-pizarra/30 px-4 py-2 text-sm font-semibold text-pizarra hover:text-marino"
          >
            {textoCancelar}
          </button>
          <button
            type="button"
            onClick={onConfirmar}
            className={`rounded-lg px-4 py-2 text-sm font-semibold text-white ${peligro ? 'bg-peligro hover:bg-peligro/90' : 'bg-marino hover:bg-marino-700'}`}
          >
            {textoConfirmar}
          </button>
        </div>
      </div>
    </dialog>
  );
}

/**
 * Hook para pedir confirmación con una promesa:
 *   const { confirmar, dialogo } = useConfirmacion();
 *   if (await confirmar({ titulo, mensaje })) { ... }
 * Renderiza `dialogo` una vez en el componente.
 */
export function useConfirmacion() {
  const [opciones, setOpciones] = useState<OpcionesConfirmacion | null>(null);
  const resolver = useRef<((v: boolean) => void) | null>(null);

  const confirmar = useCallback((o: OpcionesConfirmacion) => {
    setOpciones(o);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const cerrar = (valor: boolean) => {
    resolver.current?.(valor);
    resolver.current = null;
    setOpciones(null);
  };

  const dialogo = (
    <DialogoConfirmacion
      abierto={opciones !== null}
      titulo={opciones?.titulo ?? ''}
      mensaje={opciones?.mensaje ?? ''}
      textoConfirmar={opciones?.textoConfirmar}
      textoCancelar={opciones?.textoCancelar}
      peligro={opciones?.peligro}
      onConfirmar={() => cerrar(true)}
      onCancelar={() => cerrar(false)}
    />
  );

  return { confirmar, dialogo };
}
