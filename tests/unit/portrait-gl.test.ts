import { describe, expect, it } from 'vitest';
import {
  BURN_EDGE,
  TRAIL_DECAY_60HZ,
  evalBurnFront,
  evalTrailCutout,
  normalizedContainRect,
  trailBrushRadius,
  trailDecayForDt,
} from '../../src/components/hero/portrait-gl';

describe('evalBurnFront (Rin FBM burn shader math)', () => {
  it('is cleanly unrevealed (alt) with zero glow at uProgress = 0 across all noise 0..1', () => {
    for (let n = 0; n <= 1.0001; n += 0.05) {
      const { revealed, burnGlow } = evalBurnFront(Math.min(1, n), 0, BURN_EDGE);
      expect(revealed).toBe(0);
      expect(burnGlow).toBe(0);
    }
  });

  it('is cleanly revealed (photo) with zero glow at uProgress = 1 across all noise 0..1', () => {
    for (let n = 0; n <= 1.0001; n += 0.05) {
      const { revealed, burnGlow } = evalBurnFront(Math.min(1, n), 1, BURN_EDGE);
      expect(revealed).toBe(1);
      expect(burnGlow).toBe(0);
    }
  });

  it('sweeps monotonically with progress and peaks burnGlow right on the threshold front', () => {
    let prevSum = 0;
    for (const p of [0.15, 0.35, 0.5, 0.7, 0.9]) {
      let sum = 0;
      for (let n = 0; n <= 1; n += 0.02) {
        sum += evalBurnFront(n, p).revealed;
      }
      expect(sum).toBeGreaterThanOrEqual(prevSum);
      prevSum = sum;
    }
    const mid = evalBurnFront(0.5, 0.5);
    expect(mid.burnGlow).toBeCloseTo(1, 3);
    expect(mid.revealed).toBeCloseTo(0.5, 3);
  });
});

describe('evalTrailCutout (Rin cursor-trail FBM cutout & razor rim)', () => {
  it('produces zero mask and zero glow when trail alpha is zero across all noise 0..1', () => {
    for (let n = 0; n <= 1.0001; n += 0.05) {
      const { trailMask, trailGlow } = evalTrailCutout(0, Math.min(1, n));
      expect(trailMask).toBe(0);
      expect(trailGlow).toBe(0);
    }
  });

  it('opens a full cutout at strong trail alpha and concentrates electric rim glow at the boundary', () => {
    const inside = evalTrailCutout(0.85, 0.5);
    expect(inside.trailMask).toBe(1);
    expect(inside.trailGlow).toBe(0);

    // Boundary where trail == (0.28 + 0.55) / 2 = 0.415 (at n = 0.5, trailAlpha = 0.415)
    const edge = evalTrailCutout(0.415, 0.5);
    expect(edge.trailMask).toBeCloseTo(0.5, 2);
    expect(edge.trailGlow).toBeCloseTo(0.8, 2);
  });
});

describe('trail timing & geometry helpers', () => {
  it('normalises trail decay across 60 Hz and 120 Hz frame rates', () => {
    expect(trailDecayForDt(1 / 60)).toBeCloseTo(TRAIL_DECAY_60HZ, 5);
    // Two 120 Hz frames compose to the exact same survival factor as one 60 Hz frame
    const d120 = trailDecayForDt(1 / 120);
    expect((1 - d120) * (1 - d120)).toBeCloseTo(1 - TRAIL_DECAY_60HZ, 5);
  });

  it('scales brush radius ~10% of portrait width and clamps safely', () => {
    expect(trailBrushRadius(900, 192)).toBeCloseTo(19.2, 2);
    expect(trailBrushRadius(2000, 192)).toBeGreaterThanOrEqual(14);
    expect(trailBrushRadius(200, 192)).toBeLessThanOrEqual(30);
  });

  it('computes bottom-centred normalised contain rect', () => {
    expect(normalizedContainRect(1000, 1250, 400, 500)).toEqual([0, 0, 1, 1]);
    expect(normalizedContainRect(1000, 1000, 400, 500)).toEqual([0, 0.2, 1, 0.8]);
  });
});
