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

// Desktop: sweeps in from the left across the face, curls round the far shoulder,
// then wraps back across the chest and exits low right.
export const RIBBON_DESKTOP: RibbonSet = {
  paths: [
    'M -30 170 C 70 120, 150 250, 250 195 C 330 150, 390 230, 315 290 C 240 345, 80 300, 105 385 C 130 460, 300 405, 430 470',
    'M -30 205 C 80 160, 160 185, 245 215 C 345 250, 380 175, 320 270 C 255 365, 70 330, 120 405 C 160 465, 290 430, 430 435',
  ],
  width: 54,
  segment: 430,
};

// Mobile: one shorter pass across the face only.
export const RIBBON_MOBILE: RibbonSet = {
  paths: [
    'M -30 185 C 70 140, 170 255, 260 200 C 320 165, 370 190, 430 160',
    'M -30 215 C 90 170, 160 200, 250 225 C 330 245, 380 205, 430 230',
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
