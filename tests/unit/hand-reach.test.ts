import { describe, expect, it } from 'vitest';
import { HAND_FRAMES, handFrame } from '../../src/components/contact/handReach';

describe('handFrame', () => {
  it('starts relaxed, ends reaching and only moves forward', () => {
    expect(handFrame(0)).toBe(0);
    expect(handFrame(1)).toBe(HAND_FRAMES - 1);
    let prev = 0;
    for (let p = -0.2; p <= 1.2; p += 0.01) {
      const f = handFrame(p);
      expect(f).toBeGreaterThanOrEqual(prev);
      expect(f).toBeLessThan(HAND_FRAMES);
      prev = f;
    }
  });
});
