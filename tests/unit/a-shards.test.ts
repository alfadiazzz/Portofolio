import { describe, expect, it } from 'vitest';
import { A_COUNTER, A_SHARDS, A_ZOOM_ORIGIN } from '../../src/components/intro/a-shards';

const pts = (s: string) => s.trim().split(/\s+/).map((p) => p.split(',').map(Number));

describe('A shards', () => {
  it('has two legs and a crossbar wedge as polygons inside the 100x100 box', () => {
    expect(A_SHARDS).toHaveLength(3);
    for (const s of [...A_SHARDS, A_COUNTER]) {
      const p = pts(s);
      expect(p.length).toBeGreaterThanOrEqual(4);
      for (const [x, y] of p) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(100);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThanOrEqual(100);
      }
    }
  });
});

/** Even-odd ray casting: is (x, y) inside the polygon? */
function inside([x, y]: number[], poly: number[][]): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

describe('intro zoom origin', () => {
  it('sits on the crossbar wedge, not in the counter', () => {
    const o = [A_ZOOM_ORIGIN.x, A_ZOOM_ORIGIN.y];
    expect(inside(o, pts(A_SHARDS[1]))).toBe(true);
    expect(inside(o, pts(A_COUNTER))).toBe(false);
  });
});
