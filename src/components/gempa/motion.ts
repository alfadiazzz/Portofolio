export const MAX_SHAKE = 1.5;

export const shakeFor = (m: number): number => Math.min(MAX_SHAKE, 0.09 * 10 ** ((m - 6.7) * 0.52));

const TAU = 2 * Math.PI;
/** Side of the noise lattice. The field repeats at this distance, so drift can wrap here unseen. */
export const LATTICE = 64;
/** Side of the grain tile. */
export const GRAIN = 256;
const GRAIN_HZ = 12;
/** Lattice offset of the approved hero composition; the story opens on it. */
const START = 39.5;
const FLOW = 0.03;
/** Furthest shift, as a share of screen height. */
const REACH = 0.05;
// Saturated red moving back and forth can read as a flash. The wide sway stays under
// 3 Hz, and only a small part of the shift is allowed to tremble faster than that.
const SWAY_HZ = 2.6;
const JOLT_HZ = 9;
const JOLT_REACH = 0.006;

const wrap = (n: number, size: number) => ((n % size) + size) % size;

/** Everything that depends on time, folded here in doubles because shader floats run out of digits. */
export function motionAt(time: number, shake: number) {
  const t = START + time * FLOW;
  const reach = (REACH * Math.min(MAX_SHAKE, Math.max(0, shake))) / MAX_SHAKE;
  const jolt = Math.min(reach, JOLT_REACH);
  const step = wrap(Math.floor(time * GRAIN_HZ), GRAIN);
  return {
    outer: wrap(t, LATTICE),
    inner: wrap(t * 1.2, LATTICE),
    /** [amplitude in screen heights, phase] */
    sway: [reach - jolt, wrap(time * SWAY_HZ, 1) * TAU] as const,
    jolt: [jolt, wrap(time * JOLT_HZ, 1) * TAU] as const,
    /** Offset into the grain tile. Uneven jumps, so the grain never appears to slide. */
    grain: [(step * step * 31 + step * 97) % GRAIN, (step * step * 57 + step * 41) % GRAIN] as const,
  };
}
