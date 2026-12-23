import { camAt, KEYS, type Cam, type Path } from '../../lib/gempa/camera';
import type { Frame } from './gl';

/** The screens that share the canvas, in page order. The method screen after them is plain text. */
export const SCENES = ['hero', 'aceh', 'map', 'tilt', 'dive', 'energy'] as const;
export type SceneId = (typeof SCENES)[number];
export type Progress = Record<SceneId, number>;
/** Scroll positions in px: where the screen reaches the top, and where its last full view ends. */
export type Mark = { top: number; hold: number };

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const mix = (a: number, b: number, n: number) => a * (1 - n) + b * n;
export const ease = (a: number, b: number, n: number): number => {
  const t = clamp01((n - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// Offsets in viewport heights, from [top, hold]. Each scene starts moving while the previous text
// leaves, so the camera carries the reader over the border instead of the page.
const RANGE: Record<SceneId, [number, number]> = {
  hero: [0, 1],
  aceh: [-0.7, 0],
  map: [-0.75, 0],
  tilt: [-0.8, 0],
  dive: [-0.85, -0.05],
  energy: [-0.8, -0.05],
};
const ENTER: [number, number] = [-0.42, -0.1];
/** Dark text needs the canvas to be fully pale first, so it waits for the flood. */
const ENTER_ENERGY: [number, number] = [-0.35, -0.08];
const LEAVE: [number, number] = [0.02, 0.34];

export function progressRange(id: SceneId, mark: Mark, vh: number): [number, number] {
  const [a, b] = RANGE[id];
  return [mark.top + a * vh, mark.hold + b * vh];
}

/** 0..1 while text comes in, then 1, then back to 0 before the next text starts. */
export function textAt(id: SceneId, y: number, mark: Mark, vh: number): number {
  const [from, to] = id === 'energy' ? ENTER_ENERGY : ENTER;
  const enter = id === 'hero' ? 1 : ease(mark.top + from * vh, mark.top + to * vh, y);
  return enter * (1 - ease(mark.hold + LEAVE[0] * vh, mark.hold + LEAVE[1] * vh, y));
}

export function sceneIdAt(y: number, marks: Record<SceneId, Mark>, vh: number): SceneId {
  return SCENES.findLast((id) => y >= marks[id].top - 0.5 * vh) ?? 'hero';
}

/** The title trembles; everything after it does not. */
export const shakeGain = (p: Progress): number => 1 - ease(0.05, 0.42, p.hero);

/** 1 while the 2004 screen is being read: the backdrop's clock stops, so nothing on it moves at all. */
export const calmAt = (p: Progress): number => ease(0.25, 0.55, p.aceh) * (1 - ease(0, 0.2, p.map));

const YEARS = [1970, 2027];
/** Share of the energy screen in which the Aceh dot fills the canvas; the boxes come after it. */
export const FLOOD = 0.42;

/** The map opens closer to Sumatra, where the 2004 screen left off, and draws back to the whole country. */
function opening(kind: 'desktop' | 'phone', n: number): Cam {
  const { map } = KEYS[kind];
  const e = ease(0, 0.75, n);
  return { ...map, lon: mix(map.lon - 9, map.lon, e), lat: mix(map.lat + 1, map.lat, e), dist: mix(map.dist * 0.74, map.dist, e) };
}

export function sceneAt(p: Progress, kind: 'desktop' | 'phone', path: Path = KEYS[kind]): Omit<Frame, 'time' | 'shake' | 'view'> {
  const map = ease(0, 0.3, p.map);
  return {
    field: mix(mix(mix(1, 0.4, map), 0.5, p.tilt), 0.38, p.dive),
    ember: mix(1, 0.4, ease(0, 0.6, p.aceh)),
    scene: map,
    cam: p.tilt > 0 ? camAt(kind, p.dive > 0 ? 1 + p.dive : p.tilt, path) : opening(kind, p.map),
    // Done a little before the text leaves, so the full count can be read.
    year: mix(YEARS[0], YEARS[1], clamp01((p.map - 0.2) / 0.68)),
    fall: ease(0.2, 1, p.tilt),
    energy: clamp01(p.energy / FLOOD),
  };
}
