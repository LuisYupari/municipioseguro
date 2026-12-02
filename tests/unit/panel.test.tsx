import { act, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useConfirmacion } from '@/components/ui/Dialogo';
import { RutaProtegida } from '@/features/auth/RutaProtegida';
import { useInactividad } from '@/hooks/useInactividad';
import { AuditoriaPage } from '@/pages/panel/AuditoriaPage';
import { ComunicadosPanelPage } from '@/pages/panel/ComunicadosPanelPage';
import { MiCuentaPage } from '@/pages/panel/MiCuentaPage';
import { UsuariosPage } from '@/pages/panel/UsuariosPage';
import * as panel from '@/services/panel';
import type { Perfil } from '@/types/panel';

const perfilBase: Perfil = {
  id_usuario: 'u-func',
  nombre: 'Carlos Demo',
  correo: 'carlos@muni.test',
  estado: 'activo',
  rol: 'funcionario',
  municipalidad: { id_municipalidad: 'm-1', nombre: 'Municipalidad Demo', distrito: 'Demo', estado: 'activa', es_demostracion: true },
};

const auth = {
  sesion: { user: { id: 'u-func' } } as unknown,
  perfil: perfilBase as Perfil | null,
  cargando: false,
  motivoCierre: null,
  iniciarSesion: vi.fn(),
  cerrarSesion: vi.fn(),
  refrescarPerfil: vi.fn(),
};

vi.mock('@/features/auth/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('@/services/panel', () => ({
  listarComunicadosPanel: vi.fn(),
  obtenerEstadisticas: vi.fn(),
  listarUsuarios: vi.fn(),
  listarAuditoria: vi.fn(),
  cambiarEstado: vi.fn(),
  cambiarRol: vi.fn(),
  crearFuncionario: vi.fn(),
  cambiarContrasena: vi.fn(),
}));

beforeEach(() => {
  auth.perfil = { ...perfilBase };
  vi.mocked(panel.obtenerEstadisticas).mockResolvedValue({
    total: 3, borradores: 1, vigentes: 2, vencidos: 0, retirados: 0, reemplazados: 0,
  });
});
afterEach(() => vi.clearAllMocks());

function enRuta(elemento: React.ReactNode, ruta = '/panel/x') {
  return render(
    <MemoryRouter initialEntries={[ruta]}>
      <Routes>
        <Route path="/panel/x" element={elemento} />
        <Route path="/acceso" element={<p>Pantalla de acceso</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('Rutas protegidas (control visual de acceso)', () => {
  it('un funcionario no ve secciones de administrador', () => {
    enRuta(<RutaProtegida rol="administrador"><p>Secreto</p></RutaProtegida>);
    expect(screen.getByText('Esta sección es solo para administradores.')).toBeInTheDocument();
    expect(screen.queryByText('Secreto')).not.toBeInTheDocument();
  });

  it('una cuenta desactivada no accede al panel', () => {
    auth.perfil = { ...perfilBase, estado: 'inactivo' };
    enRuta(<RutaProtegida><p>Panel</p></RutaProtegida>);
    expect(screen.getByText(/se encuentra desactivada/)).toBeInTheDocument();
  });

  it('sin sesión redirige al acceso', () => {
    const sesion = auth.sesion;
    auth.sesion = null;
    enRuta(<RutaProtegida><p>Panel</p></RutaProtegida>);
    expect(screen.getByText('Pantalla de acceso')).toBeInTheDocument();
    auth.sesion = sesion;
  });
});

describe('Diálogo de confirmación', () => {
  function Prueba({ onResultado }: { onResultado: (v: boolean) => void }) {
    const { confirmar, dialogo } = useConfirmacion();
    return (
      <>
        {dialogo}
        <button onClick={async () => onResultado(await confirmar({ titulo: '¿Seguro?', mensaje: 'Acción irreversible', peligro: true }))}>
          Abrir
        </button>
      </>
    );
  }

  it('resuelve true al confirmar y false al cancelar, con el foco en "Cancelar"', async () => {
    const onResultado = vi.fn();
    render(<Prueba onResultado={onResultado} />);
    await userEvent.click(screen.getByRole('button', { name: 'Abrir' }));
    expect(screen.getByRole('heading', { name: '¿Seguro?' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancelar' })).toHaveFocus();
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onResultado).toHaveBeenLastCalledWith(false);
    await userEvent.click(screen.getByRole('button', { name: 'Abrir' }));
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(onResultado).toHaveBeenLastCalledWith(true);
  });
});

describe('Gestión de usuarios', () => {
  beforeEach(() => {
    auth.perfil = { ...perfilBase, id_usuario: 'u-admin', rol: 'administrador' };
    vi.mocked(panel.listarUsuarios).mockResolvedValue([
      { id_usuario: 'u-admin', nombre: 'Ana Admin', correo: 'ana@muni.test', estado: 'activo', created_at: '2026-12-01T00:00:00Z', rol: { nombre_rol: 'administrador' } },
      { id_usuario: 'u-func', nombre: 'Carlos Demo', correo: 'carlos@muni.test', estado: 'activo', created_at: '2026-12-01T00:00:00Z', rol: { nombre_rol: 'funcionario' } },
    ]);
  });

  it('desactivar exige confirmación; cancelar no llama al servidor', async () => {
    render(<MemoryRouter><UsuariosPage /></MemoryRouter>);
    const boton = await screen.findByRole('button', { name: 'Desactivar' });
    expect(screen.getAllByRole('button', { name: 'Desactivar' })).toHaveLength(1); // nunca sobre sí mismo
    await userEvent.click(boton);
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(panel.cambiarEstado).not.toHaveBeenCalled();

    vi.mocked(panel.cambiarEstado).mockResolvedValue({});
    await userEvent.click(screen.getByRole('button', { name: 'Desactivar' }));
    const dialogo = screen.getByRole('heading', { name: /Desactivar cuenta/ }).closest('dialog')!;
    await userEvent.click(dialogo.querySelector('button.bg-peligro') as HTMLButtonElement);
    expect(panel.cambiarEstado).toHaveBeenCalledWith('u-func', 'inactivo');
    expect(await screen.findByRole('status')).toHaveTextContent('Cuenta de Carlos Demo desactivada.');
  });

  it('cada usuario aparece una sola vez con su rol, estado, alta y acción juntos (sin tabla desplazable en celular)', async () => {
    render(<MemoryRouter><UsuariosPage /></MemoryRouter>);
    const lista = await screen.findByRole('list', { name: 'Funcionarios de la municipalidad' });
    const tarjetas = within(lista).getAllByRole('listitem');
    expect(tarjetas).toHaveLength(2);
    const carlos = tarjetas.find((t) => t.textContent?.includes('Carlos Demo'))!;
    expect(within(carlos).getByRole('combobox', { name: 'Rol de Carlos Demo' })).toBeEnabled();
    expect(within(carlos).getByText('Activo')).toBeInTheDocument();
    expect(within(carlos).getByRole('button', { name: 'Desactivar' })).toBeInTheDocument();
    const ana = tarjetas.find((t) => t.textContent?.includes('Ana Admin'))!;
    expect(within(ana).getByRole('combobox', { name: 'Rol de Ana Admin' })).toBeDisabled();
    expect(within(ana).queryByRole('button')).toBeNull();
    expect(screen.queryByRole('table')).toBeNull();
  });
});

describe('Auditoría', () => {
  it('muestra los detalles con nombres legibles en español', async () => {
    vi.mocked(panel.listarUsuarios).mockResolvedValue([]);
    vi.mocked(panel.listarAuditoria).mockResolvedValue({
      total: 1, hayMas: false,
      datos: [{ id_auditoria: 'a1', id_usuario: 'u-func', id_comunicado: 'c1', accion: 'COMUNICADO_RETIRADO', fecha: '2026-12-02T13:00:00Z',
        actor: { nombre: 'Carlos Demo' },
        detalles: { titulo: 'Aviso', codigo_verificacion: 'MS-AAAA-BBBB-CCCC', estado_nuevo: 'retirado', motivo: 'Error', interno: 'no se muestra' } }],
    });
    render(<MemoryRouter><AuditoriaPage /></MemoryRouter>);
    expect(await screen.findByText(
      'Título: Aviso · Código de verificación: MS-AAAA-BBBB-CCCC · Estado nuevo: retirado · Motivo: Error',
    )).toBeInTheDocument();
    expect(screen.queryByText(/codigo verificacion|no se muestra/)).toBeNull();
  });
});

describe('Mi cuenta', () => {
  it('valida la nueva contraseña antes de llamar al servidor', async () => {
    render(<MemoryRouter><MiCuentaPage /></MemoryRouter>);
    await userEvent.type(screen.getByLabelText('Contraseña actual'), 'Actual12345');
    await userEvent.type(screen.getByLabelText('Nueva contraseña'), '123456');
    await userEvent.type(screen.getByLabelText('Repite la nueva contraseña'), '123457');
    await userEvent.click(screen.getByRole('button', { name: 'Cambiar contraseña' }));
    const alerta = screen.getByRole('alert');
    expect(alerta).toHaveTextContent('al menos 10 caracteres');
    expect(alerta).toHaveTextContent('La confirmación no coincide');
    expect(panel.cambiarContrasena).not.toHaveBeenCalled();
  });

  it('envía la contraseña actual (reautenticación) y la nueva', async () => {
    vi.mocked(panel.cambiarContrasena).mockResolvedValue();
    render(<MemoryRouter><MiCuentaPage /></MemoryRouter>);
    await userEvent.type(screen.getByLabelText('Contraseña actual'), 'Actual12345');
    await userEvent.type(screen.getByLabelText('Nueva contraseña'), 'NuevaClave2026');
    await userEvent.type(screen.getByLabelText('Repite la nueva contraseña'), 'NuevaClave2026');
    await userEvent.click(screen.getByRole('button', { name: 'Cambiar contraseña' }));
    expect(panel.cambiarContrasena).toHaveBeenCalledWith('carlos@muni.test', 'Actual12345', 'NuevaClave2026');
    expect(await screen.findByRole('status')).toHaveTextContent('Contraseña actualizada');
  });
});

describe('Lista de comunicados del panel (paginación en servidor)', () => {
  it('pide al servidor la página siguiente y aplica el filtro de estado', async () => {
    const fila = (n: number) => ({
      id_comunicado: `c${n}`, id_municipalidad: 'm-1', id_usuario: 'u-func', codigo_verificacion: null, titulo: `Comunicado ${n}`,
      contenido: 'x', categoria: 'otros' as const, hash_sha256: null, fecha_publicacion: null, fecha_vencimiento: null,
      estado: 'borrador' as const, motivo_estado: null, id_comunicado_anterior: null, created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z',
    });
    vi.mocked(panel.listarComunicadosPanel)
      .mockResolvedValueOnce({ datos: [fila(1)], total: 2, hayMas: true })
      .mockResolvedValueOnce({ datos: [fila(2)], total: 2, hayMas: false })
      .mockResolvedValue({ datos: [fila(1)], total: 1, hayMas: false });

    render(<MemoryRouter><ComunicadosPanelPage /></MemoryRouter>);
    expect(await screen.findByText('Comunicado 1')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Cargar más' }));
    expect(await screen.findByText('Comunicado 2')).toBeInTheDocument();
    expect(panel.listarComunicadosPanel).toHaveBeenLastCalledWith('m-1', expect.objectContaining({ vigencia: '' }), 1);

    await userEvent.click(screen.getByRole('tab', { name: /Borradores/ }));
    await waitFor(() =>
      expect(panel.listarComunicadosPanel).toHaveBeenLastCalledWith('m-1', expect.objectContaining({ vigencia: 'borrador' }), 0),
    );
    expect(screen.getByRole('tab', { name: /Borradores \(1\)/ })).toBeInTheDocument();
  });
});

describe('Cierre por inactividad', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('avisa antes del límite y cierra la sesión al cumplirse', () => {
    const onExpirar = vi.fn();
    const { result } = renderHook(() => useInactividad({ limiteMin: 30, avisoMin: 2, onExpirar, intervaloMs: 1000 }));
    act(() => vi.advanceTimersByTime(27 * 60_000));
    expect(result.current.segundosRestantes).toBeNull();
    act(() => vi.advanceTimersByTime(90_000));
    expect(result.current.segundosRestantes).not.toBeNull();
    act(() => vi.advanceTimersByTime(3 * 60_000));
    expect(onExpirar).toHaveBeenCalledTimes(1);
  });

  it('la actividad del usuario reinicia el contador', () => {
    const onExpirar = vi.fn();
    renderHook(() => useInactividad({ limiteMin: 30, avisoMin: 2, onExpirar, intervaloMs: 1000 }));
    act(() => vi.advanceTimersByTime(25 * 60_000));
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown'));
    });
    act(() => vi.advanceTimersByTime(25 * 60_000));
    expect(onExpirar).not.toHaveBeenCalled();
  });
});
