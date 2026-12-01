import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import { routes } from '@/routes';

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  return render(<RouterProvider router={router} />);
}

describe('Estructura base de la aplicación', () => {
  it('muestra el nombre, el eslogan y el aviso de demostración en el inicio', () => {
    renderAt('/');
    expect(screen.getByRole('heading', { level: 1, name: 'MunicipioSeguro' })).toBeInTheDocument();
    expect(screen.getAllByText('Verifica antes de confiar').length).toBeGreaterThan(0);
    expect(screen.getByText(/Entorno de demostración académica/)).toBeInTheDocument();
  });

  it('informa claramente cuando Supabase no está configurado', () => {
    renderAt('/');
    expect(screen.getByRole('status')).toHaveTextContent(/Supabase|base de datos/);
  });

  it('muestra una página 404 en español para rutas inexistentes', () => {
    renderAt('/ruta-que-no-existe');
    expect(screen.getByRole('heading', { name: 'Página no encontrada' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Volver al inicio' })).toHaveAttribute('href', '/');
  });
});
