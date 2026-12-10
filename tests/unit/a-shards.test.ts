import { describe, expect, it } from 'vitest';
import { A_COUNTER, A_SHARDS } from '../../src/components/intro/a-shards';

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
