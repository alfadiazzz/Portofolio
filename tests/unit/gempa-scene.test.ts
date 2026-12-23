import { describe, expect, it } from 'vitest';
import { farToNear, floodRadius } from '../../src/components/gempa/scene';
import { KEYS, matrix, project } from '../../src/lib/gempa/camera';
import { yearOf } from '../../src/lib/gempa/data';

describe('gempa 3D scene', () => {
  it('waktu gempa menjadi tahun desimal', () => {
    expect(yearOf(Date.UTC(1970, 0))).toBe(1970);
    expect(yearOf(Date.UTC(2004, 11, 26, 1))).toBeCloseTo(2004.984, 3);
    expect(yearOf(Date.UTC(2026, 11, 31, 23))).toBeLessThan(2027);
  });

  it('titik digambar dari yang jauh ke yang dekat, sesuai kedalaman yang sedang tampil', () => {
    const { tilt, f, ex } = KEYS.desktop;
    const view = { w: 1440, h: 900, f, ex };
    const spots = [
      [96, 3.3, 30],
      [123.4, -7.1, 642],
      [135, -3, 20],
      [110, -9, 300],
      [123.4, -7.1, 10],
    ];
    for (const fall of [0, 1]) {
      const order = farToNear(matrix(tilt, view), spots, fall, [0, 1, 2, 3, 4]);
      const away = order.map((i) => project(tilt, view, spots[i][0], spots[i][1], spots[i][2] * fall).fw);
      expect([...order].sort()).toEqual([0, 1, 2, 3, 4]);
      expect(away).toEqual([...away].sort((a, b) => b - a));
    }
  });

  it('titik Aceh tumbuh dari ukurannya sampai menutup seluruh layar', () => {
    for (const [x, y] of [[-600, 180], [40, 320], [700, 450]]) {
      const radius = (e: number) => floodRadius(x, y, 1440, 900, 30, e);
      expect(radius(0)).toBe(30);
      const steps = Array.from({ length: 51 }, (_, i) => radius(i / 50));
      steps.forEach((r, i) => i && expect(r).toBeGreaterThanOrEqual(steps[i - 1]));
      const corner = Math.max(...[[0, 0], [1440, 0], [0, 900], [1440, 900]].map(([cx, cy]) => Math.hypot(cx - x, cy - y)));
      expect(radius(1)).toBeGreaterThan(corner + 1);
      // Even from off screen it shows early, so the scroll never looks stuck.
      expect(radius(0.2)).toBeGreaterThan(Math.max(0, -x));
    }
  });
});
