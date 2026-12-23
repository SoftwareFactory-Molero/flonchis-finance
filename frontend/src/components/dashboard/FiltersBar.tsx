import { useState } from 'react';
import { Calendar, ChevronDown, Filter, RefreshCw, Search, X } from 'lucide-react';
import type { DateRange } from '../../lib/dateRange';
import { Button } from '../ui/button';

interface FiltersBarProps {
  search: string;
  category: string;
  dateRange: DateRange;
  customStart: string;
  customEnd: string;
  categories: { id: number; name: string; color: string }[];
  onSearchChange: (value: string) => void;
  onCategoryChange: (value: string) => void;
  onDateRangeChange: (value: DateRange) => void;
  onCustomStartChange: (value: string) => void;
  onCustomEndChange: (value: string) => void;
  onRefresh: () => void;
  isFetching: boolean;
  hasFilters: boolean;
  onResetFilters: () => void;
}

const presetOptions: { value: DateRange; label: string }[] = [
  { value: 'all', label: 'Todo' },
  { value: '7d', label: '7 días' },
  { value: '30d', label: '30 días' },
  { value: '90d', label: '90 días' },
  { value: 'custom', label: 'Personalizado...' },
];

export function FiltersBar({
  search,
  category,
  dateRange,
  customStart,
  customEnd,
  categories,
  onSearchChange,
  onCategoryChange,
  onDateRangeChange,
  onCustomStartChange,
  onCustomEndChange,
  onRefresh,
  isFetching,
  hasFilters,
  onResetFilters,
}: FiltersBarProps) {
  const [showDateDropdown, setShowDateDropdown] = useState(false);
  const dateLabel = presetOptions.find((option) => option.value === dateRange)?.label ?? dateRange;

  return (
    <div className="flex flex-wrap items-end gap-3 rounded-xl border border-gray-200 bg-white p-3 shadow-sm sm:p-4 dark:border-gray-800 dark:bg-gray-900">
      <div className="relative min-w-[220px] flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        <label htmlFor="movement-search" className="sr-only">
          Buscar movimiento
        </label>
        <input
          id="movement-search"
          type="text"
          placeholder="Buscar movimiento..."
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
          className="w-full rounded-lg border border-gray-300 bg-white py-2 pl-10 pr-4 text-gray-900 placeholder:text-gray-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100 dark:placeholder:text-gray-500"
        />
      </div>

      <div className="flex items-center gap-2">
        <Filter className="h-4 w-4 text-gray-400" />
        <label htmlFor="category-filter" className="sr-only">
          Filtrar por categoría
        </label>
        <select
          id="category-filter"
          value={category}
          onChange={(event) => onCategoryChange(event.target.value)}
          className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100"
        >
          <option value="">Todas las categorías</option>
          {categories.map((item) => (
            <option key={item.id} value={item.name}>
              {item.name}
            </option>
          ))}
        </select>
      </div>

      <div className="relative">
        <button
          type="button"
          onClick={() => setShowDateDropdown((value) => !value)}
          aria-haspopup="dialog"
          aria-expanded={showDateDropdown}
          className="flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-200 dark:hover:bg-gray-800"
        >
          <Calendar className="h-4 w-4 text-gray-400" />
          {dateLabel}
          <ChevronDown className="h-3 w-3 text-gray-400" />
        </button>
        {showDateDropdown ? (
          <>
            <div className="fixed inset-0 z-10" onClick={() => setShowDateDropdown(false)} />
            <div
              role="dialog"
              aria-label="Rango de fechas"
              className="absolute right-0 z-20 mt-2 w-72 rounded-xl border border-gray-200 bg-white p-3 shadow-lg dark:border-gray-800 dark:bg-gray-900"
            >
              <div className="flex flex-col gap-1">
                {presetOptions.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => {
                      onDateRangeChange(option.value);
                      setShowDateDropdown(false);
                    }}
                    className={`rounded-lg px-3 py-2 text-left text-sm hover:bg-gray-100 dark:hover:bg-gray-800 ${
                      dateRange === option.value
                        ? 'bg-indigo-50 font-medium text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300'
                        : 'text-gray-700 dark:text-gray-200'
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              {dateRange === 'custom' ? (
                <div className="mt-2 border-t border-gray-200 pt-3 dark:border-gray-800">
                  <label htmlFor="custom-start" className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">
                    Desde
                  </label>
                  <input
                    id="custom-start"
                    type="date"
                    value={customStart}
                    onChange={(event) => onCustomStartChange(event.target.value)}
                    className="mb-3 w-full rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100"
                  />
                  <label htmlFor="custom-end" className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">
                    Hasta
                  </label>
                  <input
                    id="custom-end"
                    type="date"
                    value={customEnd}
                    onChange={(event) => onCustomEndChange(event.target.value)}
                    className="w-full rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-sm text-gray-900 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100"
                  />
                </div>
              ) : null}
            </div>
          </>
        ) : null}
      </div>

      <Button variant="outline" size="sm" onClick={onRefresh} disabled={isFetching}>
        <RefreshCw className={`mr-1 h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
        Actualizar
      </Button>

      {hasFilters ? (
        <Button variant="ghost" size="sm" onClick={onResetFilters}>
          <X className="mr-1 h-4 w-4" /> Limpiar
        </Button>
      ) : null}
    </div>
  );
}