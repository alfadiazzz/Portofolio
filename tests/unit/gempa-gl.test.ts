import { describe, expect, it } from 'vitest';
import { bufferSize, createRenderer, motionAt, shakeFor } from '../../src/components/gempa/gl';

describe('gempa renderer', () => {
  it('getaran naik bersama magnitudo dan dibatasi', () => {
    expect(shakeFor(6.7)).toBeCloseTo(0.09, 5);
    expect(shakeFor(7.8)).toBeGreaterThan(shakeFor(7.0));
    expect(shakeFor(9.1)).toBeCloseTo(1.5, 1);
    expect(shakeFor(10)).toBe(1.5);
  });

  it('pergeseran paling jauh 5% tinggi layar, dan nol tanpa getaran', () => {
    const reach = (shake: number) => {
      const { sway, jolt } = motionAt(3, shake);
      return sway[0] + jolt[0];
    };
    expect(reach(0)).toBe(0);
    expect(reach(0.09)).toBeCloseTo(0.003, 6);
    expect(reach(1.5)).toBeCloseTo(0.05, 6);
    expect(reach(9)).toBeCloseTo(0.05, 6);
  });

  it('waktu dilipat, jadi presisi tidak hilang setelah lama', () => {
    for (const time of [0, 59, 86_400, 1e7]) {
      const m = motionAt(time, 1);
      for (const n of [m.outer, m.inner]) {
        expect(n).toBeGreaterThanOrEqual(0);
        expect(n).toBeLessThan(64);
      }
      for (const phase of [m.sway[1], m.jolt[1]]) expect(Math.abs(phase)).toBeLessThan(2 * Math.PI);
    }
  });

  it('butiran berganti paling cepat 12 kali per detik', () => {
    const seeds = Array.from({ length: 240 }, (_, i) => motionAt(5 + i / 240, 0).grain.join());
    const changes = seeds.filter((s, i) => i > 0 && s !== seeds[i - 1]).length;
    expect(changes).toBeGreaterThan(8);
    expect(changes).toBeLessThanOrEqual(12);
  });

  it('kerapatan kanvas dibatasi 1,5, dan 1 di HP yang layarnya kasar atau lambat', () => {
    expect(bufferSize(1440, 900, 2)).toEqual([2160, 1350]);
    expect(bufferSize(1440, 900, 1)).toEqual([1440, 900]);
    expect(bufferSize(390, 844, 3)).toEqual([585, 1266]);
    expect(bufferSize(844, 390, 2)).toEqual([1266, 585]);
    expect(bufferSize(390, 844, 1.5)).toEqual([390, 844]);
    expect(bufferSize(390, 844, 3, true)).toEqual([390, 844]);
    expect(bufferSize(1440, 900, 2, true)).toEqual([2160, 1350]);
    expect(bufferSize(0, 0, 2)).toBeNull();
  });

  it('null kalau WebGL tidak ada', () => {
    const none = { getContext: () => null } as unknown as HTMLCanvasElement;
    const broken = {
      getContext: () => {
        throw new Error('blocked');
      },
    } as unknown as HTMLCanvasElement;
    expect(createRenderer(none)).toBeNull();
    expect(createRenderer(broken)).toBeNull();
  });
});
