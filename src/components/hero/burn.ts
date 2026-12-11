/**
 * "Burn" dissolve between the two hero images (Rin's load and full-alt transitions): irregular
 * noise blobs open holes in the current image, each hole edge glowing yellow.
 *
 * Everything here works on a small grid (e.g. 120x150); the caller scales the result up with
 * smoothing, which also softens the edges. Pure functions, no DOM.
 */

/** Deterministic PRNG (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Burn field on a w x h grid, values 0..1: where it is low, the burn arrives early. Value-noise fBm
 * (3 octaves) mixed with the distance from `focus` (grid units), so it starts near the face and
 * spreads, like the reference.
 */
export function burnField(w: number, h: number, seed = 7, focus: readonly [number, number] = [w / 2, h / 4]): Float32Array {
  const rand = rng(seed);
  const out = new Float32Array(w * h);
  const octaves = [
    { cell: 22, amp: 0.55 },
    { cell: 10, amp: 0.3 },
    { cell: 5, amp: 0.15 },
  ];
  for (const { cell, amp } of octaves) {
    const gw = Math.ceil(w / cell) + 2;
    const gh = Math.ceil(h / cell) + 2;
    const g = new Float32Array(gw * gh);
    for (let i = 0; i < g.length; i++) g[i] = rand();
    for (let y = 0; y < h; y++) {
      const fy = y / cell;
      const y0 = Math.floor(fy);
      let ty = fy - y0;
      ty = ty * ty * (3 - 2 * ty);
      for (let x = 0; x < w; x++) {
        const fx = x / cell;
        const x0 = Math.floor(fx);
        let tx = fx - x0;
        tx = tx * tx * (3 - 2 * tx);
        const a = g[y0 * gw + x0];
        const b = g[y0 * gw + x0 + 1];
        const c = g[(y0 + 1) * gw + x0];
        const d = g[(y0 + 1) * gw + x0 + 1];
        out[y * w + x] += amp * (a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty);
      }
    }
  }
  // normalise to 0..1, then mix in the distance from the focus
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of out) {
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
  }
  const maxD = Math.hypot(Math.max(focus[0], w - focus[0]), Math.max(focus[1], h - focus[1]));
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const n = (out[i] - lo) / (hi - lo || 1);
      out[i] = 0.72 * n + 0.28 * (Math.hypot(x - focus[0], y - focus[1]) / maxD);
    }
  // renormalise so the burn sweeps exactly 0..1
  lo = Infinity;
  hi = -Infinity;
  for (const v of out) {
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
  }
  for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) / (hi - lo || 1);
  return out;
}

/** Width of the glowing rim and of the soft edge, in field units. */
export const RIM = 0.09;
const SOFT = 0.012;

/**
 * Writes the burn state at progress `t` (0 = nothing burnt, 1 = all burnt) into two RGBA buffers
 * of the field's size: `hole` (white, alpha = how much of the new image shows) and `rim` (the
 * glowing edge: yellow at the hole, deepening to orange/brown as it reaches into the old image).
 */
export function burnFrame(field: Float32Array, t: number, hole: Uint8ClampedArray, rim: Uint8ClampedArray, colour: readonly [number, number, number] = [255, 225, 0]): void {
  // the front runs from below 0 to past 1 + RIM so both ends are clean
  const front = -SOFT + t * (1 + RIM + 2 * SOFT);
  for (let i = 0, j = 0; i < field.length; i++, j += 4) {
    const d = front - field[i]; // > 0: burnt
    const a = d >= SOFT ? 1 : d <= -SOFT ? 0 : (d + SOFT) / (2 * SOFT);
    hole[j] = hole[j + 1] = hole[j + 2] = 255;
    hole[j + 3] = a * 255;
    // rim: just outside the hole, fading over RIM; strongest at the hole edge
    const r = d > 0 ? 0 : -d < RIM ? 1 - -d / RIM : 0;
    const inner = d > 0 && d < SOFT * 2 ? 1 - d / (SOFT * 2) : 0;
    const k = Math.max(r, inner);
    // hot yellow at the edge, a charred orange-brown further into the old image
    const heat = Math.pow(k, 0.6);
    rim[j] = colour[0] * heat + 150 * (1 - heat);
    rim[j + 1] = colour[1] * heat + 70 * (1 - heat);
    rim[j + 2] = colour[2] * heat + 10 * (1 - heat);
    rim[j + 3] = Math.min(1, k * 1.35) * 255;
  }
}

/**
 * A flame sprite (size x size RGBA): a noisy yellow blob, hot in the middle and orange at its
 * ragged edge. Used at the ribbon's tail, which burns away like the reference.
 */
export function flameSprite(size: number, seed: number): Uint8ClampedArray {
  const f = burnField(size, size, seed, [size / 2, size / 2]);
  const out = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const r = Math.hypot(x - size / 2, y - size / 2) / (size / 2);
      const v = f[i] + r * 0.35;
      const a = Math.max(0, Math.min(1, (0.62 - v) / 0.16)) * (r < 1 ? 1 : 0);
      const heat = Math.max(0, Math.min(1, (0.5 - v) / 0.25));
      out[i * 4] = 255;
      out[i * 4 + 1] = 205 + 40 * heat;
      out[i * 4 + 2] = 120 * heat;
      out[i * 4 + 3] = a * (0.55 + 0.45 * heat) * 255;
    }
  return out;
}

/**
 * Parses a CSS colour as written in a custom property (`#rgb`, `#rrggbb`, `rgb(r g b)` or
 * `rgb(r, g, b)`) into [r, g, b]; anything else gives `fallback`.
 */
export function parseRgb(value: string, fallback: readonly [number, number, number]): [number, number, number] {
  const v = value.trim().toLowerCase();
  let m = /^#([0-9a-f]{3})$/.exec(v);
  if (m) return [0, 1, 2].map((i) => parseInt(m![1][i] + m![1][i], 16)) as [number, number, number];
  m = /^#([0-9a-f]{6})$/.exec(v);
  if (m) return [0, 2, 4].map((i) => parseInt(m![1].slice(i, i + 2), 16)) as [number, number, number];
  m = /^rgba?\(\s*(\d+(?:\.\d+)?)[\s,]+(\d+(?:\.\d+)?)[\s,]+(\d+(?:\.\d+)?)/.exec(v);
  if (m) return [m[1], m[2], m[3]].map((n) => Math.min(255, Math.round(Number(n)))) as [number, number, number];
  return [...fallback] as [number, number, number];
}
