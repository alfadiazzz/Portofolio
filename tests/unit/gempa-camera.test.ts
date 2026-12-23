import { describe, expect, it } from 'vitest';
import { KEYS, camAt, fitAbove, matrix, project } from '../../src/lib/gempa/camera';

const V = { w: 1440, h: 900, f: KEYS.desktop.f, ex: KEYS.desktop.ex };
const M = { w: 390, h: 844, f: KEYS.phone.f, ex: KEYS.phone.ex };

describe('gempa camera', () => {
  it('peta memuat Aceh sampai Papua', () => {
    for (const [k, v] of [['desktop', V], ['phone', M]] as const) {
      const c = camAt(k, 0);
      expect(project(c, v, 95.3, 5.5, 0).x).toBeGreaterThan(-0.03 * v.w);
      expect(project(c, v, 141, -6, 0).x).toBeLessThan(1.03 * v.w);
    }
  });

  it('gempa terdalam terlihat saat menyelam', () => {
    for (const [k, v] of [['desktop', V], ['phone', M]] as const) {
      const p = project(camAt(k, 2), v, 123.4, -7.1, 642);
      expect(p.x).toBeGreaterThan(0);
      expect(p.x).toBeLessThan(v.w);
      expect(p.y).toBeGreaterThan(v.h * 0.5);
      expect(p.y).toBeLessThan(v.h * 0.95);
    }
  });

  it('matriks sama dengan project', () => {
    const c = camAt('desktop', 1.4);
    const m = matrix(c, V);
    const q = [123.4, -7.1, 300, 1];
    const o = [0, 1, 2, 3].map((r) => q.reduce((s, n, i) => s + m[i * 4 + r] * n, 0));
    const p = project(c, V, 123.4, -7.1, 300);
    expect(((o[0] / o[3] + 1) / 2) * V.w).toBeCloseTo(p.x, 1);
    expect(((1 - o[1] / o[3]) / 2) * V.h).toBeCloseTo(p.y, 1);
    expect(o[3]).toBeCloseTo(p.fw, 4);
  });

  it('kedalaman clip space naik bersama jarak dan tetap di dalam -1..1', () => {
    const c = KEYS.desktop.map;
    const m = matrix(c, V);
    const ndcZ = (lon: number, lat: number, depth: number) => {
      const q = [lon, lat, depth, 1];
      const at = (r: number) => q.reduce((s, n, i) => s + m[i * 4 + r] * n, 0);
      return at(2) / at(3);
    };
    const near = ndcZ(c.lon, c.lat, 0);
    const far = ndcZ(c.lon, c.lat, 642);
    expect(far).toBeGreaterThan(near);
    expect(near).toBeGreaterThan(-1);
    expect(far).toBeLessThan(1);
  });

  it('camAt tepat di titik kunci dan dibatasi', () => {
    expect(camAt('desktop', 1)).toEqual(KEYS.desktop.tilt);
    expect(camAt('desktop', 9)).toEqual(KEYS.desktop.dive);
    expect(camAt('phone', -3)).toEqual(KEYS.phone.map);
  });

  it('kamera HP naik dulu, lalu mundur, sampai titik terdalam di atas teks', () => {
    const deep = [123.4, -7.1, 642] as const;
    const y = (c: typeof KEYS.phone.dive, v: typeof M) => project(c, v, ...deep).y;
    const { dive } = KEYS.phone;
    expect(fitAbove(dive, M, 600, [deep])).toEqual(dive);
    const lifted = fitAbove(dive, M, 470, [deep]);
    expect(lifted.dist).toBe(dive.dist);
    expect(y(lifted, M)).toBeCloseTo(470, 0);
    const small = { ...M, w: 360, h: 560 };
    const far = fitAbove(dive, small, 300, [deep]);
    expect(far.dist).toBeGreaterThan(dive.dist);
    expect(far.cy).toBeCloseTo(0.1, 5);
    expect(y(far, small)).toBeCloseTo(300, 0);
    // No room at all: a bounded camera, not a speck.
    expect(fitAbove(dive, small, 20, [deep]).dist).toBeLessThanOrEqual(1.8 * dive.dist);
  });

  it('interpolasi memakai smoothstep', () => {
    const { map, tilt } = KEYS.desktop;
    expect(camAt('desktop', 0.25).dist).toBeCloseTo(map.dist + (tilt.dist - map.dist) * 0.15625, 8);
  });
});
