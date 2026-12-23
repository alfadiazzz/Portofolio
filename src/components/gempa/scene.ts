import { matrix, project } from '../../lib/gempa/camera';
import { storyStats, yearOf, type Quake } from '../../lib/gempa/data';
import type { Frame, Renderer } from './gl';
import { GRAIN, motionAt } from './motion';
import { link, PRECISION, uniforms, vertices } from './webgl';

type SceneData = Parameters<Renderer['setData']>[0];

// Area covered by land.webp, in degrees.
const WEST = 88;
const NORTH = 12;
const SPAN = [60, 28];
/** Power of two, because WebGL1 only builds the smaller copies a tilted map needs for such sizes. */
const TEXTURE = [2048, 1024];
/** Depth in km of the sheets under the map, deepest first. Together they read as one thick slab. */
const SHEETS = [36, 31.5, 27, 22.5, 18, 13.5, 9, 4.5];
/** Shallower quakes sit so close to the map that a stem would only be clutter. */
const STEM_FROM = 45;
const GRID_FLOOR = 600;

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const ease = (a: number, b: number, n: number) => {
  const t = clamp01((n - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Sorts `order` in place, so that near points are drawn over far ones. Keeping it makes the next sort cheap. */
export function farToNear(m: Float32Array, spots: number[][], fall: number, order: number[]): number[] {
  const away = spots.map(([lon, lat, d]) => m[3] * lon + m[7] * lat + m[11] * d * fall + m[15]);
  return order.sort((a, b) => away[b] - away[a]);
}

/** Radius of the Aceh dot centred at (x, y) while it grows over a w by h screen. `e` runs 0..1. */
export function floodRadius(x: number, y: number, w: number, h: number, r: number, e: number): number {
  const farthest = Math.hypot(Math.max(x, w - x), Math.max(y, h - y));
  // The dot can start off screen; it first catches up with the edge, then floods.
  const edge = Math.hypot(Math.max(0, -x, x - w), Math.max(0, -y, y - h));
  const start = r + edge * ease(0, 0.15, e);
  return start + (Math.max(farthest * 1.05, start) - start) * ease(0, 1, e);
}

// ---------------------------------------------------------------- shaders
// Every shader outputs premultiplied colour: light with zero alpha adds up, solid parts cover.

const GRAIN_AT = `
uniform sampler2D uGrain;
uniform vec2 uGrainAt;
uniform float uGrainGain;
float grain() { return (texture2D(uGrain, (gl_FragCoord.xy + uGrainAt) / ${GRAIN}.0).r - 0.5) * uGrainGain; }
`;

const LAND_VERT = `
attribute vec2 aPos;
uniform mat4 uMatrix;
uniform float uDepth;
varying vec2 vUv;
void main() {
  vUv = vec2((aPos.x - ${WEST}.0) / ${SPAN[0]}.0, (${NORTH}.0 - aPos.y) / ${SPAN[1]}.0);
  gl_Position = uMatrix * vec4(aPos, uDepth, 1.0);
}
`;

// The coast is found where the mask crosses one half and measured in screen pixels, so it stays
// sharp at any zoom. Islands too small for that show through the outline channel.
const landFrag = (derivatives: boolean) => `${derivatives ? '#extension GL_OES_standard_derivatives : enable\n' : ''}${PRECISION}
varying vec2 vUv;
uniform sampler2D uLand;
uniform float uSheet;
uniform float uLine;
uniform float uAlpha;
${GRAIN_AT}
void main() {
  vec3 m = texture2D(uLand, vUv).rgb;
  float fill = m.r;
  float edge = m.b;
  ${derivatives ? `
  float slope = length(vec2(dFdx(m.r), dFdy(m.r)));
  float px = (m.r - 0.5) / max(slope, 0.02);
  fill = clamp(px + 0.5, 0.0, 1.0);
  edge = max(clamp(uLine * 0.5 + 0.5 - abs(px), 0.0, 1.0) * step(0.02, slope), m.b * (1.0 - fill) * 0.55);` : ''}
  if (uSheet > 0.0) {
    float a = fill * uAlpha;
    gl_FragColor = vec4(mix(vec3(0.52, 0.065, 0.03), vec3(0.20, 0.02, 0.01), uSheet) * a, a);
    return;
  }
  vec2 rim = min(vUv, 1.0 - vUv);
  float near = smoothstep(0.0, 0.12, rim.x) * smoothstep(0.0, 0.12, rim.y);
  vec4 col = vec4(0.55, 0.085, 0.04, 1.0) * m.g * 0.35 * near;
  vec3 land = vec3(0.769, 0.129, 0.059);
  col = mix(col, vec4(land * (1.0 + grain() * 0.5), 1.0), fill);
  col = mix(col, vec4(1.0, 0.667, 0.549, 1.0), edge * 0.9);
  gl_FragColor = col * uAlpha;
}
`;

const LINE_VERT = `
attribute vec3 aFrom;
attribute vec3 aTo;
attribute vec2 aCorner;
attribute vec2 aQuake;
uniform mat4 uMatrix;
uniform vec2 uHalf;
uniform float uFall;
uniform float uYear;
uniform float uDensity;
uniform float uFocal;
uniform vec2 uWidth;
uniform float uSpread;
varying float vAcross;
varying float vAlong;
varying float vSolid;
varying float vReach;
varying float vShow;
void main() {
  vec4 a = uMatrix * vec4(aFrom.xy, aFrom.z * uFall, 1.0);
  vec4 b = uMatrix * vec4(aTo.xy, aTo.z * uFall, 1.0);
  if (min(a.w, b.w) < 1.0 || aQuake.x > uYear) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  vec2 from = a.xy / a.w * uHalf;
  vec2 to = b.xy / b.w * uHalf;
  float len = length(to - from);
  vec2 dir = len > 0.001 ? (to - from) / len : vec2(0.0, 1.0);
  vSolid = 0.5 * uDensity * clamp(uFocal / b.w * aQuake.y * 0.7, uWidth.x, uWidth.y);
  vReach = vSolid + 1.0 + uSpread * uDensity;
  vAcross = aCorner.y * vReach;
  vAlong = aCorner.x;
  vShow = smoothstep(0.0, 24.0 * uDensity, len) * min(1.0, (uYear - aQuake.x) / 0.6);
  gl_Position = vec4((mix(from, to, aCorner.x) + vec2(-dir.y, dir.x) * vAcross) / uHalf, 0.0, 1.0);
}
`;

const LINE_FRAG = `${PRECISION}
varying float vAcross;
varying float vAlong;
varying float vSolid;
varying float vReach;
varying float vShow;
uniform vec4 uTop;
uniform vec4 uBottom;
uniform float uGlow;
void main() {
  vec4 col = mix(uTop, uBottom, vAlong);
  float d = abs(vAcross);
  float solid = clamp(vSolid + 0.5 - d, 0.0, 1.0);
  float soft = max(0.0, 1.0 - d / vReach);
  float a = solid * col.a * vShow;
  vec3 light = vec3(1.0, 0.25, 0.08) * soft * soft * uGlow * col.a * vShow;
  gl_FragColor = vec4(col.rgb * a + light, a);
}
`;

const CLOUD_VERT = `
attribute vec3 aPos;
attribute float aYear;
uniform mat4 uMatrix;
uniform float uFall;
uniform float uYear;
uniform float uDensity;
uniform float uFocal;
varying float vLight;
void main() {
  // The deep part of the plate is sparse, so it gets more light than the crowded surface.
  vLight = mix(1.0, 2.0, uFall * smoothstep(60.0, 350.0, aPos.z));
  gl_Position = aYear > uYear ? vec4(2.0, 2.0, 2.0, 1.0) : uMatrix * vec4(aPos.xy, aPos.z * uFall, 1.0);
  gl_PointSize = uDensity * clamp(uFocal / gl_Position.w * 0.085, 2.4, 4.2);
}
`;

const CLOUD_FRAG = `${PRECISION}
uniform float uAlpha;
varying float vLight;
void main() {
  float a = (1.0 - smoothstep(0.5, 1.0, length(gl_PointCoord * 2.0 - 1.0))) * uAlpha * vLight;
  gl_FragColor = vec4(vec3(1.0, 0.50, 0.34) * a, 0.0);
}
`;

// Squares instead of GL points: phones cap a point's size and drop it once its centre leaves the
// screen, and the Aceh dot does both.
// Uniforms used by both shaders need one stated precision, or phones without highp refuse to link them.
const QUAKE_VERT = `
attribute vec3 aPos;
attribute vec2 aCorner;
attribute vec3 aQuake;
uniform mat4 uMatrix;
uniform vec2 uHalf;
uniform float uFall;
uniform float uYear;
uniform mediump float uDensity;
uniform float uFocal;
uniform float uRings;
uniform float uFlood;
uniform float uOthers;
uniform mediump float uCores;
varying vec2 vUnit;
varying vec3 vSize;
varying vec2 vRing;
varying float vShow;
varying float vDeep;
void main() {
  vec4 c = uMatrix * vec4(aPos.xy, aPos.z * uFall, 1.0);
  float age = uYear - aQuake.x;
  if (c.w < 1.0 || age < 0.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  float r = uDensity * max(1.3, uFocal / c.w * aQuake.y) * (1.0 + 0.13 * uFall);
  float born = min(1.0, age / 0.6);
  float glow = (3.0 * r + 2.0 * uDensity) * born;
  r *= born * (2.0 - born) * (1.0 + 0.5 * sin(3.14159 * born));
  if (aQuake.z > 0.5 && uFlood > 0.0) r = uFlood;
  vShow = aQuake.z > 0.5 ? 1.0 : uOthers;
  r *= vShow;
  float spread = min(1.0, age / 2.0);
  float ring = r + (2.5 * r + 9.0 * uDensity) * sqrt(spread);
  float ringShow = (1.0 - spread) * (1.0 - spread) * uRings;
  float extent = uCores > 0.5 ? r + 1.0 : max(max(1.0, r + glow), ringShow > 0.0 ? ring + 2.0 * uDensity : 0.0);
  vUnit = aCorner;
  vSize = vec3(r, r + glow, 1.0) / extent;
  vRing = vec2(ring / extent, ringShow);
  vDeep = min(1.0, aPos.z / 640.0);
  gl_Position = vec4(c.xy / c.w + aCorner * extent / uHalf, 0.0, 1.0);
}
`;

const QUAKE_FRAG = `${PRECISION}
varying vec2 vUnit;
varying vec3 vSize;
varying vec2 vRing;
varying float vShow;
varying float vDeep;
uniform mediump float uDensity;
uniform float uAlpha;
uniform float uEnergy;
uniform mediump float uCores;
${GRAIN_AT}
void main() {
  float d = length(vUnit);
  float inside = (vSize.x - d) / vSize.z;
  if (uCores > 0.5) {
    vec3 pale = mix(vec3(1.0, 0.9137, 0.8745), vec3(1.0, 0.69, 0.52), vDeep * (1.0 - uEnergy));
    pale *= 1.0 + grain() * 0.2 * (1.0 - uEnergy);
    // A faint warm rim keeps overlapping dots apart.
    pale *= mix(vec3(1.0, 0.72, 0.62), vec3(1.0), smoothstep(0.0, 1.4 * uDensity, inside));
    // Dots leave by shrinking; see-through ones would turn grey.
    gl_FragColor = vec4(pale, 1.0) * clamp(inside + 0.5, 0.0, 1.0) * min(1.0, vShow * 3.0) * uAlpha;
    return;
  }
  float halo = clamp((vSize.y - d) / (vSize.y - vSize.x), 0.0, 1.0);
  float ring = clamp(uDensity * 0.7 + 0.5 - abs(d - vRing.x) / vSize.z, 0.0, 1.0) * vRing.y;
  vec3 light = mix(vec3(1.0, 0.16, 0.05), vec3(1.0, 0.29, 0.16), halo) * halo * (0.2 + 0.28 * halo);
  light += vec3(1.0, 0.72, 0.6) * ring * 0.8;
  gl_FragColor = vec4(light, 0.0) * vShow * uAlpha;
}
`;

// ---------------------------------------------------------------- geometry

const CORNERS = [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const;
/** Two triangles per square. */
const SQUARE = [0, 1, 2, 2, 1, 3];
const squareIndices = (order: number[]) => order.flatMap((i) => SQUARE.map((c) => i * 4 + c));
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

type Segment = { from: number[]; to: number[]; year: number; size: number };
const segmentVertices = (segments: Segment[]) =>
  segments.flatMap(({ from, to, year, size }) =>
    CORNERS.flatMap(([end, side]) => [...from, ...to, (end + 1) / 2, side, year, size]),
  );

function gridSegments(depth: number): Segment[] {
  const line = (from: number[], to: number[]) => ({ from: [...from, depth], to: [...to, depth], year: 0, size: 0 });
  return [
    ...range(13).map((i) => line([94 + i * 4, -12], [94 + i * 4, 8])),
    ...range(6).map((i) => line([94, -12 + i * 4], [142, -12 + i * 4])),
  ];
}

/** Dot radius in degrees. */
const sizeOf = (m: number) => 0.085 * 10 ** ((m - 6.7) * 0.45);

// ---------------------------------------------------------------- scene

/** The tilted map and its quakes. Draws nothing until setData; `grain` stays owned by the caller. */
export function createScene(gl: WebGLRenderingContext, grain: WebGLTexture) {
  const derivatives = gl.getExtension('OES_standard_derivatives') !== null;
  const landProgram = link(gl, LAND_VERT, landFrag(derivatives));
  const lineProgram = link(gl, LINE_VERT, LINE_FRAG);
  const cloudProgram = link(gl, CLOUD_VERT, CLOUD_FRAG);
  const quakeProgram = link(gl, QUAKE_VERT, QUAKE_FRAG);
  const texture = gl.createTexture();
  const quakeOrder = gl.createBuffer();
  const lineOrder = gl.createBuffer();

  const disposeShared = () => {
    for (const program of [landProgram, lineProgram, cloudProgram, quakeProgram]) gl.deleteProgram(program);
    for (const buffer of [quakeOrder, lineOrder]) gl.deleteBuffer(buffer);
    gl.deleteTexture(texture);
  };
  if (!landProgram || !lineProgram || !cloudProgram || !quakeProgram || !texture || !quakeOrder || !lineOrder) {
    disposeShared();
    return null;
  }

  const lineLayout = { aFrom: 3, aTo: 3, aCorner: 2, aQuake: 2 };
  const plane = vertices(gl, landProgram, { aPos: 2 });
  const grid = vertices(gl, lineProgram, lineLayout);
  const stems = vertices(gl, lineProgram, lineLayout);
  const cloud = vertices(gl, cloudProgram, { aPos: 3, aYear: 1 });
  const quakes = vertices(gl, quakeProgram, { aPos: 3, aCorner: 2, aQuake: 3 });

  const land = uniforms(gl, landProgram, ['uMatrix', 'uDepth', 'uLand', 'uSheet', 'uLine', 'uAlpha', 'uGrain', 'uGrainAt', 'uGrainGain']);
  const line = uniforms(gl, lineProgram, [
    'uMatrix', 'uHalf', 'uFall', 'uYear', 'uDensity', 'uFocal', 'uWidth', 'uSpread', 'uTop', 'uBottom', 'uGlow',
  ]);
  const dust = uniforms(gl, cloudProgram, ['uMatrix', 'uFall', 'uYear', 'uDensity', 'uFocal', 'uAlpha']);
  const dot = uniforms(gl, quakeProgram, [
    'uMatrix', 'uHalf', 'uFall', 'uYear', 'uDensity', 'uFocal', 'uRings', 'uFlood', 'uOthers', 'uAlpha', 'uEnergy', 'uCores',
    'uGrain', 'uGrainAt', 'uGrainGain',
  ]);

  // The whole map first, then only the part with Indonesia in it, which is all the sheets need.
  const rect = (w: number, e: number, s: number, n: number) => [w, s, e, s, w, n, e, n];
  plane.fill([...rect(WEST, WEST + SPAN[0], NORTH - SPAN[1], NORTH), ...rect(94.5, 141.5, -11.5, 6.5)]);
  const floorAt = gridSegments(0).length * 6;
  const gridLines = [...gridSegments(0), ...gridSegments(GRID_FLOOR)];
  grid.fill(segmentVertices(gridLines));

  let spots: number[][] = [];
  let order: number[] = [];
  let indices = new Uint16Array(0);
  /** What the uploaded draw order was sorted for. */
  let sortedFor = '';
  let top = 0;
  let topSize = 0;
  let lastYear = 0;

  function setLand(image: SceneData['land']) {
    const copy = document.createElement('canvas');
    [copy.width, copy.height] = TEXTURE;
    const pen = copy.getContext('2d');
    pen?.drawImage(image, 0, 0, copy.width, copy.height);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, pen ? copy : image);
    // Gives the 8 MB back now instead of at some later collection.
    copy.width = copy.height = 0;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, pen ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    if (!pen) return;
    gl.generateMipmap(gl.TEXTURE_2D);
    const sharper = gl.getExtension('EXT_texture_filter_anisotropic');
    if (sharper) {
      const most = gl.getParameter(sharper.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number;
      gl.texParameterf(gl.TEXTURE_2D, sharper.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, most));
    }
  }

  return {
    setData(d: SceneData) {
      if (!d.story.length) return;
      setLand(d.land);
      top = d.story.indexOf(storyStats(d.story).top);
      topSize = sizeOf(d.story[top].m);
      lastYear = yearOf(d.story[d.story.length - 1].t);
      spots = d.story.map((q) => [q.lon, q.lat, q.d]);
      order = range(spots.length);
      indices = new Uint16Array(spots.length * 6);
      sortedFor = '';

      const info = (q: Quake) => [yearOf(q.t), sizeOf(q.m)];
      quakes.fill(
        d.story.flatMap((q, i) =>
          CORNERS.flatMap((corner) => [...spots[i], ...corner, ...info(q), i === top ? 1 : 0]),
        ),
      );
      const deep = d.story.filter((q) => q.d > STEM_FROM);
      stems.fill(
        segmentVertices(
          deep.map((q) => ({ from: [q.lon, q.lat, 0], to: [q.lon, q.lat, q.d], year: yearOf(q.t), size: sizeOf(q.m) })),
        ),
      );
      cloud.fill(d.cloud.flatMap((q) => [q.lon, q.lat, q.d, yearOf(q.t)]));
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, lineOrder);
      const lines = Math.max(deep.length, gridLines.length);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(squareIndices(range(lines))), gl.STATIC_DRAW);
    },

    /** Draws over whatever is on the canvas. */
    draw(f: Frame, density: number) {
      if (!spots.length) return;
      const { cam, view, fall, year } = f;
      const m = matrix(cam, view);
      const centre = project(cam, view, cam.lon, cam.lat, 0);
      const focal = centre.scale * centre.fw;
      const half = [gl.drawingBufferWidth / 2, gl.drawingBufferHeight / 2] as const;
      const energy = clamp01(f.energy);
      const others = 1 - ease(0, 0.55, energy);
      const alpha = clamp01(f.scene) * others;
      const gain = density / 3;
      const tilt = 1 - ease(20, 75, cam.pitch);
      const grainAt = motionAt(f.time, f.shake).grain;

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, grain);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);

      const lines = (mesh: typeof grid, first: number, count: number, look: () => void) => {
        gl.useProgram(lineProgram);
        gl.uniformMatrix4fv(line.uMatrix, false, m);
        gl.uniform2f(line.uHalf, ...half);
        gl.uniform1f(line.uYear, year);
        gl.uniform1f(line.uDensity, density);
        gl.uniform1f(line.uFocal, focal);
        look();
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, lineOrder);
        mesh.use(() => gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, first * 2));
      };
      const drawGrid = (first: number, strength: number) => {
        if (strength <= 0) return;
        lines(grid, first, floorAt, () => {
          gl.uniform1f(line.uFall, 1);
          gl.uniform2f(line.uWidth, 0.7, 0.7);
          gl.uniform1f(line.uSpread, 0);
          gl.uniform1f(line.uGlow, 0);
          gl.uniform4f(line.uTop, 1, 0.5, 0.38, strength);
          gl.uniform4f(line.uBottom, 1, 0.5, 0.38, strength);
        });
      };

      if (alpha > 0) {
        drawGrid(floorAt, 0.16 * alpha * fall * (1 - ease(6, 24, cam.pitch)));

        gl.useProgram(landProgram);
        gl.uniformMatrix4fv(land.uMatrix, false, m);
        gl.uniform1i(land.uLand, 0);
        gl.uniform1i(land.uGrain, 1);
        gl.uniform2f(land.uGrainAt, ...grainAt);
        gl.uniform1f(land.uGrainGain, gain);
        gl.uniform1f(land.uLine, 0.9 * density);
        plane.use(() => {
          if (tilt > 0) {
            gl.uniform1f(land.uAlpha, 0.9 * alpha * tilt);
            for (const depth of SHEETS) {
              gl.uniform1f(land.uDepth, depth);
              gl.uniform1f(land.uSheet, depth / SHEETS[0]);
              gl.drawArrays(gl.TRIANGLE_STRIP, 4, 4);
            }
          }
          gl.uniform1f(land.uAlpha, alpha);
          gl.uniform1f(land.uDepth, 0);
          gl.uniform1f(land.uSheet, 0);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        });

        drawGrid(0, 0.2 * alpha * tilt);

        if (fall > 0) {
          lines(stems, 0, (stems.count / 4) * 6, () => {
            gl.uniform1f(line.uFall, fall);
            gl.uniform2f(line.uWidth, 1.2, 2.2);
            gl.uniform1f(line.uSpread, 4);
            gl.uniform1f(line.uGlow, 0.3);
            gl.uniform4f(line.uTop, 1, 0.47, 0.31, 0);
            gl.uniform4f(line.uBottom, 1, 0.75, 0.63, 0.75 * alpha);
          });
        }

        gl.useProgram(cloudProgram);
        gl.uniformMatrix4fv(dust.uMatrix, false, m);
        gl.uniform1f(dust.uFall, fall);
        gl.uniform1f(dust.uYear, year);
        gl.uniform1f(dust.uDensity, density);
        gl.uniform1f(dust.uFocal, focal);
        gl.uniform1f(dust.uAlpha, 0.4 * alpha);
        cloud.use(() => gl.drawArrays(gl.POINTS, 0, cloud.count));
      }

      let flood = 0;
      if (energy > 0) {
        const [lon, lat, d] = spots[top];
        const p = project(cam, view, lon, lat, d * fall);
        const size = Math.max(1.3, p.scale * topSize) * (1 + 0.13 * fall);
        flood = density * floodRadius(p.x, p.y, view.w, view.h, size, energy);
      }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, quakeOrder);
      const sortFor = `${energy > 0}|${fall}|${m.join()}`;
      if (sortFor !== sortedFor) {
        sortedFor = sortFor;
        farToNear(m, spots, fall, order);
        // The growing dot covers everything, including quakes nearer to the camera.
        if (energy > 0) order.push(...order.splice(order.indexOf(top), 1));
        order.forEach((quake, i) => SQUARE.forEach((corner, c) => (indices[i * 6 + c] = quake * 4 + corner)));
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.DYNAMIC_DRAW);
      }
      // Once the others are gone, only the Aceh dot at the end of the list is left to draw.
      const first = others > 0 ? 0 : order.length - 1;
      gl.useProgram(quakeProgram);
      gl.uniformMatrix4fv(dot.uMatrix, false, m);
      gl.uniform2f(dot.uHalf, ...half);
      gl.uniform1f(dot.uFall, fall);
      gl.uniform1f(dot.uYear, year);
      gl.uniform1f(dot.uDensity, density);
      gl.uniform1f(dot.uFocal, focal);
      // Rings run on story time, which stops at the end of the data; without this the last ones would freeze.
      gl.uniform1f(dot.uRings, 1 - ease(lastYear, Math.ceil(lastYear), year));
      gl.uniform1f(dot.uFlood, flood);
      gl.uniform1f(dot.uOthers, others);
      gl.uniform1f(dot.uAlpha, clamp01(f.scene));
      gl.uniform1f(dot.uEnergy, energy);
      gl.uniform1i(dot.uGrain, 1);
      gl.uniform2f(dot.uGrainAt, ...grainAt);
      gl.uniform1f(dot.uGrainGain, gain);
      quakes.use(() => {
        // All the light first, then the dots, so a crowded area glows without burning its dots away.
        for (const cores of [0, 1]) {
          // Light that adds up runs out of red first and turns yellow; screening it ends in the pale tone.
          gl.blendFunc(gl.ONE, cores ? gl.ONE_MINUS_SRC_ALPHA : gl.ONE_MINUS_SRC_COLOR);
          gl.uniform1f(dot.uCores, cores);
          gl.drawElements(gl.TRIANGLES, (order.length - first) * 6, gl.UNSIGNED_SHORT, first * 12);
        }
      });
    },

    dispose() {
      disposeShared();
      for (const mesh of [plane, grid, stems, cloud, quakes]) mesh.dispose();
    },
  };
}
