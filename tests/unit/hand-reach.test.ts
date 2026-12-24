import { describe, expect, it } from 'vitest';
import { SPIN, spinView } from '../../src/components/contact/handReach';

/** On-screen width of the envelope's frame `f` once stretched, from the same width model as the render. */
const drawn = (v: { frame: number; sx: number }) => {
  const a = (SPIN[v.frame]! / 180) * Math.PI;
  return v.sx * (Math.abs(Math.cos(a)) + 0.05 * Math.abs(Math.sin(a)));
};

describe('spinView', () => {
  it('draws a rendered angle as that frame, untouched', () => {
    const { a, mix } = spinView(SPIN[7]!);
    expect(a.frame).toBe(7);
    expect(a.sx).toBeCloseTo(1);
    expect(a.px).toBeCloseTo(0);
    expect(mix).toBeCloseTo(0);
  });

  it('keeps both frames on one outline and never jumps between neighbouring angles', () => {
    let prev = spinView(-0.25);
    for (let ry = 0; ry <= 720; ry += 0.25) {
      const v = spinView(ry);
      expect(v.a.frame).toBeLessThan(SPIN.length);
      expect(v.b.frame).toBe((v.a.frame + 1) % SPIN.length);
      expect(drawn(v.a)).toBeCloseTo(drawn(v.b), 6);
      expect(Math.abs(drawn(v.a) - drawn(prev.a))).toBeLessThan(0.006);
      prev = v;
    }
  });
});
