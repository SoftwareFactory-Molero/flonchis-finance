import { describe, expect, it } from 'vitest';
import type { Movement } from '../types';
import { escapeCsvValue, movementsToCsv } from './csv';

const movement: Movement = {
  id: 1,
  account_id: 1,
  date: '2026-12-23',
  value_date: null,
  description: 'Compra, con comilla " y salto\nlinea',
  extra: null,
  amount: -12.34,
  balance: 1000,
  category: 'Supermercado',
  hash: 'abc',
};

describe('csv', () => {
  it('escapa comas, comillas y saltos de línea', () => {
    expect(escapeCsvValue('simple')).toBe('simple');
    expect(escapeCsvValue('a,b')).toBe('"a,b"');
    expect(escapeCsvValue('a"b')).toBe('"a""b"');
    expect(escapeCsvValue('a\nb')).toBe('"a\nb"');
    expect(escapeCsvValue(null)).toBe('');
  });

  it('genera el CSV con cabecera y filas', () => {
    const csv = movementsToCsv([movement]);
    expect(csv.startsWith('date,description,category,amount,value_date,extra\r\n')).toBe(true);
    expect(csv).toContain('"Compra, con comilla "" y salto\nlinea"');
    expect(csv).toContain('-12.34');
  });
});