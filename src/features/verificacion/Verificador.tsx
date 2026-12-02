import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { KeyRound, Loader2, ScanSearch, TextSearch } from 'lucide-react';
import { LIMITE_CONTENIDO, normalizarCodigo } from '@/lib/formato';
import { extraerCodigo } from '@/lib/pieOficial';
import { buscarPorContenido, verificarComunicado } from '@/services/comunicados';
import type { RespuestaBusquedaContenido, RespuestaVerificacion } from '@/types/comunicado';
import { ResultadoVerificacion } from './ResultadoVerificacion';
import { ResultadoBusqueda } from './ResultadoBusqueda';

type Modo = 'codigo' | 'texto';

interface Props {
  codigoInicial?: string;
  /** Verifica automáticamente al cargar si hay código inicial (enlaces y QR). */
  autoVerificar?: boolean;
}

export function Verificador({ codigoInicial = '', autoVerificar = false }: Props) {
  const [modo, setModo] = useState<Modo>('codigo');
  const [codigo, setCodigo] = useState(codigoInicial);
  const [contenido, setContenido] = useState('');
  const [errorCampo, setErrorCampo] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [resultado, setResultado] = useState<RespuestaVerificacion | null>(null);
  const [busqueda, setBusqueda] = useState<RespuestaBusquedaContenido | null>(null);
  const [codigoDetectado, setCodigoDetectado] = useState<string | null>(null);
  const yaAuto = useRef(false);
  // IDs únicos: el verificador puede aparecer en varias páginas y no debe
  // chocar con otros elementos (p. ej. <main id="contenido">).
  const idCodigo = useId();
  const idTexto = useId();

  async function ejecutar(cod: string, texto: string, m: Modo) {
    setErrorCampo(null);
    setResultado(null);
    setBusqueda(null);
    setCodigoDetectado(null);
    if (texto.length > LIMITE_CONTENIDO) {
      setErrorCampo(`El texto no puede superar los ${LIMITE_CONTENIDO.toLocaleString('es-PE')} caracteres.`);
      return;
    }
    // Si el mensaje pegado trae un código (p. ej. el pie oficial de WhatsApp) y no se
    // escribió ninguno, se usa ese código para verificar el mensaje completo.
    const enTexto = extraerCodigo(texto);
    if ((m === 'texto' || !cod.trim()) && enTexto) {
      setCodigoDetectado(enTexto);
      setCargando(true);
      setResultado(await verificarComunicado(enTexto, texto));
      setCargando(false);
      return;
    }
    if (m === 'codigo') {
      const normal = normalizarCodigo(cod);
      if (!normal) {
        setErrorCampo('Ingresa un código válido con el formato MS-XXXX-XXXX-XXXX.');
        return;
      }
      setCargando(true);
      setResultado(await verificarComunicado(normal, texto));
    } else {
      if (!texto.trim()) {
        setErrorCampo('Pega el texto del mensaje que recibiste.');
        return;
      }
      setCargando(true);
      setBusqueda(await buscarPorContenido(texto));
    }
    setCargando(false);
  }

  useEffect(() => {
    if (autoVerificar && codigoInicial && !yaAuto.current) {
      yaAuto.current = true;
      void ejecutar(codigoInicial, '', 'codigo');
    }
  }, [autoVerificar, codigoInicial]);

  function enviar(e: FormEvent) {
    e.preventDefault();
    void ejecutar(codigo, contenido, modo);
  }

  const tab = (m: Modo, etiqueta: string, Icono: typeof KeyRound) => (
    <button
      type="button"
      role="tab"
      aria-selected={modo === m}
      onClick={() => {
        setModo(m);
        setErrorCampo(null);
      }}
      className={`flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition ${
        modo === m ? 'bg-white text-marino shadow-sm' : 'text-pizarra hover:text-marino'
      }`}
    >
      <Icono className="h-4 w-4" aria-hidden="true" /> {etiqueta}
    </button>
  );

  return (
    <div className="space-y-4">
      <form onSubmit={enviar} noValidate className="rounded-2xl border border-niebla bg-white p-4 shadow-sm sm:p-6">
        <div role="tablist" aria-label="Forma de verificación" className="mb-4 flex gap-1 rounded-xl bg-niebla p-1">
          {tab('codigo', 'Tengo un código', KeyRound)}
          {tab('texto', 'Solo tengo el texto', TextSearch)}
        </div>

        {modo === 'codigo' && (
          <div className="mb-4">
            <label htmlFor={idCodigo} className="block text-sm font-semibold text-marino">
              Código de verificación
            </label>
            <input
              id={idCodigo}
              value={codigo}
              onChange={(e) => setCodigo(e.target.value)}
              placeholder="MS-XXXX-XXXX-XXXX"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={40}
              className="mt-1 w-full rounded-lg border border-pizarra/30 px-3 py-3 font-mono text-base uppercase tracking-wider focus:border-turquesa"
            />
            <p className="mt-1 text-xs text-pizarra">Aparece al final del mensaje oficial o en el código QR.</p>
          </div>
        )}

        <div>
          <label htmlFor={idTexto} className="block text-sm font-semibold text-marino">
            {modo === 'codigo' ? 'Texto del mensaje recibido (opcional)' : 'Texto del mensaje recibido'}
          </label>
          <textarea
            id={idTexto}
            value={contenido}
            onChange={(e) => setContenido(e.target.value)}
            rows={modo === 'codigo' ? 4 : 6}
            maxLength={LIMITE_CONTENIDO + 1}
            placeholder="Pega aquí el mensaje que recibiste por WhatsApp, SMS o redes sociales…"
            className="mt-1 w-full rounded-lg border border-pizarra/30 px-3 py-2 text-base focus:border-turquesa"
          />
          <p className="mt-1 text-xs text-pizarra">
            {modo === 'codigo'
              ? 'Si lo pegas, compararemos el texto con el original para detectar modificaciones.'
              : 'Si el mensaje trae un código MS-XXXX-XXXX-XXXX lo verificaremos con él; si no, buscaremos un comunicado con exactamente el mismo texto.'}{' '}
            No guardamos el texto que pegas.
          </p>
        </div>

        {errorCampo && (
          <p role="alert" className="mt-3 text-sm font-medium text-peligro">
            {errorCampo}
          </p>
        )}

        <button
          type="submit"
          disabled={cargando}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-turquesa px-4 py-3 text-base font-semibold text-white hover:bg-turquesa-700 disabled:opacity-60"
        >
          {cargando ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <ScanSearch className="h-5 w-5" aria-hidden="true" />}
          {cargando ? 'Verificando…' : modo === 'codigo' ? 'Verificar comunicado' : 'Buscar en el registro'}
        </button>
      </form>

      {codigoDetectado && resultado && (
        <p role="status" className="rounded-lg bg-niebla-50 px-3 py-2 text-sm text-marino">
          Encontramos el código <span className="font-mono font-semibold">{codigoDetectado}</span> en el mensaje y lo verificamos con él.
        </p>
      )}
      {resultado && <ResultadoVerificacion respuesta={resultado} />}
      {busqueda && <ResultadoBusqueda respuesta={busqueda} />}
    </div>
  );
}
