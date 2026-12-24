import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MovementsTable } from './MovementsTable';
import type { Movement } from '../../types';

vi.mock('../../hooks/useMediaQuery', () => ({
  useMediaQuery: () => false,
}));

const movements: Movement[] = [
  {
    id: 1,
    account_id: 1,
    date: '2026-12-01',
    value_date: null,
    description: 'Alquiler',
    extra: null,
    amount: -900,
    balance: 1000,
    category: 'Vivienda',
    hash: 'h1',
  },
  {
    id: 2,
    account_id: 2,
    date: '2026-12-02',
    value_date: null,
    description: 'Café',
    extra: 'Nota',
    amount: -2.5,
    balance: 997.5,
    category: 'Restauración',
    hash: 'h2',
  },
];

describe('MovementsTable', () => {
  it('ordena y pagina la tabla', async () => {
    const onSortChange = vi.fn();
    const onPageChange = vi.fn();

    render(
      <MovementsTable
        movements={movements}
        total={100}
        page={1}
        pageCount={2}
        sort="date"
        order="desc"
        onSortChange={onSortChange}
        onPageChange={onPageChange}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        onRecategorize={vi.fn()}
        onCreate={vi.fn()}
        categories={[{ id: 1, name: 'Vivienda', color: '#2563eb' }, { id: 2, name: 'Restauración', color: '#f59e0b' }]}
        palette={{ Vivienda: '#2563eb', Restauración: '#f59e0b' }}
        accountNameById={{ 1: 'Cuenta principal', 2: 'Ahorros' }}
        isLoading={false}
        isFetching={false}
        isMobile={false}
      />,
    );

    expect(screen.getByText('Alquiler')).toBeInTheDocument();
    expect(screen.getByText('-€900.00')).toBeInTheDocument();
    expect(screen.getByText(/Página 1 de 2/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /importe/i }));
    expect(onSortChange).toHaveBeenCalledWith('amount', 'desc');

    await userEvent.click(screen.getByRole('button', { name: /siguiente/i }));
    expect(onPageChange).toHaveBeenCalledWith(2);
  });

  it('usa tarjetas por defecto en móvil', () => {
    render(
      <MovementsTable
        movements={movements}
        total={100}
        page={1}
        pageCount={2}
        sort="date"
        order="desc"
        onSortChange={vi.fn()}
        onPageChange={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        onRecategorize={vi.fn()}
        onCreate={vi.fn()}
        categories={[{ id: 1, name: 'Vivienda', color: '#2563eb' }, { id: 2, name: 'Restauración', color: '#f59e0b' }]}
        palette={{ Vivienda: '#2563eb', Restauración: '#f59e0b' }}
        accountNameById={{ 1: 'Cuenta principal', 2: 'Ahorros' }}
        isLoading={false}
        isFetching={false}
      />,
    );

    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.getByText('Alquiler')).toBeInTheDocument();
    expect(screen.getByText('-€900.00')).toBeInTheDocument();
  });

  it('ofrece una acción cuando no hay movimientos', async () => {
    const onCreate = vi.fn();

    render(
      <MovementsTable
        movements={[]}
        total={0}
        page={1}
        pageCount={1}
        sort="date"
        order="desc"
        onSortChange={vi.fn()}
        onPageChange={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
        onRecategorize={vi.fn()}
        onCreate={onCreate}
        categories={[]}
        palette={{}}
        accountNameById={{}}
        isLoading={false}
        isFetching={false}
        isMobile={false}
      />,
    );

    expect(screen.getByText('No hay movimientos')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /nuevo movimiento/i }));
    expect(onCreate).toHaveBeenCalledTimes(1);
  });
});