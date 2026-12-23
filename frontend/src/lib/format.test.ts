import { describe, expect, it } from 'vitest';
import { formatDate, formatPercent, formatSignedMoney } from './format';

describe('format', () => {
  it('formatea importes con signo y dos decimales', () => {
    expect(formatSignedMoney(-12.34)).toBe('-€12.34');
    expect(formatSignedMoney(12.34)).toBe('+€12.34');
    expect(formatSignedMoney(0)).toBe('€0.00');
  });

  it('formatea fechas ISO como dd/mm/aaaa', () => {
    expect(formatDate('2026-12-23')).toBe('23/12/2026');
  });

  it('calcula porcentajes de variación y protege divisiones por cero', () => {
    expect(formatPercent(120, 100)).toBe('+20.0%');
    expect(formatPercent(80, 100)).toBe('-20.0%');
    expect(formatPercent(10, 0)).toBeNull();
  });
});