import { describe, expect, it } from 'vitest';
import { scrollEaseOutExpo, velocityDynamics } from '../../src/lib/smooth-scroll';

describe('scrollEaseOutExpo', () => {
  it('starts at 0, reaches 1, and eases out monotonically', () => {
    expect(scrollEaseOutExpo(0)).toBeCloseTo(0, 5);
    expect(scrollEaseOutExpo(1)).toBe(1);
    // Fast initial launch (>85% complete halfway through) for floating landing feel
    expect(scrollEaseOutExpo(0.5)).toBeGreaterThan(0.95);
    let prev = 0;
    for (let t = 0.05; t <= 1; t += 0.05) {
      const v = scrollEaseOutExpo(t);
      expect(v).toBeGreaterThanOrEqual(prev);
      prev = v;
    }
  });
});

describe('velocityDynamics', () => {
  it('stays neutral at rest', () => {
    expect(velocityDynamics(0)).toEqual({
      marqueeRate: 1,
      stripRate: 1,
      skewDeg: -0,
    });
  });

  it('accelerates marquee and tools strip smoothly and caps maximum rate and skew', () => {
    const mid = velocityDynamics(20);
    expect(mid.marqueeRate).toBeGreaterThan(2);
    expect(mid.stripRate).toBeGreaterThan(1.5);
    expect(mid.skewDeg).toBeLessThan(0);

    const fastDown = velocityDynamics(500);
    expect(fastDown.marqueeRate).toBeCloseTo(4.2, 5);
    expect(fastDown.stripRate).toBeCloseTo(3.2, 5);
    expect(fastDown.skewDeg).toBe(-3.5);

    const fastUp = velocityDynamics(-500);
    expect(fastUp.marqueeRate).toBeCloseTo(4.2, 5);
    expect(fastUp.skewDeg).toBe(3.5);
  });
});
