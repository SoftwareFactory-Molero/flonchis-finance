import { lazy, Suspense } from 'react';
import type { Category, DashboardSummary, Movement } from '../../types';
import type { DashboardFilters } from '../../hooks/useDashboard';
import { formatDate } from '../../lib/format';
import { formatMonthLabel, getDateRange } from '../../lib/dateRange';
import { SummaryCards } from './SummaryCards';
import { FiltersBar } from './FiltersBar';
import { MovementsTable } from './MovementsTable';
import { Button } from '../ui/button';
import { Skeleton } from '../ui/Skeleton';
import UploadCSV from '../UploadCSV';

const DashboardCharts = lazy(() =>
  import('./DashboardCharts').then((module) => ({ default: module.DashboardCharts })),
);

interface DashboardViewProps {
  accounts: { id: number; name: string }[];
  selectedAccountId: number | '';
  isAdmin: boolean;
  filters: DashboardFilters;
  onFilterChange: (patch: Partial<DashboardFilters>) => void;
  months: string[];
  selectedMonth: string;
  onMonthChange: (month: string) => void;
  hasFilters: boolean;
  page: number;
  onPageChange: (page: number) => void;
  sort: 'date' | 'amount' | 'description';
  order: 'asc' | 'desc';
  onSortChange: (sort: 'date' | 'amount' | 'description', order: 'asc' | 'desc') => void;
  summary: DashboardSummary | undefined;
  previousSummary: DashboardSummary | undefined;
  byCategory: { category: string; count: number; total: number }[];
  movements: Movement[];
  total: number;
  pageCount: number;
  categories: Category[];
  palette: Record<string, string>;
  isLoading: boolean;
  isFetching: boolean;
  error: string | null;
  onRefresh: () => void;
  onCreate: () => void;
  onEdit: (movement: Movement) => void;
  onDelete: (movement: Movement) => void;
  onRecategorize: (id: number, category: string) => void;
}

export function DashboardView({
  accounts,
  selectedAccountId,
  isAdmin,
  filters,
  onFilterChange,
  months,
  selectedMonth,
  onMonthChange,
  hasFilters,
  page,
  onPageChange,
  sort,
  order,
  onSortChange,
  summary,
  previousSummary,
  byCategory,
  movements,
  total,
  pageCount,
  categories,
  palette,
  isLoading,
  isFetching,
  error,
  onRefresh,
  onCreate,
  onEdit,
  onDelete,
  onRecategorize,
}: DashboardViewProps) {
  const selectedAccount = accounts.find((account) => account.id === selectedAccountId) ?? null;
  const canUpload = selectedAccountId !== '';
  const range = getDateRange(
    filters.dateRange,
    new Date(),
    filters.selectedMonth,
    filters.customStart,
    filters.customEnd,
  );
  const invalidCustom =
    filters.dateRange === 'custom' &&
    (!filters.customStart || !filters.customEnd || filters.customStart > filters.customEnd);
  const periodTitle = invalidCustom
    ? 'Rango personalizado no válido'
    : filters.dateRange === 'month'
      ? `Viendo: ${formatMonthLabel(filters.selectedMonth)}`
      : `Viendo: ${formatDate(filters.customStart)} – ${formatDate(filters.customEnd)}`;
  const periodDetail = invalidCustom
    ? 'La fecha inicio debe ser anterior o igual a la fin.'
    : filters.dateRange === 'month'
      ? `${formatDate(range.start ?? '')} – ${formatDate(range.end ?? '')}`
      : 'Rango personalizado';

  const updateFilter = (patch: Partial<DashboardFilters>) => {
    onFilterChange(patch);
    onPageChange(1);
  };

  const resetFilters = () => {
    updateFilter({
      search: '',
      category: '',
      dateRange: 'month',
      selectedMonth: '',
      customStart: '',
      customEnd: '',
    });
  };

  return (
    <div className="space-y-6">
      {error ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300"
        >
          <p className="text-sm">{error}</p>
          <Button onClick={() => void onRefresh()} variant="outline" size="sm">
            Reintentar
          </Button>
        </div>
      ) : null}

      {accounts.length === 0 ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
          No tienes cuentas asignadas. Contacta con el administrador para poder ver tus movimientos.
        </div>
      ) : null}

      <div
        className={`rounded-xl border p-4 ${invalidCustom ? 'border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/50' : 'border-indigo-200 bg-indigo-50 dark:border-indigo-900 dark:bg-indigo-950/30'}`}
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className={`text-sm font-semibold ${invalidCustom ? 'text-red-800 dark:text-red-200' : 'text-indigo-900 dark:text-indigo-100'}`}>
            {periodTitle}
          </p>
          <p className={`text-xs ${invalidCustom ? 'text-red-700 dark:text-red-300' : 'text-indigo-800/80 dark:text-indigo-200/80'}`}>
            {periodDetail}
          </p>
        </div>
      </div>

      <SummaryCards summary={summary} previousSummary={previousSummary} isLoading={isLoading} />

      <UploadCSV
        onUploadComplete={() => void onRefresh()}
        accountId={canUpload ? selectedAccountId : null}
        accountName={selectedAccount?.name}
      />

      {!canUpload && isAdmin ? (
        <p className="-mt-3 text-xs text-gray-500 dark:text-gray-400">
          Selecciona una cuenta concreta para importar un CSV (en “Todas las cuentas” no se puede importar).
        </p>
      ) : null}

      <FiltersBar
        search={filters.search}
        category={filters.category}
        dateRange={filters.dateRange}
        selectedMonth={selectedMonth}
        months={months}
        onMonthChange={onMonthChange}
        customStart={filters.customStart}
        customEnd={filters.customEnd}
        categories={categories}
        onSearchChange={(value) => updateFilter({ search: value })}
        onCategoryChange={(value) => updateFilter({ category: value })}
        onDateRangeChange={(value) => updateFilter({ dateRange: value })}
        onCustomStartChange={(value) => updateFilter({ customStart: value })}
        onCustomEndChange={(value) => updateFilter({ customEnd: value })}
        onRefresh={() => void onRefresh()}
        isFetching={isFetching}
        hasFilters={hasFilters}
        onResetFilters={resetFilters}
      />

      {invalidCustom ? (
        <div
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-200"
        >
          <p className="font-semibold">Rango personalizado no válido</p>
          <p className="mt-1 text-sm">
            Completa la fecha de inicio y la de fin, con la anterior o igual a la final, para ver los datos.
          </p>
        </div>
      ) : (
        <>
          <Suspense
            fallback={
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <Skeleton className="h-80 rounded-2xl" />
                <Skeleton className="h-80 rounded-2xl" />
              </div>
            }
          >
            <DashboardCharts byCategory={byCategory} palette={palette} isLoading={isLoading} />
          </Suspense>

          <MovementsTable
            movements={movements}
            total={total}
            page={page}
            pageCount={pageCount}
            sort={sort}
            order={order}
            onSortChange={onSortChange}
            onPageChange={onPageChange}
            onEdit={onEdit}
            onDelete={onDelete}
            onRecategorize={onRecategorize}
            onCreate={onCreate}
            categories={categories}
            palette={palette}
            accountNameById={Object.fromEntries(accounts.map((account) => [account.id, account.name]))}
            isLoading={isLoading}
            isFetching={isFetching}
          />
        </>
      )}
    </div>
  );
}