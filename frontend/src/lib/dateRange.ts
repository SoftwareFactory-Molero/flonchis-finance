export type DateRange = 'all' | '7d' | '30d' | '90d' | 'custom';

export interface DateRangeValue {
  start?: string;
  end: string;
}

export interface PreviousRange {
  start: string;
  end: string;
}

export interface DashboardFilterParams {
  page: number;
  pageSize: number;
  accountId: number | '';
  search: string;
  category: string;
  dateRange: DateRange;
  customStart: string;
  customEnd: string;
  sort?: 'date' | 'amount' | 'description';
  order?: 'asc' | 'desc';
}

export function toLocalDateISO(date: Date): string {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

export function addDaysISO(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

export function diffInDaysISO(startIso: string, endIso: string): number {
  const [startYear, startMonth, startDay] = startIso.split('-').map(Number);
  const [endYear, endMonth, endDay] = endIso.split('-').map(Number);
  const start = Date.UTC(startYear, startMonth - 1, startDay);
  const end = Date.UTC(endYear, endMonth - 1, endDay);
  return Math.round((end - start) / 86_400_000);
}

export function getDateRange(
  range: DateRange,
  now: Date = new Date(),
  customStart = '',
  customEnd = '',
): DateRangeValue {
  const end = toLocalDateISO(now);
  if (range === 'custom') {
    const result: DateRangeValue = { end: customEnd || end };
    if (customStart) result.start = customStart;
    return result;
  }

  if (range === 'all') return { end };

  const days = range === '7d' ? 7 : range === '30d' ? 30 : 90;
  return { start: addDaysISO(end, -(days - 1)), end };
}

export function getPreviousRange(
  range: DateRange,
  now: Date = new Date(),
  customStart = '',
  customEnd = '',
): PreviousRange | null {
  if (range === 'all') return null;

  const current = getDateRange(range, now, customStart, customEnd);
  if (!current.start) return null;

  if (range === 'custom') {
    const days = diffInDaysISO(current.start, current.end) + 1;
    const end = addDaysISO(current.start, -1);
    return { start: addDaysISO(end, -(days - 1)), end };
  }

  const days = range === '7d' ? 7 : range === '30d' ? 30 : 90;
  const end = addDaysISO(current.start, -1);
  return { start: addDaysISO(end, -(days - 1)), end };
}

export function buildDashboardParams(
  filters: DashboardFilterParams,
  now: Date = new Date(),
): Record<string, string> {
  const params: Record<string, string> = {
    page: String(filters.page),
    page_size: String(filters.pageSize),
  };

  if (filters.accountId !== '' && filters.accountId != null) {
    params.account_id = String(filters.accountId);
  }
  const search = filters.search.trim();
  if (search) params.search = search;
  const category = filters.category.trim();
  if (category) params.category = category;

  const range = getDateRange(
    filters.dateRange,
    now,
    filters.customStart,
    filters.customEnd,
  );
  if (range.start) params.start_date = range.start;
  if (range.end) params.end_date = range.end;

  if (filters.sort) params.sort = filters.sort;
  if (filters.order) params.order = filters.order;

  return params;
}

export function getPageCount(total: number, pageSize: number): number {
  return Math.max(1, Math.ceil(total / pageSize));
}

export function clampPage(page: number, pageCount: number, pageSize: number): number {
  const max = getPageCount(pageCount * pageSize, pageSize);
  return Math.min(Math.max(1, page), max);
}