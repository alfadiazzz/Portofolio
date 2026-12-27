/**
 * Timing and layout of the intro (after surya-aditya.com), kept free of the DOM so it can be tested.
 *
 * Times are in ms on the intro clock:
 *   0–1150 a line draws and opens into the letter A (CSS, so it runs while scripts load) ·
 *   1050 the A lifts and the portrait unrolls under it · 1600 the pictures unroll outwards ·
 *   2950 everything lets go: the portrait flies to the hero, the pictures chase it, the A flies to
 *   the nav logo · 3500 the name rises letter by letter (hero.css) · 4500 the live hero takes over.
 */
export const T = {
  /** The clock waits here until the pictures are ready. */
  hold: 1050,
  lift: 900,
  portrait: { at: 1530, dur: 770 },
  strip: { at: 1600, dur: 950, stagger: 55 },
  leave: 2950,
  fall: 1250,
  chase: 1050,
  /** After `leave`: the page's nav and name come in. */
  enter: 550,
  /** After `leave`: the background uncovers the page. */
  uncover: { at: 250, dur: 450 },
  /** After `leave`: the canvas portrait crossfades into the live one. */
  swap: { at: 1400, dur: 150 },
  end: 4500,
  /** Pictures still missing after this long: skip the strip, just fade to the page. */
  patience: 2600,
} as const;

/** Pictures in public/intro/strip.webp (scripts/intro-strip.mjs), half on each side of the portrait. */
export const STRIP = { src: '/intro/strip.webp', count: 10 } as const;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
/** Progress 0..1 of `t` through a span starting at `at` and lasting `dur`. */
export const span = (t: number, at: number, dur: number) => clamp01((t - at) / dur);
export const outExpo = (x: number) => (x >= 1 ? 1 : 1 - 2 ** (-10 * x));
export const smooth = (x: number) => x * x * (3 - 2 * x);
export const inOutQuart = (x: number) => (x < 0.5 ? 8 * x ** 4 : 1 - (-2 * x + 2) ** 4 / 2);
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const mixRect = (a: Rect, b: Rect, k: number): Rect => ({
  x: mix(a.x, b.x, k),
  y: mix(a.y, b.y, k),
  w: mix(a.w, b.w, k),
  h: mix(a.h, b.h, k),
});

export interface Stage {
  width: number;
  height: number;
  /** Width of a picture; its height is 5/4 of that, like the hero frame. */
  card: number;
  /** Height of the letter A at rest. */
  mark: number;
  /** Where the live hero portrait sits. */
  target: Rect;
}

/** Cloth-like bend while a sheet travels: direction of travel and strength. */
export interface Bend {
  dir: [number, number];
  amt: number;
}

export interface Sheet {
  rect: Rect;
  /** 0..1, how much of the sheet has unrolled. */
  reveal: number;
  bend: Bend;
}

const STILL: Bend = { dir: [0, 1], amt: 0 };

function bend(from: Rect, to: Rect, q: number, strength: number, max: number, card: number): Bend {
  if (q <= 0 || q >= 1) return STILL;
  const dx = to.x + to.w / 2 - from.x - from.w / 2;
  const dy = to.y + to.h / 2 - from.y - from.h / 2;
  const d = Math.hypot(dx, dy) || 1;
  return { dir: [dx / d, dy / d], amt: Math.sin(Math.PI * q) ** 2 * Math.min(max, (d / card) * strength) };
}

/** The portrait's place in the strip: centred, a little low to leave room for the A above it. */
export function restRect({ width, height, card, mark }: Stage): Rect {
  const h = card * 1.25;
  return { x: (width - card) / 2, y: (height - h) / 2 + mark * 0.3, w: card, h };
}

export function portraitAt(t: number, s: Stage): Sheet {
  const from = restRect(s);
  const q = span(t, T.leave, T.fall);
  return {
    rect: mixRect(from, s.target, inOutQuart(q)),
    reveal: outExpo(span(t, T.portrait.at, T.portrait.dur)),
    bend: bend(from, s.target, q, 0.5, 0.7, from.h),
  };
}

/** Picture `i` (0 = far left). Null while it is not on screen yet, or once it is behind the portrait. */
export function pictureAt(i: number, t: number, s: Stage): Sheet | null {
  const half = STRIP.count / 2;
  const side = i < half ? -1 : 1;
  const order = i < half ? half - i : i - half + 1; // 1 = next to the portrait
  const r = outExpo(span(t, T.strip.at + (order - 1) * T.strip.stagger, T.strip.dur));
  const q = span(t, T.leave + order * T.strip.stagger, T.chase);
  if (r <= 0 || q >= 1) return null;
  const rest = restRect(s);
  const gap = Math.max(12, s.card * 0.4);
  const k = 0.74 + 0.26 * r;
  const from: Rect = {
    x: s.width / 2 + side * order * (s.card + gap) - (rest.w * k) / 2 - side * rest.w * 0.65 * (1 - r),
    y: rest.y + (rest.h * (1 - k)) / 2,
    w: rest.w * k,
    h: rest.h * k,
  };
  // chases the portrait, which is already on its way
  const p = portraitAt(t, s).rect;
  const to: Rect = { x: p.x + (p.w - rest.w) / 2, y: p.y + (p.h - rest.h) / 2, w: rest.w, h: rest.h };
  return { rect: mixRect(from, to, inOutQuart(q)), reveal: r, bend: bend(from, to, q, 1, 1, rest.h) };
}

/** The letter A: centred, then lifted onto the portrait, then flying to `logo` (the nav mark). */
export function markAt(t: number, s: Stage, logo: Rect | null): Rect {
  const w = (s.mark * 70) / 92;
  const up = inOutQuart(span(t, T.hold, T.lift));
  const rest: Rect = {
    x: (s.width - w) / 2,
    y: mix((s.height - s.mark) / 2, restRect(s).y - s.mark - 8, up),
    w,
    h: s.mark,
  };
  return logo ? mixRect(rest, logo, inOutQuart(span(t, T.leave, T.fall))) : rest;
}
