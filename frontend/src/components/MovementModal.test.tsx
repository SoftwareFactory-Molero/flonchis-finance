import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import MovementModal from './MovementModal';

const accounts = [
  { id: 1, name: 'Cuenta principal' },
  { id: 2, name: 'Ahorros' },
];
const categories = [{ id: 1, name: 'Supermercado', color: '#f59e0b' }];

describe('MovementModal', () => {
  it('no envía el movimiento si falta la descripción o la cuenta', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(
      <MovementModal
        open
        mode="create"
        movement={null}
        accounts={accounts}
        categories={categories}
        onClose={vi.fn()}
        onSubmit={onSubmit}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Guardar movimiento' }));

    expect(await screen.findByText(/la descripción es obligatoria/i)).toBeInTheDocument();
    expect(screen.getByText(/selecciona una cuenta/i)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('envía un movimiento nuevo con los valores del formulario', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();
    render(
      <MovementModal
        open
        mode="create"
        movement={null}
        accounts={accounts}
        categories={categories}
        onClose={onClose}
        onSubmit={onSubmit}
      />,
    );

    await userEvent.type(screen.getByLabelText(/^descripción$/i), 'Café');
    await userEvent.selectOptions(screen.getByLabelText(/^cuenta$/i), '1');
    await userEvent.type(screen.getByLabelText(/^importe$/i), '12.34');
    await userEvent.click(screen.getByRole('button', { name: 'Guardar movimiento' }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        account_id: 1,
        description: 'Café',
        amount: 12.34,
        category: null,
      }),
      'create',
      null,
    );
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });
});