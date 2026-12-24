import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useDashboard } from './useDashboard';
import { dashboard, movements as movementsApi } from '../api/client';

vi.mock('../api/client', () => ({
  dashboard: {
    summary: vi.fn(),
    byCategory: vi.fn(),
  },
  movements: {
    listPage: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    updateCategory: vi.fn(),
  },
}));

const options = {
  filters: {
    search: '',
    category: '',
    dateRange: 'month' as const,
    selectedMonth: '2026-12',
    customStart: '',
    customEnd: '',
  },
  page: 1,
  accountId: '' as const,
  sort: 'date' as const,
  order: 'desc' as const,
};

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

describe('useDashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('carga resumen, categorías y lista paginada con total', async () => {
    vi.mocked(dashboard.summary).mockResolvedValue({ income: 100, expenses: 50, savings: 50 });
    vi.mocked(dashboard.byCategory).mockResolvedValue([{ category: 'Café', count: 2, total: -20 }]);
    vi.mocked(movementsApi.listPage).mockResolvedValue({
      items: [
        {
          id: 1,
          account_id: 1,
          date: '2026-12-01',
          value_date: null,
          description: 'Café',
          extra: null,
          amount: -2.5,
          balance: 100,
          category: 'Café',
          hash: 'hash',
        },
      ],
      total: 1,
    });

    const { result } = renderHook(() => useDashboard(options), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.summary).toEqual({ income: 100, expenses: 50, savings: 50 }));
    expect(result.current.byCategory).toHaveLength(1);
    expect(result.current.movements).toHaveLength(1);
    expect(result.current.total).toBe(1);
    expect(result.current.error).toBeNull();
    expect(movementsApi.listPage).toHaveBeenCalledWith(
      expect.objectContaining({ page: '1', page_size: '50' }),
    );
  });

  it('devuelve ceros y no carga cuando el rango personalizado está incompleto', async () => {
    vi.mocked(dashboard.summary).mockResolvedValue({ income: 100, expenses: 50, savings: 50 });
    vi.mocked(dashboard.byCategory).mockResolvedValue([]);
    vi.mocked(movementsApi.listPage).mockResolvedValue({ items: [], total: 0 });

    const { result } = renderHook(
      () =>
        useDashboard({
          ...options,
          filters: {
            ...options.filters,
            dateRange: 'custom',
            selectedMonth: '',
            customStart: '2026-11-01',
            customEnd: '',
          },
          periodReady: false,
        }),
      { wrapper: createWrapper() },
    );

    await waitFor(() => expect(result.current.isLoading).toBe(true));
    expect(result.current.summary).toEqual({ income: 0, expenses: 0, savings: 0 });
    expect(result.current.previousSummary).toEqual({ income: 0, expenses: 0, savings: 0 });
    expect(result.current.byCategory).toEqual([]);
    expect(result.current.movements).toEqual([]);
    expect(dashboard.summary).not.toHaveBeenCalled();
  });

  it('expone mutaciones que envían al backend y refrescan el panel', async () => {
    vi.mocked(dashboard.summary).mockResolvedValue({ income: 0, expenses: 0, savings: 0 });
    vi.mocked(dashboard.byCategory).mockResolvedValue([]);
    vi.mocked(movementsApi.listPage).mockResolvedValue({ items: [], total: 0 });
    vi.mocked(movementsApi.create).mockResolvedValue({
      id: 1,
      account_id: 1,
      date: '2026-12-01',
      value_date: null,
      description: 'Café',
      extra: null,
      amount: -2.5,
      balance: 100,
      category: null,
      hash: 'hash',
    });
    vi.mocked(movementsApi.update).mockResolvedValue({
      id: 1,
      account_id: 1,
      date: '2026-12-01',
      value_date: null,
      description: 'Café',
      extra: null,
      amount: -3,
      balance: 100,
      category: null,
      hash: 'hash',
    });
    vi.mocked(movementsApi.remove).mockResolvedValue({ ok: true });
    vi.mocked(movementsApi.updateCategory).mockResolvedValue({
      id: 1,
      account_id: 1,
      date: '2026-12-01',
      value_date: null,
      description: 'Café',
      extra: null,
      amount: -2.5,
      balance: 100,
      category: 'Supermercado',
      hash: 'hash',
    });

    const { result } = renderHook(() => useDashboard(options), { wrapper: createWrapper() });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await act(async () => {
      await result.current.createMovement({
        account_id: 1,
        date: '2026-12-01',
        description: 'Café',
        amount: -2.5,
        category: null,
      });
    });
    expect(movementsApi.create).toHaveBeenCalledWith(
      expect.objectContaining({ description: 'Café', amount: -2.5 }),
    );

    await act(async () => {
      await result.current.updateMovement(1, {
        account_id: 1,
        date: '2026-12-01',
        description: 'Café',
        amount: -3,
        category: null,
      });
    });
    expect(movementsApi.update).toHaveBeenCalledWith(1, expect.objectContaining({ amount: -3 }));

    await act(async () => {
      await result.current.deleteMovement(1);
    });
    expect(movementsApi.remove).toHaveBeenCalledWith(1);

    await act(async () => {
      await result.current.recategorizeMovement(1, 'Supermercado');
    });
    expect(movementsApi.updateCategory).toHaveBeenCalledWith(1, 'Supermercado');
  });
});