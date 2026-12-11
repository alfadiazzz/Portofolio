/**
 * Ribbon geometry for the hero reveal. All coordinates live in a fixed 400x500 frame
 * (the hero photo frame is aspect-ratio 4/5 and the images are contained, bottom-centred),
 * so swapping /hero/photo.png and /hero/alt.png for other pictures needs no code change.
 *
 * The ribbon is a "window" onto the other image: a filled band that follows a spline (the spine),
 * travelling along it like a snake. Its head end is rounded, its tail tapers to a point, and its
 * width narrows where the band twists edge-on.
 */

export type Pt = readonly [number, number];

export interface RibbonPath {
  /** Waypoints of the spine (Catmull-Rom through all of them). */
  points: readonly Pt[];
  /** Full band width, frame units (~0.35 of the head height). */
  width: number;
  /** Length of the visible band along the spine, frame units. */
  segment: number;
  /** Wander duration in seconds: the head enters at t=0 and the tail has left at t=duration. */
  duration: number;
  /**
   * Head timing: [seconds, waypoint index (fractional allowed)]. Interpolated monotonically, so the
   * band speeds up and lingers like Rin's. The last key should be past the end (the tail exits).
   */
  timing: readonly (readonly [number, number])[];
  /** Spans of the spine (waypoint indices) where the band passes behind the figure. */
  behind: readonly (readonly [number, number])[];
  /** Waypoint index of the face loop: hover restarts the wander here instead of off-frame. */
  face: number;
}

// Desktop main wander (~6.2 s), tuned to the real photo (face ~(195,105), hand behind the head
// ~(265,100), raised elbow ~(340,170)). Rin's order: in from the left at eye height, across the
// eyes, round the head and arm, back across the mouth, down the neck, a twist at the chest, low
// across the hands, back up across the eyes, out at the bottom.
export const RIBBON_DESKTOP: RibbonPath = {
  points: [
    [-100, 70],
    [40, 86],
    [140, 98],
    [215, 100],
    [262, 120],
    [304, 80],
    [262, 26],
    [176, 34],
    [114, 100],
    [176, 140],
    [242, 150],
    [205, 186],
    [128, 214],
    [222, 250],
    [322, 232],
    [302, 332],
    [190, 392],
    [94, 340],
    [116, 214],
    [112, 96],
    [200, 108],
    [282, 170],
    [300, 300],
    [240, 430],
    [215, 600],
  ],
  width: 64,
  segment: 360,
  duration: 6.2,
  timing: [
    [0, 0],
    [0.35, 2.4],
    [1.05, 4],
    [1.6, 7],
    [2.2, 9.2],
    [2.7, 11],
    [3.2, 13],
    [3.8, 16],
    [4.3, 18.2],
    [4.95, 20.2],
    [5.45, 21.5],
    [6.2, 24],
  ],
  // round the back of the head: behind the raised hand and over the hair
  behind: [[4.5, 6.45]],
  face: 2,
};

// Full-alt phase (inverse: the band shows the real photo over the alt): a shorter pass, across
// the eyes, round the arm, across the chest and out low right.
export const RIBBON_INVERSE: RibbonPath = {
  points: [
    [-90, 70],
    [60, 84],
    [150, 96],
    [222, 104],
    [292, 92],
    [344, 130],
    [320, 196],
    [220, 236],
    [140, 300],
    [210, 360],
    [330, 380],
    [470, 420],
  ],
  width: 60,
  segment: 320,
  duration: 2.8,
  timing: [
    [0, 0],
    [0.45, 3],
    [1.2, 6],
    [2.0, 9],
    [2.8, 11],
  ],
  behind: [[3.6, 4.6]],
  face: 2,
};

// Mobile: one shorter pass across the face, round the arm and out across the chest.
export const RIBBON_MOBILE: RibbonPath = {
  points: [
    [-90, 70],
    [60, 84],
    [150, 96],
    [222, 104],
    [300, 96],
    [340, 150],
    [270, 220],
    [160, 260],
    [120, 340],
    [220, 400],
    [470, 430],
  ],
  width: 64,
  segment: 300,
  duration: 4.2,
  timing: [
    [0, 0],
    [0.45, 3],
    [1.5, 5],
    [2.5, 7],
    [3.4, 9],
    [4.2, 10],
  ],
  behind: [],
  face: 2,
};

/** A spine sampled at (roughly) even steps: positions, unit normals and cumulative length. */
export interface Spine {
  x: Float32Array;
  y: Float32Array;
  nx: Float32Array;
  ny: Float32Array;
  /** Arc length at each sample. */
  s: Float32Array;
  /** Waypoint index (fractional) at each sample, to map timing/behind keys to arc length. */
  k: Float32Array;
  length: number;
}

/** Samples a Catmull-Rom spline through `points` with `perSpan` samples per span. */
export function buildSpine(points: readonly Pt[], perSpan = 24): Spine {
  if (points.length < 2) throw new Error('buildSpine: need at least two points');
  const spans = points.length - 1;
  const n = spans * perSpan + 1;
  const x = new Float32Array(n);
  const y = new Float32Array(n);
  const k = new Float32Array(n);
  const at = (i: number) => points[Math.max(0, Math.min(points.length - 1, i))];
  for (let i = 0; i < n; i++) {
    const seg = Math.min(spans - 1, Math.floor(i / perSpan));
    const t = i / perSpan - seg;
    const [p0, p1, p2, p3] = [at(seg - 1), at(seg), at(seg + 1), at(seg + 2)];
    const t2 = t * t;
    const t3 = t2 * t;
    for (let c = 0; c < 2; c++) {
      const v =
        0.5 *
        (2 * p1[c] + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3);
      (c === 0 ? x : y)[i] = v;
    }
    k[i] = seg + t;
  }
  const s = new Float32Array(n);
  for (let i = 1; i < n; i++) s[i] = s[i - 1] + Math.hypot(x[i] - x[i - 1], y[i] - y[i - 1]);
  const nx = new Float32Array(n);
  const ny = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1);
    const b = Math.min(n - 1, i + 1);
    const dx = x[b] - x[a];
    const dy = y[b] - y[a];
    const len = Math.hypot(dx, dy) || 1;
    nx[i] = -dy / len;
    ny[i] = dx / len;
  }
  return { x, y, nx, ny, s, k, length: s[n - 1] };
}

/** Arc length of the spine at a (fractional) waypoint index; beyond the ends it extrapolates. */
export function arcAtIndex(sp: Spine, idx: number): number {
  const n = sp.k.length;
  const last = sp.k[n - 1];
  if (idx <= 0) return idx * (sp.s[1] / (sp.k[1] || 1));
  if (idx >= last) return sp.length + (idx - last) * 40;
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (sp.k[mid] <= idx) lo = mid;
    else hi = mid;
  }
  const f = (idx - sp.k[lo]) / (sp.k[hi] - sp.k[lo] || 1);
  return sp.s[lo] + (sp.s[hi] - sp.s[lo]) * f;
}

/**
 * Monotone cubic (Fritsch-Carlson) interpolation through increasing keys [x, y]: smooth, never
 * overshoots, so the band never runs backwards.
 */
export function monotone(keys: readonly (readonly [number, number])[]): (x: number) => number {
  const n = keys.length;
  const xs = keys.map((k) => k[0]);
  const ys = keys.map((k) => k[1]);
  const d: number[] = [];
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  const m: number[] = [d[0]];
  for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2);
  m.push(d[n - 2]);
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) {
      m[i] = m[i + 1] = 0;
      continue;
    }
    const a = m[i] / d[i];
    const b = m[i + 1] / d[i];
    const h = a * a + b * b;
    if (h > 9) {
      const t = 3 / Math.sqrt(h);
      m[i] = t * a * d[i];
      m[i + 1] = t * b * d[i];
    }
  }
  return (x: number) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i];
    const t = (x - xs[i]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1]
    );
  };
}

/** Head arc length (frame units) at time `t` of a wander along `path` on `spine`. */
export function headTimeline(path: RibbonPath, spine: Spine): (t: number) => number {
  // the last key brings the tail past the end of the spine
  const keys = path.timing.map(([t, idx], i, all) => {
    const s = arcAtIndex(spine, idx);
    return [t, i === all.length - 1 ? Math.max(s, spine.length + path.segment) : s] as const;
  });
  return monotone(keys);
}

/**
 * Width profile along the visible band, u = 0 at the tail and 1 at the head: the tail tapers to a
 * point over its first 40 %, the head is a rounded cap over its last 14 %.
 */
export function taper(u: number): number {
  if (u <= 0 || u >= 1) return 0;
  const tail = u < 0.4 ? Math.pow(u / 0.4, 0.75) : 1;
  const h = 0.14;
  const head = u > 1 - h ? Math.sqrt(1 - Math.pow((u - (1 - h)) / h, 2)) : 1;
  return Math.min(tail, head);
}

/** Twist factor (0.3–1): the band narrows where it turns edge-on. `sign` says which face is up. */
export function twist(s: number, time: number): { f: number; sign: number } {
  const c = Math.cos((Math.PI * s) / 480 + time * 0.9);
  // mostly face-on, narrowing sharply only near the twist itself
  const a = Math.abs(c);
  return { f: 0.3 + 0.7 * Math.sqrt(a), sign: c >= 0 ? 1 : -1 };
}

export interface BandPiece {
  /** Closed polygon (left edge forwards, right edge backwards), frame units. */
  poly: number[];
  /** Left and right edge polylines, for the rim. */
  left: number[];
  right: number[];
  /** Which edge carries the highlight in this piece (swaps at twists). */
  sign: number;
  behind: boolean;
}

/**
 * The visible band between arc lengths `tail` and `head` (clamped to the spine), split into pieces
 * wherever it goes behind the figure or twists over. Returns no pieces when nothing is on the spine.
 */
export function bandPieces(
  sp: Spine,
  tail: number,
  head: number,
  width: number,
  time: number,
  behind: readonly (readonly [number, number])[] = [],
): BandPiece[] {
  const n = sp.s.length;
  const len = head - tail;
  if (len <= 0) return [];
  const a = Math.max(0, tail);
  const b = Math.min(sp.length, head);
  if (b <= a) return [];
  const behindS = behind.map(([i, j]) => [arcAtIndex(sp, i), arcAtIndex(sp, j)] as const);
  const isBehind = (s: number) => behindS.some(([i, j]) => s >= i && s <= j);

  // sample indices covering [a, b], plus the exact end points
  const idx: number[] = [];
  for (let i = 0; i < n; i++) if (sp.s[i] > a && sp.s[i] < b) idx.push(i);
  type S = { x: number; y: number; nx: number; ny: number; s: number };
  const at = (s: number): S => {
    let i = 0;
    while (i < n - 2 && sp.s[i + 1] < s) i++;
    const f = (s - sp.s[i]) / (sp.s[i + 1] - sp.s[i] || 1);
    return {
      x: sp.x[i] + (sp.x[i + 1] - sp.x[i]) * f,
      y: sp.y[i] + (sp.y[i + 1] - sp.y[i]) * f,
      nx: sp.nx[i],
      ny: sp.ny[i],
      s,
    };
  };
  const samples: S[] = [at(a), ...idx.map((i) => ({ x: sp.x[i], y: sp.y[i], nx: sp.nx[i], ny: sp.ny[i], s: sp.s[i] })), at(b)];

  const pieces: BandPiece[] = [];
  let cur: { l: number[]; r: number[]; sign: number; behind: boolean } | null = null;
  const flush = () => {
    if (cur && cur.l.length >= 4) {
      const poly = cur.l.slice();
      for (let i = cur.r.length - 2; i >= 0; i -= 2) poly.push(cur.r[i], cur.r[i + 1]);
      pieces.push({ poly, left: cur.l, right: cur.r, sign: cur.sign, behind: cur.behind });
    }
  };
  for (const p of samples) {
    const u = (p.s - tail) / len;
    const tw = twist(p.s, time);
    const w = (width / 2) * taper(u) * tw.f;
    const lx = p.x + p.nx * w;
    const ly = p.y + p.ny * w;
    const rx = p.x - p.nx * w;
    const ry = p.y - p.ny * w;
    const bh = isBehind(p.s);
    if (!cur || cur.sign !== tw.sign || cur.behind !== bh) {
      const prevL: number[] | null = cur ? cur.l.slice(-2) : null;
      const prevR: number[] | null = cur ? cur.r.slice(-2) : null;
      flush();
      // pieces share their boundary so there is no seam
      cur = { l: prevL ? [...prevL] : [], r: prevR ? [...prevR] : [], sign: tw.sign, behind: bh };
    }
    cur.l.push(lx, ly);
    cur.r.push(rx, ry);
  }
  flush();
  return pieces;
}

/** Position on the spine at arc length `s` (clamped to the spine). */
export function pointAt(sp: Spine, s: number): Pt {
  const n = sp.s.length;
  if (s <= 0) return [sp.x[0], sp.y[0]];
  if (s >= sp.length) return [sp.x[n - 1], sp.y[n - 1]];
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (sp.s[mid] <= s) lo = mid;
    else hi = mid;
  }
  const f = (s - sp.s[lo]) / (sp.s[hi] - sp.s[lo] || 1);
  return [sp.x[lo] + (sp.x[hi] - sp.x[lo]) * f, sp.y[lo] + (sp.y[hi] - sp.y[lo]) * f];
}

/** Where an image of natural size nw x nh lands in a bw x bh box (object-fit: contain, 50% 100%). */
export function containRect(nw: number, nh: number, bw: number, bh: number) {
  const k = Math.min(bw / nw, bh / nh);
  const w = nw * k;
  const h = nh * k;
  return { x: (bw - w) / 2, y: bh - h, w, h };
}
