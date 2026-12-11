/**
 * Ribbon geometry for the hero reveal. All coordinates live in a fixed 400x500 frame
 * (the hero photo frame is aspect-ratio 4/5 and the images are contained, bottom-centred),
 * so swapping /hero/photo.png for another picture needs no code change.
 */

export interface RibbonSet {
  /** Two paths with identical command structure; the ribbon morphs between them. */
  paths: [string, string];
  /** Stroke width of the visible band, in frame units. */
  width: number;
  /** Length of the travelling ribbon segment, in frame units. */
  segment: number;
}

// Desktop (tuned to the real photo, face at ~(200,105) in the 400x500 frame): sweeps in
// from the left across the face, curls round the raised arm,
// then wraps back across the chest and exits low right.
export const RIBBON_DESKTOP: RibbonSet = {
  paths: [
    'M -30 95 C 70 60, 140 140, 230 110 C 320 80, 380 160, 310 210 C 240 265, 80 230, 100 310 C 125 390, 300 340, 430 400',
    'M -30 125 C 80 95, 150 105, 225 130 C 330 165, 370 100, 315 195 C 255 290, 70 260, 115 330 C 160 395, 290 370, 430 365',
  ],
  width: 54,
  segment: 430,
};

// Mobile: one shorter pass across the face only.
export const RIBBON_MOBILE: RibbonSet = {
  paths: [
    'M -30 110 C 70 70, 170 145, 250 110 C 320 85, 370 110, 430 80',
    'M -30 135 C 90 95, 160 120, 245 135 C 330 150, 380 125, 430 150',
  ],
  width: 50,
  segment: 300,
};

const NUM = /-?\d*\.?\d+(?:e-?\d+)?/g;

/** Linear interpolation between two paths that share the same command structure. */
export function lerpPath(a: string, b: string, t: number): string {
  const nb = b.match(NUM) ?? [];
  const na = a.match(NUM) ?? [];
  if (na.length !== nb.length) throw new Error('lerpPath: paths differ in structure');
  if (t === 0) return a;
  let i = 0;
  return a.replace(NUM, (m) => {
    const v = Number(m) + (Number(nb[i]) - Number(m)) * t;
    i++;
    return String(Math.round(v * 100) / 100);
  });
}

/**
 * Dash settings that show exactly one segment of `segment` length, travelling from just
 * before the start of a `total`-long path (progress 0) to just past its end (progress 1).
 */
export function dashFor(total: number, segment: number, progress: number) {
  return {
    dasharray: `${segment} ${total + segment}`,
    dashoffset: segment - (total + segment) * progress,
  };
}
