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
