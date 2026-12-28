import { describe, expect, it } from 'vitest';
import { AURA_IN, AURA_OUT, signedDistance, stepPower } from '../../src/components/hero/aura-gl';

describe('signedDistance', () => {
  it('is positive outside the shape and negative inside', () => {
    const w = 9;
    const h = 7;
    const alpha = new Uint8Array(w * h);
    for (let y = 2; y <= 4; y++) for (let x = 3; x <= 5; x++) alpha[y * w + x] = 255;
    const d = signedDistance(alpha, w, h);
    expect(d[3 * w + 4]).toBe(-2); // centre of the 3x3 block
    expect(d[3 * w + 3]).toBe(-1);
    expect(d[3 * w + 1]).toBe(2);
    expect(d[0]).toBeCloseTo(Math.hypot(3, 2));
  });

  it('stays finite when a column or the whole picture is empty', () => {
    expect([...signedDistance(new Uint8Array(12), 4, 3)].every(Number.isFinite)).toBe(true);
  });
});

describe('stepPower', () => {
  it('opens and closes in its set time, clamped to 0..1', () => {
    expect(stepPower(0, true, AURA_IN / 2)).toBeCloseTo(0.5);
    expect(stepPower(1, false, AURA_OUT / 2)).toBeCloseTo(0.5);
    expect(stepPower(0.9, true, 5)).toBe(1);
    expect(stepPower(0.1, false, 5)).toBe(0);
  });
});
