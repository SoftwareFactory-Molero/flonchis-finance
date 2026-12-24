import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { FiltersBar } from './FiltersBar';

const baseProps = {
  search: '',
  category: '',
  dateRange: 'month' as const,
  selectedMonth: '2026-12',
  months: ['2026-12', '2026-11'],
  onMonthChange: vi.fn(),
  customStart: '',
  customEnd: '',
  categories: [],
  onSearchChange: vi.fn(),
  onCategoryChange: vi.fn(),
  onDateRangeChange: vi.fn(),
  onCustomStartChange: vi.fn(),
  onCustomEndChange: vi.fn(),
  onRefresh: vi.fn(),
  isFetching: false,
  hasFilters: false,
  onResetFilters: vi.fn(),
};

describe('FiltersBar', () => {
  it('mantiene abierto el selector al elegir rango personalizado para introducir fechas', () => {
    const onDateRangeChange = vi.fn();
    const { rerender } = render(
      <FiltersBar {...baseProps} onDateRangeChange={onDateRangeChange} />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Diciembre 2026/i }));
    fireEvent.click(screen.getByRole('button', { name: /Personalizado/i }));

    expect(onDateRangeChange).toHaveBeenCalledWith('custom');
    rerender(
      <FiltersBar
        {...baseProps}
        dateRange="custom"
        onDateRangeChange={onDateRangeChange}
      />,
    );

    expect(screen.getByLabelText('Desde')).toBeInTheDocument();
    expect(screen.getByLabelText('Hasta')).toBeInTheDocument();
  });
});