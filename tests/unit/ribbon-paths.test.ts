import { describe, expect, it } from 'vitest';
import {
  RIBBON_DESKTOP,
  RIBBON_INVERSE,
  RIBBON_MOBILE,
  arcAtIndex,
  bandPieces,
  buildSpine,
  containRect,
  headTimeline,
  monotone,
  taper,
  twist,
} from '../../src/components/hero/ribbon-paths';
import { burnField, burnFrame, parseRgb } from '../../src/components/hero/burn';

const SETS = { RIBBON_DESKTOP, RIBBON_INVERSE, RIBBON_MOBILE };

describe('buildSpine', () => {
  it('passes through the waypoints with unit normals and increasing length', () => {
    const sp = buildSpine([
      [0, 0],
      [100, 0],
      [200, 0],
    ], 10);
    expect(sp.x[0]).toBeCloseTo(0);
    expect(sp.x[10]).toBeCloseTo(100);
    expect(sp.x[20]).toBeCloseTo(200);
    expect(sp.length).toBeCloseTo(200, 0);
    for (let i = 0; i < sp.x.length; i++) expect(Math.hypot(sp.nx[i], sp.ny[i])).toBeCloseTo(1);
    for (let i = 1; i < sp.s.length; i++) expect(sp.s[i]).toBeGreaterThan(sp.s[i - 1]);
  });
  it('maps waypoint indices to arc length', () => {
    const sp = buildSpine([
      [0, 0],
      [100, 0],
      [200, 0],
    ]);
    expect(arcAtIndex(sp, 1)).toBeCloseTo(100, 0);
    // (the clamped end span is not traversed at constant speed)
    expect(arcAtIndex(sp, 0.5)).toBeGreaterThan(35);
    expect(arcAtIndex(sp, 0.5)).toBeLessThan(65);
  });
});

describe('monotone', () => {
  it('hits the keys and never runs backwards', () => {
    const f = monotone([
      [0, 0],
      [1, 10],
      [2, 10.5],
      [3, 30],
    ]);
    expect(f(0)).toBe(0);
    expect(f(1)).toBeCloseTo(10);
    expect(f(3)).toBe(30);
    let prev = -1;
    for (let x = 0; x <= 3; x += 0.01) {
      const v = f(x);
      expect(v).toBeGreaterThanOrEqual(prev - 1e-9);
      prev = v;
    }
  });
});

describe('taper', () => {
  it('is zero at both ends, full in the middle, pointed tail and rounded head', () => {
    expect(taper(0)).toBe(0);
    expect(taper(1)).toBe(0);
    expect(taper(0.6)).toBe(1);
    // the rounded head stays wide until close to the tip; the tail narrows early
    expect(taper(0.97)).toBeGreaterThan(taper(0.03) * 2);
  });
});

describe('twist', () => {
  it('narrows the band to 30 % edge-on and flips the highlighted side', () => {
    const fs: number[] = [];
    const signs = new Set<number>();
    for (let s = 0; s < 600; s += 2) {
      const t = twist(s, 0);
      fs.push(t.f);
      signs.add(t.sign);
    }
    expect(Math.min(...fs)).toBeGreaterThanOrEqual(0.3);
    expect(Math.min(...fs)).toBeLessThan(0.35);
    expect(Math.max(...fs)).toBeGreaterThan(0.98);
    expect(signs).toEqual(new Set([1, -1]));
  });
});

describe('ribbon paths', () => {
  for (const [name, p] of Object.entries(SETS)) {
    it(`${name}: starts and ends off-frame, stays near the 400x500 frame`, () => {
      const [x0] = p.points[0];
      const [xe, ye] = p.points[p.points.length - 1];
      expect(x0 < 0 || x0 > 400).toBe(true);
      expect(xe < 0 || xe > 400 || ye > 500).toBe(true);
      for (const [x, y] of p.points) {
        expect(x).toBeGreaterThanOrEqual(-120);
        expect(x).toBeLessThanOrEqual(520);
        expect(y).toBeGreaterThanOrEqual(-60);
        expect(y).toBeLessThanOrEqual(620);
      }
      expect(p.width).toBeGreaterThan(30);
    });
    it(`${name}: timing is increasing, spans the duration and lets the tail leave`, () => {
      const ts = p.timing.map((k) => k[0]);
      for (let i = 1; i < ts.length; i++) expect(ts[i]).toBeGreaterThan(ts[i - 1]);
      expect(ts[0]).toBe(0);
      expect(ts[ts.length - 1]).toBe(p.duration);
      const sp = buildSpine(p.points);
      const head = headTimeline(p, sp);
      expect(head(0)).toBeLessThanOrEqual(0);
      expect(head(p.duration) - p.segment).toBeGreaterThanOrEqual(sp.length);
    });
  }
  it('desktop wander lasts ~6 s and lingers on the face (Rin)', () => {
    expect(RIBBON_DESKTOP.duration).toBeGreaterThanOrEqual(5.5);
    expect(RIBBON_DESKTOP.duration).toBeLessThanOrEqual(6.5);
    const sp = buildSpine(RIBBON_DESKTOP.points);
    const head = headTimeline(RIBBON_DESKTOP, sp);
    // the head is over the face (x 150–260, y 80–150) somewhere in the first second
    const near = [0.3, 0.5, 0.7, 0.9].some((t) => {
      const s = head(t);
      const i = sp.s.findIndex((v) => v >= s);
      return i > 0 && sp.x[i] > 150 && sp.x[i] < 260 && sp.y[i] > 80 && sp.y[i] < 150;
    });
    expect(near).toBe(true);
  });
  it('mobile is simpler (fewer waypoints, shorter) than desktop', () => {
    expect(RIBBON_MOBILE.points.length).toBeLessThan(RIBBON_DESKTOP.points.length);
    expect(RIBBON_MOBILE.duration).toBeLessThan(RIBBON_DESKTOP.duration);
  });
  it('desktop passes behind the head somewhere', () => {
    expect(RIBBON_DESKTOP.behind.length).toBeGreaterThan(0);
  });
});

describe('bandPieces', () => {
  const sp = buildSpine([
    [0, 100],
    [200, 100],
    [400, 100],
  ]);
  it('returns nothing when the band is entirely off the spine', () => {
    expect(bandPieces(sp, -300, -10, 40, 0)).toEqual([]);
    expect(bandPieces(sp, sp.length + 5, sp.length + 200, 40, 0)).toEqual([]);
  });
  it('builds closed polygons no wider than the band', () => {
    const pieces = bandPieces(sp, 50, 350, 40, 0);
    expect(pieces.length).toBeGreaterThan(0);
    for (const p of pieces) {
      expect(p.poly.length).toBe(p.left.length + p.right.length);
      for (let i = 1; i < p.poly.length; i += 2) {
        expect(Math.abs(p.poly[i] - 100)).toBeLessThanOrEqual(20.01);
      }
    }
    // twists split the band and swap the highlighted edge
    expect(new Set(pieces.map((p) => p.sign)).size).toBe(2);
  });
  it('marks the spans that go behind the figure', () => {
    const pieces = bandPieces(sp, 0, 400, 40, 0, [[0.9, 1.1]]);
    const behind = pieces.filter((p) => p.behind);
    expect(behind.length).toBeGreaterThan(0);
    for (const p of behind) for (let i = 0; i < p.left.length; i += 2) expect(p.left[i]).toBeGreaterThan(170);
  });
  it('tapers: zero width at the tail tip', () => {
    const pieces = bandPieces(sp, 100, 300, 40, 0);
    const first = pieces[0];
    expect(Math.abs(first.left[1] - first.right[1])).toBeLessThan(0.5);
  });
});

describe('containRect', () => {
  it('contains and bottom-centres', () => {
    expect(containRect(1000, 1250, 400, 500)).toEqual({ x: 0, y: 0, w: 400, h: 500 });
    const r = containRect(1000, 1000, 400, 500);
    expect(r).toEqual({ x: 0, y: 100, w: 400, h: 400 });
  });
});

describe('burn', () => {
  const W = 40;
  const H = 50;
  const field = burnField(W, H, 3, [20, 12]);
  const hole = new Uint8ClampedArray(W * H * 4);
  const rim = new Uint8ClampedArray(W * H * 4);
  const share = (buf: Uint8ClampedArray, min = 128) => {
    let c = 0;
    for (let j = 3; j < buf.length; j += 4) if (buf[j] >= min) c++;
    return c / (W * H);
  };
  it('field is normalised 0..1 and deterministic', () => {
    expect(Math.min(...field)).toBeCloseTo(0);
    expect(Math.max(...field)).toBeCloseTo(1);
    expect(burnField(W, H, 3, [20, 12])).toEqual(field);
  });
  it('starts untouched, ends fully burnt, grows monotonically', () => {
    burnFrame(field, 0, hole, rim);
    expect(share(hole, 1)).toBe(0);
    let prev = 0;
    for (const t of [0.2, 0.4, 0.6, 0.8]) {
      burnFrame(field, t, hole, rim);
      const s = share(hole);
      expect(s).toBeGreaterThanOrEqual(prev);
      prev = s;
    }
    burnFrame(field, 1, hole, rim);
    expect(share(hole, 255)).toBe(1);
    expect(share(rim, 1)).toBe(0);
  });
  it('mid-burn has a glowing yellow rim around the holes', () => {
    burnFrame(field, 0.5, hole, rim);
    expect(share(rim, 128)).toBeGreaterThan(0.02);
    // the hottest rim pixels are yellow
    let yellow = 0;
    for (let j = 0; j < rim.length; j += 4) if (rim[j + 3] > 240 && rim[j] > 230 && rim[j + 1] > 190 && rim[j + 2] < 60) yellow++;
    expect(yellow).toBeGreaterThan(0);
  });
  it('burns near the focus (the face) first', () => {
    burnFrame(field, 0.25, hole, rim);
    let near = 0;
    let far = 0;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const a = hole[(y * W + x) * 4 + 3];
        if (Math.hypot(x - 20, y - 12) < 12) near += a;
        else if (y > 38) far += a;
      }
    expect(near).toBeGreaterThan(far * 0.5);
  });
});

describe('hero parallax', async () => {
  const { parallaxAt } = await import('../../src/components/hero/parallax');
  it('drifts up to -15 % and dims to 0.3 over the hero height', () => {
    expect(parallaxAt(0, 800).y).toBeCloseTo(0);
    expect(parallaxAt(0, 800).opacity).toBe(1);
    expect(parallaxAt(400, 800).y).toBeCloseTo(-0.075);
    expect(parallaxAt(400, 800).opacity).toBeCloseTo(0.65);
    expect(parallaxAt(5000, 800).y).toBeCloseTo(-0.15);
    expect(parallaxAt(5000, 800).opacity).toBeCloseTo(0.3);
  });
});

describe('parseRgb', () => {
  const fb = [1, 2, 3] as const;
  it('reads hex and rgb() forms', () => {
    expect(parseRgb('#ffe100', fb)).toEqual([255, 225, 0]);
    expect(parseRgb(' #FA0 ', fb)).toEqual([255, 170, 0]);
    expect(parseRgb('rgb(10 20 30)', fb)).toEqual([10, 20, 30]);
    expect(parseRgb('rgb(10, 20, 30)', fb)).toEqual([10, 20, 30]);
  });
  it('falls back on anything else', () => {
    expect(parseRgb('', fb)).toEqual([1, 2, 3]);
    expect(parseRgb('yellow', fb)).toEqual([1, 2, 3]);
  });
});
