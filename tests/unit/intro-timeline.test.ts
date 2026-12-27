import { describe, expect, it } from 'vitest';
import { STRIP, T, markAt, pictureAt, portraitAt, restRect, type Stage } from '../../src/components/intro/timeline';

const stage: Stage = { width: 1440, height: 900, card: 100, mark: 60, target: { x: 713, y: 85, w: 639, h: 799 } };

describe('intro timeline', () => {
  it('starts the portrait centred and lands it exactly on the hero frame before the swap', () => {
    expect(portraitAt(T.leave, stage).rect).toEqual(restRect(stage));
    const landed = portraitAt(T.leave + T.swap.at, stage);
    expect(landed.rect).toEqual(stage.target);
    expect(landed.bend.amt).toBe(0);
  });

  it('shows no picture before the strip starts, all of them when it rests, none once landed', () => {
    const at = (t: number) => Array.from({ length: STRIP.count }, (_, i) => pictureAt(i, t, stage)).filter(Boolean);
    expect(at(T.strip.at)).toHaveLength(0);
    expect(at(T.leave)).toHaveLength(STRIP.count);
    expect(at(T.leave + T.swap.at)).toHaveLength(0);
  });

  it('is fully unrolled, still and symmetric around the centre before it lets go', () => {
    const left = pictureAt(0, T.leave, stage)!;
    const right = pictureAt(STRIP.count - 1, T.leave, stage)!;
    expect(left.reveal).toBeGreaterThan(0.99);
    expect(left.bend.amt).toBe(0);
    expect(left.rect.x + left.rect.w / 2 + right.rect.x + right.rect.w / 2).toBeCloseTo(stage.width, 5);
  });

  it('lands the letter on the nav mark, and never covers the portrait at rest', () => {
    const logo = { x: 355, y: 25, w: 12, h: 16 };
    expect(markAt(T.leave + T.fall, stage, logo)).toEqual(logo);
    const m = markAt(T.hold + T.lift, stage, logo);
    expect(m.y + m.h).toBeLessThanOrEqual(restRect(stage).y);
  });

  it('finishes after everything has moved', () => {
    expect(T.end).toBeGreaterThanOrEqual(T.leave + T.swap.at + T.swap.dur);
    expect(T.end).toBeGreaterThanOrEqual(T.leave + (STRIP.count / 2) * T.strip.stagger + T.chase);
  });
});
