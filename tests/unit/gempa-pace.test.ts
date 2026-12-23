import { describe, expect, it } from 'vitest';
import { createPace } from '../../src/components/gempa/pace';

/** Feeds the gaps and returns after how many of them the pace asked for fewer pixels, or null. */
const after = (gaps: (number | null)[]) => {
  const pace = createPace();
  const i = gaps.findIndex((gap) => pace.tooSlow(gap));
  return i < 0 ? null : i + 1;
};
const many = (n: number, gap: number) => Array.from({ length: n }, () => gap);

describe('penjaga kelancaran', () => {
  it('meminta kerapatan turun setelah puluhan bingkai lambat, tidak sebelumnya', () => {
    const n = after(many(200, 33));
    expect(n).toBeGreaterThanOrEqual(30);
    expect(n).toBeLessThanOrEqual(80);
  });
  it('diam pada 60 dan 45 bingkai per detik', () => {
    expect(after(many(1000, 16.7))).toBeNull();
    expect(after(many(1000, 22))).toBeNull();
  });
  it('beberapa bingkai macet tidak dihitung sebagai lambat', () => {
    expect(after(Array.from({ length: 1000 }, (_, i) => (i % 4 ? 16.7 : 120)))).toBeNull();
  });
  it('bingkai pertama saat memuat tidak dihitung', () => {
    const start = many(8, 300);
    expect(after([...start, ...many(1000, 16.7)])).toBeNull();
    expect(after([...start, ...many(25, 33)])).toBeNull();
  });
  it('jeda tanpa gerak atau tab tersembunyi tidak menambah hitungan', () => {
    expect(after(Array.from({ length: 1000 }, () => null))).toBeNull();
    const slow = many(200, 33);
    expect(after(slow.flatMap((gap) => [gap, null]))).toBe(2 * after(slow)! - 1);
  });
  it('tetap menjaga setelah awal yang lancar', () => {
    expect(after([...many(500, 16.7), ...many(200, 40)])).not.toBeNull();
  });
});
