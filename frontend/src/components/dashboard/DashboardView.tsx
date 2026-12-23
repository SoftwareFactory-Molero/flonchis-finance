import { lazy, Suspense } from 'react';
import type { Category, DashboardSummary, Movement } from '../../types';
import type { DashboardFilters } from '../../hooks/useDashboard';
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
  const hasFilters =
    filters.search !== '' ||
    filters.category !== '' ||
    filters.dateRange !== 'all' ||
    filters.customStart !== '' ||
    filters.customEnd !== '';

  const updateFilter = (patch: Partial<DashboardFilters>) => {
    onFilterChange(patch);
    onPageChange(1);
  };

  const resetFilters = () => {
    updateFilter({
      search: '',
      category: '',
      dateRange: 'all',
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
    </div>
  );
}