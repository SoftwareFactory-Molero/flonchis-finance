export type DateRange = 'month' | 'custom';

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
  selectedMonth: string;
  customStart: string;
  customEnd: string;
  sort?: 'date' | 'amount' | 'description';
  order?: 'asc' | 'desc';
}

export function toLocalDateISO(date: Date): string {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

export function toMonthISO(date: Date = new Date()): string {
  return toLocalDateISO(date).slice(0, 7);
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

const MONTH_NAMES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

export function formatMonthLabel(month: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  if (!match) return month;
  const year = Number(match[1]);
  const monthNumber = Number(match[2]);
  if (monthNumber < 1 || monthNumber > 12) return month;
  const name = MONTH_NAMES[monthNumber - 1];
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${year}`;
}

export function getDateRange(
  range: DateRange,
  now: Date = new Date(),
  selectedMonth = '',
  customStart = '',
  customEnd = '',
): DateRangeValue {
  if (range === 'month') {
    return monthBounds(selectedMonth) ?? { end: toLocalDateISO(now) };
  }

  if (customStart && customEnd) return { start: customStart, end: customEnd };
  if (customEnd) return { end: customEnd };
  return { start: customStart, end: toLocalDateISO(now) };
}

function monthBounds(month: string): { start: string; end: string } | null {
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  if (!match) return null;
  const year = Number(match[1]);
  const monthNumber = Number(match[2]);
  if (monthNumber < 1 || monthNumber > 12) return null;
  const paddedMonth = String(monthNumber).padStart(2, '0');
  const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  return {
    start: `${year}-${paddedMonth}-01`,
    end: `${year}-${paddedMonth}-${String(lastDay).padStart(2, '0')}`,
  };
}

function previousMonthBounds(month: string): { start: string; end: string } | null {
  const bounds = monthBounds(month);
  if (!bounds) return null;
  const [year, monthNumber] = bounds.start.slice(0, 7).split('-').map(Number);
  const date = new Date(Date.UTC(year, monthNumber - 1, 1));
  date.setUTCMonth(date.getUTCMonth() - 1);
  const previousYear = date.getUTCFullYear();
  const previousMonth = date.getUTCMonth() + 1;
  const paddedMonth = String(previousMonth).padStart(2, '0');
  const lastDay = new Date(Date.UTC(previousYear, previousMonth, 0)).getUTCDate();
  return {
    start: `${previousYear}-${paddedMonth}-01`,
    end: `${previousYear}-${paddedMonth}-${String(lastDay).padStart(2, '0')}`,
  };
}

export function getPreviousRange(
  range: DateRange,
  now: Date = new Date(),
  selectedMonth = '',
  customStart = '',
  customEnd = '',
): PreviousRange | null {
  const current = getDateRange(range, now, selectedMonth, customStart, customEnd);
  if (!current.start) return null;

  if (range === 'custom') {
    if (!current.start || !current.end || current.start > current.end) return null;
    const days = diffInDaysISO(current.start, current.end) + 1;
    const end = addDaysISO(current.start, -1);
    return { start: addDaysISO(end, -(days - 1)), end };
  }

  return previousMonthBounds(selectedMonth);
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
    filters.selectedMonth,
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