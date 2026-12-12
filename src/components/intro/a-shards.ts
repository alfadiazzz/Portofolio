/**
 * Stencil "A" geometry, shared by the intro animation and the nav logo.
 * All coordinates live in a 100 x 100 box; the letter spans y 4..96 and is centred on x = 50.
 *
 * The letter is three flat shards:
 *  - the left leg: one long parallelogram running from bottom-left up to the whole flat top,
 *  - the crossbar wedge: the block under the apex, separated from the left leg by a
 *    diagonal stencil gap that opens from a small notch and widens down to the crossbar,
 *  - the right leg.
 * Neighbouring shards overlap by a fraction of a unit so no hairline seam shows.
 */
export const A_SHARDS: string[] = [
  // left leg (incl. the flat top)
  '15.71,96 43.52,4 57.24,4 28.29,96',
  // crossbar wedge (gap notch at ~y 40, crossbar underside at y 69.14)
  '50.76,23.62 64.29,69.14 40.48,69.14 47.14,43.24 47.14,40.57 45.62,39.81',
  // right leg
  '57,4 84.29,96 72.1,96 50.38,24.57',
];

/** The open counter under the crossbar (where the hero photo shows through while the A grows). */
export const A_COUNTER = '36.8,68.95 64.1,68.95 72.1,96 28.29,96';

/**
 * Point the intro zooms into, in the same 100 x 100 box: on the crossbar wedge, just left of its
 * seam with the right leg, so the camera goes into the body of the letter (the legs and the
 * crossbar become the window onto the page) while the letter stays centred.
 */
export const A_ZOOM_ORIGIN = { x: 57, y: 57 } as const;
