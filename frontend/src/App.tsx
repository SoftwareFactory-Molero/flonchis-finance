import { lazy, Suspense, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle,
  LayoutDashboard,
  LogOut,
  RefreshCw,
  Shield,
  Tags,
  Wallet,
  X,
} from 'lucide-react';
import Login from './components/Login';
import { DashboardView } from './components/dashboard/DashboardView';
import { ThemeToggle } from './components/ThemeToggle';
import { Button } from './components/ui/button';
import { useAuthSession } from './hooks/useAuthSession';
import { useCategories } from './hooks/useCategories';
import { useDashboard, type DashboardFilters } from './hooks/useDashboard';
import { useDashboardMonths } from './hooks/useDashboardMonths';
import { getPageCount, toMonthISO } from './lib/dateRange';
import { errorMessage } from './lib/errors';
import type { Movement, MovementInput, User } from './types';

const AdminPage = lazy(() => import('./components/AdminPage').then((module) => ({ default: module.default })));
const CategoriesPage = lazy(() =>
  import('./components/CategoriesPage').then((module) => ({ default: module.default })),
);
const MovementModal = lazy(() =>
  import('./components/MovementModal').then((module) => ({ default: module.default })),
);

type Page = 'dashboard' | 'categories' | 'admin';
type SortField = 'date' | 'amount' | 'description';
type SortOrder = 'asc' | 'desc';
type MovementModalState = { open: boolean; mode: 'create' | 'edit'; movement: Movement | null };
type Notice = { type: 'success' | 'error'; text: string } | null;

const PAGE_SIZE = 50;
const EMPTY_FILTERS: DashboardFilters = {
  search: '',
  category: '',
  dateRange: 'month',
  selectedMonth: '',
  customStart: '',
  customEnd: '',
};

export default function App() {
  const { user, accounts, authLoading, login, logout } = useAuthSession();
  const [currentPage, setCurrentPage] = useState<Page>('dashboard');
  const [selectedAccountId, setSelectedAccountId] = useState<number | ''>('');
  const [filters, setFilters] = useState<DashboardFilters>(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<SortField>('date');
  const [order, setOrder] = useState<SortOrder>('desc');
  const [movementModal, setMovementModal] = useState<MovementModalState>({
    open: false,
    mode: 'create',
    movement: null,
  });
  const [notice, setNotice] = useState<Notice>(null);

  const { categoriesList, palette } = useCategories(user);
  const { data: monthsData, isLoading: isMonthsLoading } = useDashboardMonths(selectedAccountId);
  const months = monthsData?.months ?? [];
  const latestMonth = months[0] ?? toMonthISO();
  const effectiveFilters: DashboardFilters =
    filters.dateRange === 'month'
      ? {
          ...filters,
          selectedMonth:
            filters.selectedMonth && months.includes(filters.selectedMonth)
              ? filters.selectedMonth
              : latestMonth,
        }
      : filters;
  const periodReady =
    !isMonthsLoading &&
    Boolean(effectiveFilters.selectedMonth) &&
    (filters.dateRange !== 'custom' ||
      (filters.customStart !== '' &&
        filters.customEnd !== '' &&
        filters.customStart <= filters.customEnd));
  const hasFilters =
    filters.search !== '' ||
    filters.category !== '' ||
    filters.dateRange === 'custom' ||
    filters.selectedMonth !== '';

  const dashboard = useDashboard({
    filters: effectiveFilters,
    page,
    pageSize: PAGE_SIZE,
    accountId: selectedAccountId,
    sort,
    order,
    periodReady,
  });

  useEffect(() => {
    if (!user) {
      setSelectedAccountId('');
      return;
    }
    setSelectedAccountId((current) => {
      if (current !== '' && user.accounts.some((account) => account.id === current)) return current;
      return user.is_admin ? '' : user.accounts[0]?.id ?? '';
    });
  }, [user]);

  useEffect(() => {
    if (!user) return;
    if (window.location.hash === '#admin' && user.is_admin) setCurrentPage('admin');
    else if (window.location.hash === '#categories') setCurrentPage('categories');
    else setCurrentPage('dashboard');
  }, [user]);

  useEffect(() => {
    if (dashboard.error && /401|No autenticado/i.test(dashboard.error)) void logout();
  }, [dashboard.error, logout]);

  const handleLogin = (nextUser: User) => {
    login(nextUser);
    setCurrentPage('dashboard');
    setNotice(null);
    window.location.hash = '';
  };

  const handleLogout = async () => {
    await logout();
    setSelectedAccountId('');
    setFilters(EMPTY_FILTERS);
    setPage(1);
    setMovementModal({ open: false, mode: 'create', movement: null });
    setNotice(null);
    window.location.hash = '';
  };

  const handleAccountChange = (value: string) => {
    setSelectedAccountId(value === '' ? '' : Number(value));
    setFilters((current) => ({
      ...current,
      dateRange: 'month',
      selectedMonth: '',
      customStart: '',
      customEnd: '',
    }));
    setPage(1);
  };

  const updateFilters = (patch: Partial<DashboardFilters>) => {
    setFilters((current) => ({ ...current, ...patch }));
    setPage(1);
  };

  const handleSortChange = (nextSort: SortField, nextOrder: SortOrder) => {
    setSort(nextSort);
    setOrder(nextOrder);
    setPage(1);
  };

  const handlePageChange = (nextPage: number) => {
    setPage(Math.max(1, nextPage));
  };

  const handleRecategorize = async (id: number, category: string) => {
    try {
      await dashboard.recategorizeMovement(id, category);
      setNotice({ type: 'success', text: 'Categoría actualizada.' });
    } catch (error) {
      setNotice({ type: 'error', text: errorMessage(error, 'No se pudo actualizar la categoría') });
    }
  };

  const handleDelete = async (movement: Movement) => {
    if (!window.confirm(`¿Eliminar el movimiento "${movement.description}" del ${movement.date}?`)) return;
    try {
      await dashboard.deleteMovement(movement.id);
      setNotice({ type: 'success', text: 'Movimiento eliminado.' });
    } catch (error) {
      setNotice({ type: 'error', text: errorMessage(error, 'No se pudo eliminar el movimiento') });
    }
  };

  const handleSubmitMovement = async (
    data: MovementInput,
    mode: 'create' | 'edit',
    movement: Movement | null,
  ) => {
    if (mode === 'edit' && movement) await dashboard.updateMovement(movement.id, data);
    else await dashboard.createMovement(data);
    setNotice({ type: 'success', text: mode === 'edit' ? 'Movimiento actualizado.' : 'Movimiento creado.' });
  };

  const navigate = (next: Page) => {
    setCurrentPage(next);
    window.location.hash = next === 'dashboard' ? '' : `#${next}`;
  };

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 dark:bg-gray-950">
        <div className="text-center">
          <RefreshCw className="mx-auto mb-4 h-12 w-12 animate-spin text-indigo-600 dark:text-indigo-400" />
          <p className="text-gray-600 dark:text-gray-300">Comprobando sesión...</p>
        </div>
      </div>
    );
  }

  if (!user) return <Login onLogin={handleLogin} />;

  const pageCount = getPageCount(dashboard.total, PAGE_SIZE);

  const pageLoading = (
    <div className="py-16 text-center text-sm text-gray-500 dark:text-gray-400">Cargando...</div>
  );

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 dark:bg-gray-950 dark:text-gray-100">
      <header className="sticky top-0 z-50 border-b border-gray-200 bg-white/85 backdrop-blur-lg dark:border-gray-800 dark:bg-gray-900/85">
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-gradient-to-br from-indigo-600 to-purple-600 p-2 shadow-lg">
                <Wallet className="h-6 w-6 text-white" />
              </div>
              <div>
                <h1 className="bg-gradient-to-r from-gray-900 to-gray-600 bg-clip-text text-2xl font-bold text-transparent dark:from-gray-100 dark:to-gray-400">
                  FlonchisFinance
                </h1>
                <p className="text-xs text-gray-500 dark:text-gray-400">Gestor de gastos personal</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <nav className="flex items-center gap-1 rounded-lg bg-gray-100 p-1 dark:bg-gray-800">
                <button
                  type="button"
                  onClick={() => navigate('dashboard')}
                  className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                    currentPage === 'dashboard'
                      ? 'bg-white text-gray-900 shadow-sm dark:bg-gray-950 dark:text-gray-100'
                      : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-100'
                  }`}
                >
                  <LayoutDashboard className="h-4 w-4" />
                  <span className="hidden sm:inline">Dashboard</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate('categories')}
                  className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                    currentPage === 'categories'
                      ? 'bg-white text-gray-900 shadow-sm dark:bg-gray-950 dark:text-gray-100'
                      : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-100'
                  }`}
                >
                  <Tags className="h-4 w-4" />
                  <span className="hidden sm:inline">Categorías</span>
                </button>
                {user.is_admin ? (
                  <button
                    type="button"
                    onClick={() => navigate('admin')}
                    className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                      currentPage === 'admin'
                        ? 'bg-white text-gray-900 shadow-sm dark:bg-gray-950 dark:text-gray-100'
                        : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-100'
                    }`}
                  >
                    <Shield className="h-4 w-4" />
                    <span className="hidden sm:inline">Admin</span>
                  </button>
                ) : null}
              </nav>

              <select
                value={selectedAccountId}
                onChange={(event) => handleAccountChange(event.target.value)}
                disabled={accounts.length === 0}
                aria-label="Cuenta"
                className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500 disabled:opacity-50 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100"
              >
                {user.is_admin ? <option value="">Todas las cuentas</option> : null}
                {accounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.name}
                  </option>
                ))}
                {accounts.length === 0 ? <option value="">Sin cuentas</option> : null}
              </select>

              <span className="hidden text-sm text-gray-700 lg:inline dark:text-gray-200">
                {user.display_name}
              </span>
              <ThemeToggle />
              <Button variant="outline" size="sm" onClick={handleLogout}>
                <LogOut className="mr-1 h-4 w-4" /> Salir
              </Button>
              <Button
                variant="outline"
                size="icon"
                onClick={() => void dashboard.refetch()}
                disabled={dashboard.isFetching}
                aria-label="Actualizar datos"
                title="Actualizar datos"
              >
                <RefreshCw className={`h-4 w-4 ${dashboard.isFetching ? 'animate-spin' : ''}`} />
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {notice ? (
          <div
            role="status"
            aria-live="polite"
            className={`flex items-start justify-between gap-3 rounded-xl border p-4 ${
              notice.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300'
                : 'border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300'
            }`}
          >
            <div className="flex items-start gap-2">
              {notice.type === 'success' ? (
                <CheckCircle className="mt-0.5 h-5 w-5 shrink-0" />
              ) : (
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
              )}
              <span className="font-medium">{notice.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Cerrar aviso"
              className="rounded-lg p-1 hover:bg-black/5 dark:hover:bg-white/10"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : null}

        {currentPage === 'admin' ? (
          user.is_admin ? (
            <Suspense fallback={pageLoading}>
              <AdminPage onBack={() => navigate('dashboard')} />
            </Suspense>
          ) : (
            <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center text-gray-600 dark:border-gray-800 dark:bg-gray-900 dark:text-gray-300">
              No tienes permisos de administrador.
            </div>
          )
        ) : currentPage === 'categories' ? (
          <Suspense fallback={pageLoading}>
            <CategoriesPage />
          </Suspense>
        ) : (
          <DashboardView
            accounts={accounts}
            selectedAccountId={selectedAccountId}
            isAdmin={user.is_admin}
            filters={effectiveFilters}
            onFilterChange={updateFilters}
            months={months}
            selectedMonth={effectiveFilters.selectedMonth}
            onMonthChange={(month) =>
              updateFilters({
                dateRange: 'month',
                selectedMonth: month,
                customStart: '',
                customEnd: '',
              })
            }
            hasFilters={hasFilters}
            page={page}
            onPageChange={handlePageChange}
            sort={sort}
            order={order}
            onSortChange={handleSortChange}
            summary={dashboard.summary}
            previousSummary={dashboard.previousSummary}
            byCategory={dashboard.byCategory}
            movements={dashboard.movements}
            total={dashboard.total}
            pageCount={pageCount}
            categories={categoriesList}
            palette={palette}
            isLoading={dashboard.isLoading}
            isFetching={dashboard.isFetching}
            error={dashboard.error}
            onRefresh={() => void dashboard.refetch()}
            onCreate={() => setMovementModal({ open: true, mode: 'create', movement: null })}
            onEdit={(movement) => setMovementModal({ open: true, mode: 'edit', movement })}
            onDelete={handleDelete}
            onRecategorize={handleRecategorize}
          />
        )}
      </main>

      <footer className="mx-auto max-w-7xl px-4 py-6 text-center text-sm text-gray-500 dark:text-gray-400">
        <p>FlonchisFinance · Gestor personal de gastos · 100% local</p>
      </footer>

      <Suspense fallback={null}>
        <MovementModal
          open={movementModal.open}
          mode={movementModal.mode}
          movement={movementModal.movement}
          accounts={accounts}
          categories={categoriesList}
          onClose={() => setMovementModal({ open: false, mode: 'create', movement: null })}
          onSubmit={handleSubmitMovement}
        />
      </Suspense>
    </div>
  );
}