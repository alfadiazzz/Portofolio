import { describe, expect, it } from 'vitest';
import { SPIN_FRAMES, spinFrame } from '../../src/components/contact/handReach';

describe('spinFrame', () => {
  it('frame plus remainder always adds up to the real angle, within half a step', () => {
    const step = 360 / SPIN_FRAMES;
    for (let ry = -400; ry <= 800; ry += 1.7) {
      const { frame, rest } = spinFrame(ry);
      expect(frame).toBeGreaterThanOrEqual(0);
      expect(frame).toBeLessThan(SPIN_FRAMES);
      expect(Math.abs(rest)).toBeLessThanOrEqual(step / 2 + 1e-9);
      expect((((frame * step + rest - ry) % 360) + 540) % 360).toBeCloseTo(180);
    }
  });
});
