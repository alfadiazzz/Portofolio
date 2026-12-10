import { describe, expect, it } from 'vitest';
import { lerpPath, RIBBON_DESKTOP, RIBBON_MOBILE, dashFor } from '../../src/components/hero/ribbon-paths';

const nums = (d: string) => d.match(/-?\d*\.?\d+/g)!.map(Number);

describe('lerpPath', () => {
  it('returns the endpoints at t=0 and t=1', () => {
    expect(lerpPath('M 0 0 C 10 10, 20 20, 30 30', 'M 10 0 C 20 10, 30 40, 50 30', 0)).toBe('M 0 0 C 10 10, 20 20, 30 30');
    expect(nums(lerpPath('M 0 0 C 10 10, 20 20, 30 30', 'M 10 0 C 20 10, 30 40, 50 30', 1))).toEqual([10, 0, 20, 10, 30, 40, 50, 30]);
  });
  it('interpolates every number', () => {
    expect(nums(lerpPath('M 0 0 L 10 20', 'M 10 10 L 30 40', 0.5))).toEqual([5, 5, 20, 30]);
  });
  it('throws on mismatched shapes', () => {
    expect(() => lerpPath('M 0 0 L 1 1', 'M 0 0', 0.5)).toThrow();
  });
});

describe('ribbon shapes', () => {
  for (const [name, set] of Object.entries({ RIBBON_DESKTOP, RIBBON_MOBILE }))
    it(`${name}: morph pair has identical structure and stays near the 400x500 frame`, () => {
      const [a, b] = set.paths;
      expect(a.replace(/-?\d*\.?\d+/g, '#')).toBe(b.replace(/-?\d*\.?\d+/g, '#'));
      for (const d of set.paths) {
        const n = nums(d);
        n.forEach((v, i) => {
          if (i % 2 === 0) expect(v).toBeGreaterThanOrEqual(-60), expect(v).toBeLessThanOrEqual(460);
          else expect(v).toBeGreaterThanOrEqual(-60), expect(v).toBeLessThanOrEqual(560);
        });
      }
      expect(set.width).toBeGreaterThan(0);
    });
  it('mobile ribbon is simpler (fewer segments) than desktop', () => {
    expect(RIBBON_MOBILE.paths[0].split('C').length).toBeLessThan(RIBBON_DESKTOP.paths[0].split('C').length);
  });
});

describe('dashFor', () => {
  it('moves a single segment from before the start to past the end', () => {
    const start = dashFor(1000, 300, 0);
    const end = dashFor(1000, 300, 1);
    expect(start.dasharray).toBe('300 1300');
    expect(start.dashoffset).toBe(300);
    expect(end.dashoffset).toBe(-1000);
    expect(dashFor(1000, 300, 0.5).dashoffset).toBeCloseTo(-350);
  });
});
