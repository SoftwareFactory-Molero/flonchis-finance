export function formatSignedMoney(value: number): string {
  if (value === 0) return '€0.00';
  const sign = value > 0 ? '+' : '-';
  return `${sign}€${Math.abs(value).toFixed(2)}`;
}

export function formatMoney(value: number): string {
  return `€${Math.abs(value).toFixed(2)}`;
}

export function formatDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-');
  if (!year || !month || !day) return isoDate;
  return `${day}/${month}/${year}`;
}

export function formatPercent(current: number, previous: number): string | null {
  if (previous === 0) return null;
  const change = ((current - previous) / Math.abs(previous)) * 100;
  const sign = change >= 0 ? '+' : '';
  return `${sign}${change.toFixed(1)}%`;
}