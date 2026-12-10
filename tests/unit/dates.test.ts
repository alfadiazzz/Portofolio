import { describe, it, expect } from 'vitest';
import { formatMonth, formatRange } from '../../src/lib/dates';

describe('dates', () => {
  it('formats YYYY-MM per locale', () => {
    expect(formatMonth('2025-08', 'en')).toBe('Aug 2025');
    expect(formatMonth('2025-08', 'id')).toBe('Agu 2025');
  });
  it('passes through non-date strings', () => {
    expect(formatMonth('Fixture', 'en')).toBe('Fixture');
  });
  it('formats ranges with open end', () => {
    expect(formatRange('2025-08', undefined, 'en', 'present')).toBe('Aug 2025 – present');
    expect(formatRange('2025-08', undefined, 'id', 'sekarang')).toBe('Agu 2025 – sekarang');
    expect(formatRange('2023-01', '2024-06', 'en', 'present')).toBe('Jan 2023 – Jun 2024');
  });
});

describe('month validation', () => {
  it('rejects month 00 and 13', async () => {
    const { MONTH_RE } = await import('../../src/lib/dates');
    expect(MONTH_RE.test('2025-01')).toBe(true);
    expect(MONTH_RE.test('2025-12')).toBe(true);
    expect(MONTH_RE.test('2025-00')).toBe(false);
    expect(MONTH_RE.test('2025-13')).toBe(false);
    expect(formatMonth('2025-13', 'en')).toBe('2025-13');
  });
  it('uses the static Indonesian month table', () => {
    expect(formatMonth('2024-05', 'id')).toBe('Mei 2024');
    expect(formatMonth('2024-12-01', 'id')).toBe('Des 2024');
  });
});
