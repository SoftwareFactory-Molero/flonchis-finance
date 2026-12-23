import type { Movement } from '../types';

const CSV_HEADER = 'date,description,category,amount,value_date,extra';

export function escapeCsvValue(value: unknown): string {
  const valueText = value == null ? '' : String(value);
  return /[",\r\n]/.test(valueText) ? `"${valueText.replace(/"/g, '""')}"` : valueText;
}

export function movementsToCsv(movements: Movement[]): string {
  const rows = movements.map((movement) =>
    [
      movement.date,
      movement.description,
      movement.category ?? '',
      movement.amount,
      movement.value_date ?? '',
      movement.extra ?? '',
    ]
      .map(escapeCsvValue)
      .join(','),
  );
  return [CSV_HEADER, ...rows].join('\r\n');
}

export function downloadCsv(filename: string, csv: string): void {
  const blob = new Blob([`\ufeff${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}