/**
 * Accesibilidad del panel (requiere sesión, por lo que no se analiza con
 * Playwright): axe-core sobre los componentes renderizados con datos de
 * prueba. jsdom no calcula estilos, así que la regla de contraste se revisa
 * en las pruebas E2E (mismos tokens de color) y aquí se desactiva.
 */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useConfirmacion } from '@/components/ui/Dialogo';
import { Difusion } from '@/features/comunicados/Difusion';
import { ComunicadoFormPage } from '@/pages/panel/ComunicadoFormPage';
import { ComunicadosPanelPage } from '@/pages/panel/ComunicadosPanelPage';
import { MiCuentaPage } from '@/pages/panel/MiCuentaPage';
import { UsuariosPage } from '@/pages/panel/UsuariosPage';
import { AuditoriaPage } from '@/pages/panel/AuditoriaPage';
import * as panel from '@/services/panel';
import type { Perfil } from '@/types/panel';

const perfil: Perfil = {
  id_usuario: 'u-admin', nombre: 'Ana Admin', correo: 'ana@muni.test', estado: 'activo', rol: 'administrador',
  municipalidad: { id_municipalidad: 'm-1', nombre: 'Municipalidad Demo', distrito: 'Demo', estado: 'activa', es_demostracion: true },
};
vi.mock('@/features/auth/AuthContext', () => ({
  useAuth: () => ({ sesion: {}, perfil, cargando: false, motivoCierre: null, cerrarSesion: vi.fn(), iniciarSesion: vi.fn(), refrescarPerfil: vi.fn() }),
}));
vi.mock('@/services/panel', () => ({
  listarComunicadosPanel: vi.fn(), obtenerEstadisticas: vi.fn(), listarUsuarios: vi.fn(), listarAuditoria: vi.fn(),
  cambiarEstado: vi.fn(), cambiarRol: vi.fn(), crearFuncionario: vi.fn(), cambiarContrasena: vi.fn(),
  crearComunicado: vi.fn(), actualizarBorrador: vi.fn(), crearNuevaVersion: vi.fn(), obtenerComunicadoPanel: vi.fn(),
}));

async function sinViolaciones(contenedor: HTMLElement) {
  const r = await axe.run(contenedor, {
    runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
    rules: { 'color-contrast': { enabled: false } },
  });
  return r.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.html.slice(0, 80)).join(' | ')})`);
}

beforeEach(() => {
  vi.mocked(panel.obtenerEstadisticas).mockResolvedValue({ total: 1, borradores: 0, vigentes: 1, vencidos: 0, retirados: 0, reemplazados: 0 });
  vi.mocked(panel.listarComunicadosPanel).mockResolvedValue({
    total: 1, hayMas: false,
    datos: [{ id_comunicado: 'c1', id_municipalidad: 'm-1', id_usuario: 'u-admin', codigo_verificacion: 'MS-AAAA-BBBB-CCCC', titulo: 'Campaña de vacunación',
      contenido: 'Texto', categoria: 'salud', hash_sha256: 'a'.repeat(64), fecha_publicacion: '2026-12-01T00:00:00Z', fecha_vencimiento: null,
      estado: 'publicado', motivo_estado: null, id_comunicado_anterior: null, created_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-01T00:00:00Z' }],
  });
  vi.mocked(panel.listarUsuarios).mockResolvedValue([
    { id_usuario: 'u-admin', nombre: 'Ana Admin', correo: 'ana@muni.test', estado: 'activo', created_at: '2026-12-01T00:00:00Z', rol: { nombre_rol: 'administrador' } },
    { id_usuario: 'u-2', nombre: 'Carlos Demo', correo: 'carlos@muni.test', estado: 'inactivo', created_at: '2026-12-01T00:00:00Z', rol: { nombre_rol: 'funcionario' } },
  ]);
  vi.mocked(panel.listarAuditoria).mockResolvedValue({
    total: 1, hayMas: false,
    datos: [{ id_auditoria: 'a1', id_usuario: 'u-admin', id_comunicado: 'c1', accion: 'COMUNICADO_PUBLICADO', detalles: { titulo: 'X' }, fecha: '2026-12-01T00:00:00Z', actor: { nombre: 'Ana Admin' } }],
  });
});

const enRouter = (ui: React.ReactNode) => render(<MemoryRouter>{ui}</MemoryRouter>);

describe('Accesibilidad del panel (axe-core, WCAG 2.1 AA)', () => {
  it('control: el análisis sí detecta violaciones (botón sin nombre, campo sin etiqueta)', async () => {
    const { container } = render(<div><button /><input type="text" /></div>);
    const v = await sinViolaciones(container);
    expect(v.some((x) => x.startsWith('button-name'))).toBe(true);
    expect(v.some((x) => x.startsWith('label'))).toBe(true);
  });

  it('Lista de comunicados', async () => {
    const { container } = enRouter(<ComunicadosPanelPage />);
    await screen.findByText('Campaña de vacunación');
    expect(await sinViolaciones(container)).toEqual([]);
  });

  it('Formulario de nuevo comunicado', async () => {
    const { container } = enRouter(<ComunicadoFormPage modo="nuevo" />);
    await screen.findByRole('heading', { name: 'Nuevo comunicado' });
    expect(await sinViolaciones(container)).toEqual([]);
  });

  it('Gestión de usuarios (con el formulario de alta abierto)', async () => {
    const { container } = enRouter(<UsuariosPage />);
    await screen.findByText('Carlos Demo');
    await userEvent.click(screen.getByRole('button', { name: 'Registrar funcionario' }));
    expect(await sinViolaciones(container)).toEqual([]);
  });

  it('Auditoría', async () => {
    const { container } = enRouter(<AuditoriaPage />);
    await screen.findByText('COMUNICADO_PUBLICADO');
    expect(await sinViolaciones(container)).toEqual([]);
  });

  it('Mi cuenta', async () => {
    const { container } = enRouter(<MiCuentaPage />);
    expect(await sinViolaciones(container)).toEqual([]);
  });

  it('Difusión oficial', async () => {
    const { container } = render(<Difusion codigo="MS-AAAA-BBBB-CCCC" contenido="Texto oficial." titulo="Aviso" />);
    expect(await sinViolaciones(container)).toEqual([]);
  });

  it('Diálogo de confirmación abierto', async () => {
    function Prueba() {
      const { confirmar, dialogo } = useConfirmacion();
      return (<>{dialogo}<button onClick={() => void confirmar({ titulo: 'Retirar comunicado', mensaje: 'No se puede deshacer.', peligro: true })}>Abrir</button></>);
    }
    const { container } = render(<Prueba />);
    await userEvent.click(screen.getByRole('button', { name: 'Abrir' }));
    expect(await sinViolaciones(container)).toEqual([]);
  });
});
