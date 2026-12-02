import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Difusion } from '@/features/comunicados/Difusion';
import { Verificador } from '@/features/verificacion/Verificador';
import { extraerCodigo, mensajeParaDifundir, pieOficial } from '@/lib/pieOficial';
import * as servicio from '@/services/comunicados';

vi.mock('@/services/comunicados', () => ({ verificarComunicado: vi.fn(), buscarPorContenido: vi.fn() }));

const CODIGO = 'MS-GRKD-KJZ0-ABNM';

describe('Pie oficial (TypeScript)', () => {
  it('construye el mensaje de difusión con código y enlace al dominio oficial', () => {
    expect(mensajeParaDifundir('  Texto oficial.  ', CODIGO)).toBe(
      `Texto oficial.\n\nCódigo de verificación: ${CODIGO}\nVerifícalo en: https://municipioseguro.vercel.app/c/${CODIGO}`,
    );
    expect(pieOficial(CODIGO).split('\n')).toHaveLength(2);
  });

  it.each([
    [`Hola\nCódigo de verificación: ${CODIGO}`, CODIGO],
    ['Verifica con ms grkd kjz0 abnm por favor', CODIGO],
    ['Mensaje sin código', null],
    ['MS-123', null],
  ])('extraerCodigo(%j) → %s', (texto, esperado) => {
    expect(extraerCodigo(texto)).toBe(esperado);
  });
});

describe('Verificador: código dentro del mensaje pegado', () => {
  beforeEach(() => {
    vi.mocked(servicio.verificarComunicado).mockReset().mockResolvedValue({ resultado: 'COMUNICADO_VERIFICADO' });
    vi.mocked(servicio.buscarPorContenido).mockReset();
  });

  it('modo "Solo tengo el texto": si el mensaje trae un código, verifica con ese código', async () => {
    const mensaje = mensajeParaDifundir('Texto del comunicado.', CODIGO);
    render(<MemoryRouter><Verificador /></MemoryRouter>);
    await userEvent.click(screen.getByRole('tab', { name: /Solo tengo el texto/ }));
    await userEvent.click(screen.getByLabelText('Texto del mensaje recibido'));
    await userEvent.paste(mensaje);
    await userEvent.click(screen.getByRole('button', { name: 'Buscar en el registro' }));
    expect(servicio.verificarComunicado).toHaveBeenCalledWith(CODIGO, mensaje);
    expect(servicio.buscarPorContenido).not.toHaveBeenCalled();
    expect(await screen.findByText(/Encontramos el código/)).toHaveTextContent(CODIGO);
  });

  it('modo "Tengo un código" con el campo vacío: usa el código del mensaje', async () => {
    render(<MemoryRouter><Verificador /></MemoryRouter>);
    await userEvent.click(screen.getByLabelText(/Texto del mensaje recibido/));
    await userEvent.paste(`Aviso.\nCódigo de verificación: ${CODIGO}`);
    await userEvent.click(screen.getByRole('button', { name: 'Verificar comunicado' }));
    expect(servicio.verificarComunicado).toHaveBeenCalledWith(CODIGO, expect.stringContaining('Aviso.'));
  });

  it('sin código en el mensaje: busca por contenido', async () => {
    vi.mocked(servicio.buscarPorContenido).mockResolvedValue({ resultado: 'SIN_COINCIDENCIAS' });
    render(<MemoryRouter><Verificador /></MemoryRouter>);
    await userEvent.click(screen.getByRole('tab', { name: /Solo tengo el texto/ }));
    await userEvent.type(screen.getByLabelText('Texto del mensaje recibido'), 'Mensaje sin código');
    await userEvent.click(screen.getByRole('button', { name: 'Buscar en el registro' }));
    expect(servicio.buscarPorContenido).toHaveBeenCalledWith('Mensaje sin código');
    expect(servicio.verificarComunicado).not.toHaveBeenCalled();
  });
});

describe('Difusión oficial (panel)', () => {
  it('muestra el mensaje con el pie, permite copiarlo y descargar el QR', async () => {
    const escribir = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: escribir }, configurable: true });
    render(<Difusion codigo={CODIGO} contenido="Texto oficial." titulo="Aviso" />);
    const caja = screen.getByLabelText('Mensaje para WhatsApp, SMS o redes') as HTMLTextAreaElement;
    expect(caja.value).toBe(mensajeParaDifundir('Texto oficial.', CODIGO));
    expect(caja).toHaveAttribute('readonly');
    await userEvent.click(screen.getByRole('button', { name: 'Copiar mensaje oficial' }));
    expect(escribir).toHaveBeenCalledWith(caja.value);
    expect(screen.getByRole('button', { name: 'Mensaje copiado' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Descargar QR de Aviso en PNG/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Descargar QR de Aviso en SVG/ })).toBeInTheDocument();
  });
});
