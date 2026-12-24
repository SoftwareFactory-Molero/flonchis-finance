import { describe, expect, it } from 'vitest';
import {
  buildDashboardParams,
  formatMonthLabel,
  getDateRange,
  getPageCount,
  getPreviousRange,
  clampPage,
} from './dateRange';

const now = new Date(2026, 11, 23, 12, 0, 0);

describe('dateRange', () => {
  it('calcula el mes completo y el mes anterior', () => {
    expect(getDateRange('month', now, '2026-10')).toEqual({
      start: '2026-10-01',
      end: '2026-10-31',
    });
    expect(getPreviousRange('month', now, '2026-10')).toEqual({
      start: '2026-09-01',
      end: '2026-09-30',
    });
  });

  it('calcula el periodo anterior de un rango personalizado', () => {
    expect(
      getPreviousRange('custom', now, '', '2026-01-01', '2026-01-31'),
    ).toEqual({
      start: '2025-12-01',
      end: '2025-12-31',
    });
  });

  it('no calcula el periodo anterior de un rango personalizado invertido', () => {
    expect(
      getPreviousRange('custom', now, '', '2026-12-31', '2026-12-01'),
    ).toBeNull();
  });

  it('usa el rango personalizado', () => {
    expect(
      getDateRange('custom', now, '', '2026-01-01', '2026-01-31'),
    ).toEqual({ start: '2026-01-01', end: '2026-01-31' });
  });

  it('formatea el nombre del mes en español', () => {
    expect(formatMonthLabel('2026-10')).toBe('Octubre 2026');
    expect(formatMonthLabel('2026-12')).toBe('Diciembre 2026');
  });

  it('construye los parámetros de la API para un mes', () => {
    expect(
      buildDashboardParams(
        {
          page: 1,
          pageSize: 50,
          accountId: 3,
          search: '',
          category: '',
          dateRange: 'month',
          selectedMonth: '2026-10',
          customStart: '',
          customEnd: '',
        },
        now,
      ),
    ).toEqual({
      page: '1',
      page_size: '50',
      account_id: '3',
      start_date: '2026-10-01',
      end_date: '2026-10-31',
    });
  });

  it('construye los parámetros de la API para un rango personalizado', () => {
    expect(
      buildDashboardParams(
        {
          page: 2,
          pageSize: 50,
          accountId: 3,
          search: '  cafe  ',
          category: 'Supermercado',
          dateRange: 'custom',
          selectedMonth: '',
          customStart: '2026-01-01',
          customEnd: '2026-01-31',
        },
        now,
      ),
    ).toEqual({
      page: '2',
      page_size: '50',
      account_id: '3',
      search: 'cafe',
      category: 'Supermercado',
      start_date: '2026-01-01',
      end_date: '2026-01-31',
    });
  });

  it('calcula páginas y acota la página actual', () => {
    expect(getPageCount(0, 50)).toBe(1);
    expect(getPageCount(51, 50)).toBe(2);
    expect(clampPage(9, 2, 50)).toBe(2);
    expect(clampPage(0, 2, 50)).toBe(1);
  });
});