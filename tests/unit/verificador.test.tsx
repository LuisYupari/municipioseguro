import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Verificador } from '@/features/verificacion/Verificador';
import { ResultadoVerificacion } from '@/features/verificacion/ResultadoVerificacion';
import { normalizarCodigo } from '@/lib/formato';
import * as servicio from '@/services/comunicados';
import type { ComunicadoPublico, RespuestaVerificacion } from '@/types/comunicado';

vi.mock('@/services/comunicados', () => ({
  verificarComunicado: vi.fn(),
  buscarPorContenido: vi.fn(),
}));

const comunicado: ComunicadoPublico = {
  id_comunicado: '1',
  codigo_verificacion: 'MS-GRKD-KJZ0-ABNM',
  titulo: 'Descuento de arbitrios',
  contenido: 'Texto oficial <script>alert(1)</script>',
  categoria: 'tributos',
  hash_sha256: 'a'.repeat(64),
  fecha_publicacion: '2026-11-27T10:00:00Z',
  fecha_vencimiento: null,
  estado: 'publicado',
  motivo_estado: null,
  id_comunicado_anterior: null,
  vigencia: 'vigente',
  municipalidad: { nombre: 'Municipalidad Demo', distrito: 'Demo', es_demostracion: true, sitio_web_oficial: null, telefono_oficial: null },
};

const pintar = (r: RespuestaVerificacion) =>
  render(
    <MemoryRouter>
      <ResultadoVerificacion respuesta={r} />
    </MemoryRouter>,
  );

describe('Resultados de verificación (HU-04)', () => {
  it.each([
    ['REGISTRO_OFICIAL_ENCONTRADO', /Registro oficial encontrado/],
    ['COMUNICADO_VERIFICADO', /Comunicado verificado/],
    ['COMUNICADO_NO_REGISTRADO', /Comunicado no registrado/],
    ['DISCREPANCIA_DETECTADA', /Discrepancia detectada/],
    ['COMUNICADO_NO_VIGENTE', /Comunicado no vigente/],
    ['ERROR_VERIFICACION', /Error de verificación/],
  ] as const)('%s tiene una presentación diferenciada', (resultado, titulo) => {
    pintar({ resultado, comunicado: resultado === 'COMUNICADO_NO_REGISTRADO' ? undefined : comunicado });
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(titulo);
  });

  it('“no registrado” no califica el mensaje como fraude', () => {
    pintar({ resultado: 'COMUNICADO_NO_REGISTRADO' });
    expect(screen.getByText(/no significa necesariamente que sea fraudulento/)).toBeInTheDocument();
  });

  it('“registro encontrado” advierte que el código válido no prueba autenticidad del texto', () => {
    pintar({ resultado: 'REGISTRO_OFICIAL_ENCONTRADO', comunicado });
    expect(screen.getByText(/NO confirma que el mensaje que recibiste sea idéntico/)).toBeInTheDocument();
  });

  it('discrepancia muestra el original y recomienda no pagar', () => {
    pintar({ resultado: 'DISCREPANCIA_DETECTADA', comunicado });
    expect(screen.getByText(/No realices pagos/)).toBeInTheDocument();
    expect(screen.getByText('Texto oficial registrado')).toBeInTheDocument();
  });

  it('el error técnico no se confunde con ausencia de registro', () => {
    pintar({ resultado: 'ERROR_VERIFICACION' });
    expect(screen.getByText(/NO indica si el comunicado existe o no/)).toBeInTheDocument();
  });

  it('muestra el HTML como texto (sin ejecutarlo)', () => {
    const { container } = pintar({ resultado: 'COMUNICADO_VERIFICADO', comunicado });
    expect(container.querySelector('script')).toBeNull();
    expect(screen.getByText(/<script>alert\(1\)<\/script>/)).toBeInTheDocument();
  });
});

describe('Formulario de verificación (HU-02, HU-03)', () => {
  beforeEach(() => vi.mocked(servicio.verificarComunicado).mockReset());

  it('valida el formato del código antes de consultar', async () => {
    render(<MemoryRouter><Verificador /></MemoryRouter>);
    await userEvent.type(screen.getByLabelText('Código de verificación'), 'abc');
    await userEvent.click(screen.getByRole('button', { name: 'Verificar comunicado' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/MS-XXXX-XXXX-XXXX/);
    expect(servicio.verificarComunicado).not.toHaveBeenCalled();
  });

  it('envía el código normalizado y el contenido pegado', async () => {
    vi.mocked(servicio.verificarComunicado).mockResolvedValue({ resultado: 'COMUNICADO_VERIFICADO', comunicado });
    render(<MemoryRouter><Verificador /></MemoryRouter>);
    await userEvent.type(screen.getByLabelText('Código de verificación'), 'ms grkd kjz0 abnm');
    await userEvent.type(screen.getByLabelText(/Texto del mensaje/), 'Hola');
    await userEvent.click(screen.getByRole('button', { name: 'Verificar comunicado' }));
    expect(servicio.verificarComunicado).toHaveBeenCalledWith('MS-GRKD-KJZ0-ABNM', 'Hola');
    expect(await screen.findByText(/Comunicado verificado/)).toBeInTheDocument();
  });
});

describe('normalizarCodigo (paridad con la BD)', () => {
  it.each([
    ['ms-abcd-efgh-jkmn', 'MS-ABCD-EFGH-JKMN'],
    ['abcdefghjkmn', 'MS-ABCD-EFGH-JKMN'],
    ['MS-O0IL-0000-0000', 'MS-0011-0000-0000'],
    ['MS-ABCD-EFGH', null],
    ["' OR 1=1 --", null],
  ])('%s → %s', (entrada, esperado) => {
    expect(normalizarCodigo(entrada)).toBe(esperado);
  });
});
