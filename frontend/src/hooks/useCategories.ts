import { useQuery } from '@tanstack/react-query';
import { categories } from '../api/client';
import type { Category, User } from '../types';

export function useCategories(user: User | null) {
  const list = useQuery({
    queryKey: ['categories', 'list'],
    enabled: Boolean(user),
    queryFn: categories.list,
    staleTime: 30_000,
  });
  const palette = useQuery({
    queryKey: ['categories', 'palette'],
    enabled: Boolean(user),
    queryFn: categories.palette,
    staleTime: 30_000,
  });

  return {
    categoriesList: list.data ?? [] as Category[],
    palette: palette.data ?? {},
    isLoading: list.isLoading || palette.isLoading,
    error: list.error ?? palette.error,
  };
}