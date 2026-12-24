import { useQuery } from '@tanstack/react-query';
import { dashboard } from '../api/client';

export function useDashboardMonths(accountId: number | '') {
  return useQuery({
    queryKey: ['dashboard', 'months', accountId],
    queryFn: () => dashboard.months(accountId),
    staleTime: 30_000,
  });
}