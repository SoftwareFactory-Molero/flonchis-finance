import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { dashboard, movements as movementsApi } from '../api/client';
import type {
  CategoryStat,
  DashboardSummary,
  Movement,
  MovementInput,
} from '../types';
import { buildDashboardParams, getPreviousRange, type DateRange } from '../lib/dateRange';
import { errorMessage } from '../lib/errors';

export interface DashboardFilters {
  search: string;
  category: string;
  dateRange: DateRange;
  selectedMonth: string;
  customStart: string;
  customEnd: string;
}

export interface DashboardQueryOptions {
  filters: DashboardFilters;
  page: number;
  pageSize?: number;
  accountId: number | '';
  sort: 'date' | 'amount' | 'description';
  order: 'asc' | 'desc';
  periodReady?: boolean;
}

export interface UseDashboardResult {
  summary: DashboardSummary | undefined;
  previousSummary: DashboardSummary | undefined;
  byCategory: CategoryStat[];
  movements: Movement[];
  total: number;
  isLoading: boolean;
  isFetching: boolean;
  error: string | null;
  refetch: () => Promise<void>;
  createMovement: (input: MovementInput) => Promise<Movement>;
  updateMovement: (id: number, input: MovementInput) => Promise<Movement>;
  deleteMovement: (id: number) => Promise<void>;
  recategorizeMovement: (id: number, category: string) => Promise<Movement>;
  isMutating: boolean;
}

const EMPTY_SUMMARY: DashboardSummary = { income: 0, expenses: 0, savings: 0 };

export function useDashboard(options: DashboardQueryOptions): UseDashboardResult {
  const {
    filters,
    page,
    pageSize = 50,
    accountId,
    sort,
    order,
    periodReady = true,
  } = options;
  const queryClient = useQueryClient();

  const params = buildDashboardParams(
    {
      page,
      pageSize,
      accountId,
      search: filters.search,
      category: filters.category,
      dateRange: filters.dateRange,
      selectedMonth: filters.selectedMonth,
      customStart: filters.customStart,
      customEnd: filters.customEnd,
      sort,
      order,
    },
    new Date(),
  );

  const summary = useQuery({
    queryKey: ['dashboard', 'summary', params],
    queryFn: () => dashboard.summary(params),
    staleTime: 30_000,
    enabled: periodReady,
  });

  const byCategory = useQuery({
    queryKey: ['dashboard', 'by-category', params],
    queryFn: () => dashboard.byCategory(params),
    staleTime: 30_000,
    enabled: periodReady,
  });

  const movementsQuery = useQuery({
    queryKey: ['dashboard', 'movements', params],
    queryFn: () => movementsApi.listPage(params),
    staleTime: 30_000,
    enabled: periodReady,
  });

  const previous = periodReady
    ? getPreviousRange(
        filters.dateRange,
        new Date(),
        filters.selectedMonth,
        filters.customStart,
        filters.customEnd,
      )
    : null;

  const previousSummary = useQuery({
    queryKey: ['dashboard', 'previous-summary', params, previous?.start ?? '', previous?.end ?? ''],
    enabled: periodReady && Boolean(previous),
    queryFn: () =>
      dashboard.summary({
        ...params,
        page: '1',
        page_size: '1',
        start_date: previous!.start,
        end_date: previous!.end,
      }),
    staleTime: 30_000,
  });

  const createMutation = useMutation({
    mutationFn: (input: MovementInput) => movementsApi.create(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, input }: { id: number; input: MovementInput }) =>
      movementsApi.update(id, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => movementsApi.remove(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const recategorizeMutation = useMutation({
    mutationFn: ({ id, category }: { id: number; category: string }) =>
      movementsApi.updateCategory(id, category),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const error = summary.error ?? byCategory.error ?? movementsQuery.error ?? previousSummary.error;
  const isLoading =
    !periodReady ||
    summary.isLoading ||
    byCategory.isLoading ||
    movementsQuery.isLoading ||
    previousSummary.isLoading;

  const refetch = async () => {
    await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  return {
    summary: summary.data ?? EMPTY_SUMMARY,
    previousSummary: previousSummary.data ?? EMPTY_SUMMARY,
    byCategory: byCategory.data ?? [],
    movements: movementsQuery.data?.items ?? [],
    total: movementsQuery.data?.total ?? 0,
    isLoading,
    isFetching:
      summary.isFetching || byCategory.isFetching || movementsQuery.isFetching || previousSummary.isFetching,
    error: error ? errorMessage(error, 'No se pudieron cargar los datos') : null,
    refetch,
    createMovement: createMutation.mutateAsync,
    updateMovement: (id, input) => updateMutation.mutateAsync({ id, input }),
    deleteMovement: async (id) => {
      await deleteMutation.mutateAsync(id);
    },
    recategorizeMovement: (id, category) => recategorizeMutation.mutateAsync({ id, category }),
    isMutating:
      createMutation.isPending ||
      updateMutation.isPending ||
      deleteMutation.isPending ||
      recategorizeMutation.isPending,
  };
}