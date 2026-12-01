import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { routes } from '@/routes';

// Sin conexión real a Supabase en las pruebas unitarias.
vi.mock('@/lib/supabase', () => ({
  supabase: null,
  supabaseConfigError: ['VITE_SUPABASE_URL'],
  getSupabase: () => {
    throw new Error('sin conexión');
  },
}));

vi.mock('@/services/comunicados', () => ({
  listarComunicados: vi.fn().mockRejectedValue(new Error('No fue posible conectarse con el registro oficial.')),
  verificarComunicado: vi.fn(),
  buscarPorContenido: vi.fn(),
}));

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  return render(<RouterProvider router={router} />);
}

describe('Estructura base de la aplicación', () => {
  it('muestra eslogan, verificador y aviso de demostración en el inicio', () => {
    renderAt('/');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/Compruébalo aquí/);
    expect(screen.getAllByText('Verifica antes de confiar').length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Verificar comunicado' })).toBeInTheDocument();
    expect(screen.getByText(/Entorno de demostración académica/)).toBeInTheDocument();
  });

  it('muestra un error comprensible si no carga el registro (no lo confunde con “sin registros”)', async () => {
    renderAt('/');
    expect(await screen.findByRole('alert')).toHaveTextContent(/No fue posible conectarse/);
  });

  it('la navegación solo enlaza páginas existentes', () => {
    renderAt('/');
    const nav = screen.getByRole('navigation', { name: 'Navegación principal' });
    const hrefs = [...nav.querySelectorAll('a')].map((a) => a.getAttribute('href'));
    expect(hrefs).toEqual(['/', '/verificar', '/registro', '/prevencion', '/acceso']);
  });

  it.each(['/panel', '/panel/comunicados/nuevo', '/panel/usuarios', '/panel/auditoria'])(
    'la ruta administrativa %s redirige al inicio de sesión si no hay sesión',
    async (ruta) => {
      renderAt(ruta);
      expect(await screen.findByRole('heading', { name: 'Acceso institucional' })).toBeInTheDocument();
    },
  );

  it('el inicio de sesión valida campos vacíos', async () => {
    const { default: userEvent } = await import('@testing-library/user-event');
    renderAt('/acceso');
    await userEvent.click(await screen.findByRole('button', { name: 'Iniciar sesión' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Ingresa tu correo y tu contraseña.');
  });

  it('muestra el centro de prevención', async () => {
    renderAt('/prevencion');
    expect(await screen.findByRole('heading', { name: 'Centro de prevención del phishing' })).toBeInTheDocument();
  });

  it('muestra una página 404 en español para rutas inexistentes', () => {
    renderAt('/ruta-que-no-existe');
    expect(screen.getByRole('heading', { name: 'Página no encontrada' })).toBeInTheDocument();
  });
});
