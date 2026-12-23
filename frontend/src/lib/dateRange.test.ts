import { describe, expect, it } from 'vitest';
import {
  buildDashboardParams,
  getDateRange,
  getPageCount,
  getPreviousRange,
  clampPage,
} from './dateRange';

const now = new Date(2026, 11, 23, 12, 0, 0);

describe('dateRange', () => {
  it('devuelve todo el historial con fin en hoy para "all"', () => {
    expect(getDateRange('all', now)).toEqual({ end: '2026-12-23' });
  });

  it('calcula los rangos relativos correctamente', () => {
    expect(getDateRange('7d', now)).toEqual({ start: '2026-12-17', end: '2026-12-23' });
    expect(getDateRange('30d', now)).toEqual({ start: '2026-11-24', end: '2026-12-23' });
    expect(getDateRange('90d', now)).toEqual({ start: '2026-09-25', end: '2026-12-23' });
  });

  it('usa el rango personalizado', () => {
    expect(
      getDateRange('custom', now, '2026-01-01', '2026-01-31'),
    ).toEqual({ start: '2026-01-01', end: '2026-01-31' });
  });

  it('calcula el periodo anterior para rangos relativos y personalizados', () => {
    expect(getPreviousRange('30d', now)).toEqual({ start: '2026-10-25', end: '2026-11-23' });
    expect(getPreviousRange('custom', now, '2026-01-01', '2026-01-31')).toEqual({
      start: '2025-12-01',
      end: '2025-12-31',
    });
    expect(getPreviousRange('all', now)).toBeNull();
  });

  it('construye los parámetros de la API omitiendo vacíos', () => {
    expect(
      buildDashboardParams(
        {
          page: 2,
          pageSize: 50,
          accountId: 3,
          search: '  cafe  ',
          category: 'Supermercado',
          dateRange: '30d',
          customStart: '',
          customEnd: '',
        },
        now,
      ),
    ).toEqual({
      page: '2',
      page_size: '50',
      account_id: '3',
      search: 'cafe',
      category: 'Supermercado',
      start_date: '2026-11-24',
      end_date: '2026-12-23',
    });
  });

  it('incluye el orden cuando se selecciona', () => {
    expect(
      buildDashboardParams(
        {
          page: 1,
          pageSize: 50,
          accountId: '',
          search: '',
          category: '',
          dateRange: 'all',
          customStart: '',
          customEnd: '',
          sort: 'amount',
          order: 'desc',
        },
        now,
      ),
    ).toEqual({
      page: '1',
      page_size: '50',
      sort: 'amount',
      order: 'desc',
      end_date: '2026-12-23',
    });
  });

  it('calcula páginas y acota la página actual', () => {
    expect(getPageCount(0, 50)).toBe(1);
    expect(getPageCount(51, 50)).toBe(2);
    expect(clampPage(9, 2, 50)).toBe(2);
    expect(clampPage(0, 2, 50)).toBe(1);
  });
});