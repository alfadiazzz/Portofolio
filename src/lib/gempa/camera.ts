export type Cam = { lon: number; lat: number; pitch: number; yaw: number; dist: number; cy: number };
export type View = { w: number; h: number; f: number; ex: number };
type Kind = 'desktop' | 'phone';

const KM_PER_DEG = 111;
const RAD = Math.PI / 180;
// Clip-space depth range, in the same units as fw.
const NEAR = 1;
const FAR = 400;

export type Path = { map: Cam; tilt: Cam; dive: Cam };

export const KEYS: Record<Kind, Path & { f: number; ex: number }> = {
  desktop: {
    map: { lon: 118, lat: -1.6, pitch: 89, yaw: 0, dist: 52, cy: 0.53 },
    tilt: { lon: 118.5, lat: -4, pitch: 27, yaw: -12, dist: 46, cy: 0.36 },
    dive: { lon: 121, lat: -5, pitch: 4, yaw: -6, dist: 33, cy: 0.17 },
    f: 1.15,
    ex: 2,
  },
  phone: {
    map: { lon: 118, lat: -1.6, pitch: 89, yaw: 0, dist: 82, cy: 0.45 },
    tilt: { lon: 121, lat: -5, pitch: 30, yaw: -32, dist: 40, cy: 0.3 },
    dive: { lon: 121, lat: -5, pitch: 6, yaw: -32, dist: 34, cy: 0.16 },
    f: 1.75,
    ex: 3,
  },
};

const focal = (v: View) => v.f * Math.min(v.w, 1.6 * v.h);

export function project(c: Cam, v: View, lon: number, lat: number, depthKm: number) {
  const cosP = Math.cos(c.pitch * RAD);
  const sinP = Math.sin(c.pitch * RAD);
  const cosY = Math.cos(c.yaw * RAD);
  const sinY = Math.sin(c.yaw * RAD);
  const X = lon - c.lon;
  const Z = lat - c.lat;
  const Y = (-depthKm / KM_PER_DEG) * v.ex;
  const X1 = X * cosY - Z * sinY;
  const Z1 = X * sinY + Z * cosY;
  const up = Y * cosP + Z1 * sinP;
  const fw = c.dist + Z1 * cosP - Y * sinP;
  const scale = focal(v) / fw;
  return { x: v.w / 2 + X1 * scale, y: v.h * c.cy - up * scale, scale, fw };
}

// Column-major, so it can go straight into uniformMatrix4fv. Must agree with project().
export function matrix(c: Cam, v: View): Float32Array {
  const cosP = Math.cos(c.pitch * RAD);
  const sinP = Math.sin(c.pitch * RAD);
  const cosY = Math.cos(c.yaw * RAD);
  const sinY = Math.sin(c.yaw * RAD);
  const k = -v.ex / KM_PER_DEG;

  // Each row is the coefficients of (lon, lat, depthKm, 1).
  const affine = (x: number, z: number, y: number, t: number) => [
    x,
    z,
    y * k,
    t - x * c.lon - z * c.lat,
  ];
  const X1 = affine(cosY, -sinY, 0, 0);
  const up = affine(sinY * sinP, cosY * sinP, cosP, 0);
  const fw = affine(sinY * cosP, cosY * cosP, -sinP, c.dist);

  const sx = (2 * focal(v)) / v.w;
  const sy = (2 * focal(v)) / v.h;
  const shiftY = 1 - 2 * c.cy;
  const za = (FAR + NEAR) / (FAR - NEAR);
  const zb = (-2 * FAR * NEAR) / (FAR - NEAR);
  const rows = [
    X1.map((n) => n * sx),
    up.map((n, i) => n * sy + fw[i] * shiftY),
    fw.map((n, i) => n * za + (i === 3 ? zb : 0)),
    fw,
  ];
  return Float32Array.from({ length: 16 }, (_, i) => rows[i % 4][i >> 2]);
}

/** Highest the map may be lifted, as a share of the picture height, and how far the camera may back off for it. */
const LIFT = 0.1;
const BACK_OFF = 1.8;

/**
 * Moves the picture up until every point lies above `limit` px, and backs the camera off only when that is
 * not enough. Points are [lon, lat, depthKm]. A camera that already fits is returned as it is.
 */
export function fitAbove(cam: Cam, view: View, limit: number, points: readonly (readonly [number, number, number])[]): Cam {
  const lowest = (c: Cam) => Math.max(...points.map(([lon, lat, d]) => project(c, view, lon, lat, d).y));
  const lifted = (c: Cam): Cam => ({ ...c, cy: Math.max(Math.min(c.cy, LIFT), Math.min(c.cy, c.cy - (lowest(c) - limit) / view.h)) });
  const fits = (c: Cam) => lowest(c) <= limit + 0.5;
  const near = lifted(cam);
  if (fits(near)) return near;
  let [a, b] = [1, BACK_OFF];
  for (let i = 0; i < 20; i++) {
    const middle = (a + b) / 2;
    if (fits(lifted({ ...cam, dist: cam.dist * middle }))) b = middle;
    else a = middle;
  }
  return lifted({ ...cam, dist: cam.dist * b });
}

export function camAt(kind: Kind, s: number, { map, tilt, dive }: Path = KEYS[kind]): Cam {
  const t = Math.min(2, Math.max(0, s));
  const [a, b, u] = t < 1 ? [map, tilt, t] : [tilt, dive, t - 1];
  const e = u * u * (3 - 2 * u);
  const mix = (key: keyof Cam) => a[key] * (1 - e) + b[key] * e;
  return {
    lon: mix('lon'),
    lat: mix('lat'),
    pitch: mix('pitch'),
    yaw: mix('yaw'),
    dist: mix('dist'),
    cy: mix('cy'),
  };
}
