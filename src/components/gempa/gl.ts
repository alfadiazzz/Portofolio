import type { Cam, View } from '../../lib/gempa/camera';
import type { Quake } from '../../lib/gempa/data';

/** `time` is in seconds; `field`, `scene`, `fall` and `energy` run 0..1; `ember` is the backdrop's brightness. */
export type Frame = {
  time: number;
  shake: number;
  field: number;
  scene: number;
  cam: Cam;
  view: View;
  year: number;
  fall: number;
  energy: number;
  ember: number;
};

export type Renderer = {
  /** CSS pixels; the density cap is applied here. */
  resize(w: number, h: number, dpr: number): void;
  draw(f: Frame): void;
  setData(d: { story: Quake[]; cloud: Quake[]; land: ImageBitmap | HTMLImageElement }): void;
  dispose(): void;
};

const MAX_SHAKE = 1.5;

export const shakeFor = (m: number): number => Math.min(MAX_SHAKE, 0.09 * 10 ** ((m - 6.7) * 0.52));

/** Drawing buffer size, or null when there is nothing to draw on. Breakpoints match gempa.css. */
export function bufferSize(w: number, h: number, dpr: number): [number, number] | null {
  if (!(w > 0 && h > 0)) return null;
  const phone = w < 768 || h <= 480;
  const density = Math.min(dpr || 1, phone ? 1 : 1.5);
  return [Math.max(1, Math.round(w * density)), Math.max(1, Math.round(h * density))];
}

// ---------------------------------------------------------------- motion

const TAU = 2 * Math.PI;
/** Side of the noise lattice. The field repeats at this distance, so drift can wrap here unseen. */
const LATTICE = 64;
const GRAIN = 256;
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

// ---------------------------------------------------------------- WebGL helpers

const PRECISION = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
`;

function compile(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  gl.deleteShader(shader);
  return null;
}

function link(gl: WebGLRenderingContext, vert: string, frag: string): WebGLProgram | null {
  const vs = compile(gl, gl.VERTEX_SHADER, vert);
  const fs = compile(gl, gl.FRAGMENT_SHADER, frag);
  const program = vs && fs ? gl.createProgram() : null;
  if (program && vs && fs) {
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
  }
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (program && gl.getProgramParameter(program, gl.LINK_STATUS)) return program;
  gl.deleteProgram(program);
  return null;
}

/** Square single-channel tile, read texel by texel and repeating. */
function byteTile(gl: WebGLRenderingContext, size: number, value: (x: number, y: number) => number): WebGLTexture | null {
  const texture = gl.createTexture();
  if (!texture) return null;
  const bytes = Uint8Array.from({ length: size * size }, (_, i) => value(i % size, Math.floor(i / size)) * 256);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, size, size, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, bytes);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  return texture;
}

// ---------------------------------------------------------------- red field

const FIELD_VERT = `
attribute vec2 aPos;
uniform vec2 uSpan;
varying vec2 vPos;
void main() {
  vPos = (aPos * 0.5 + 0.5) * uSpan;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

// Lattice offsets arrive split into whole cells and a fraction, which keeps the
// coordinates small enough for phones that only have mediump.
const FIELD_FRAG = `${PRECISION}
varying vec2 vPos;
uniform sampler2D uLattice;
uniform sampler2D uGrain;
uniform vec2 uOuter;
uniform vec2 uInner;
uniform vec2 uSway;
uniform vec2 uJolt;
uniform vec2 uGrainAt;
uniform float uGlow;
uniform float uGrainGain;

float cell(vec2 i) {
  return texture2D(uLattice, (i + 0.5) / ${LATTICE}.0).r;
}

float noise(vec2 p, float cells) {
  vec2 i = floor(p);
  vec2 f = p - i;
  i += cells;
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(cell(i), cell(i + vec2(1.0, 0.0)), f.x),
    mix(cell(i + vec2(0.0, 1.0)), cell(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

void main() {
  vec2 p = vPos;
  p.y += uSway.x * sin(p.x * 2.0 + uSway.y) + uJolt.x * sin(p.x * 9.0 - uJolt.y);
  p *= 0.95;
  float w = noise(p + uOuter.y + 2.0 * noise(p * 0.9 + uInner.y, uInner.x), uOuter.x);
  float b = (1.0 - smoothstep(0.0, 0.24, abs(w - 0.5))) * uGlow;
  float grain = texture2D(uGrain, (gl_FragCoord.xy + uGrainAt) / ${GRAIN}.0).r - 0.5;
  float v = b + grain * uGrainGain * (0.22 + b);
  vec3 col = mix(vec3(0.045, 0.008, 0.006), vec3(0.78, 0.12, 0.05), clamp(v, 0.0, 1.0));
  col = mix(col, vec3(1.0, 0.55, 0.4), clamp((v - 0.86) * 1.4, 0.0, 0.7));
  gl_FragColor = vec4(col, 1.0);
}
`;

const fract = (n: number) => n - Math.floor(n);

/**
 * The hash behind the approved composition. Its result depends on 32-bit rounding, so every
 * step is rounded the same way here. A tile also gives every GPU the same shapes.
 */
function latticeValue(x: number, y: number): number {
  const f = Math.fround;
  const a = f(fract(f(x * f(123.34))));
  const b = f(fract(f(y * f(456.21))));
  const d = f(f(a * f(a + f(45.32))) + f(b * f(b + f(45.32))));
  return fract(f(f(a + d) * f(b + d)));
}

function createField(gl: WebGLRenderingContext) {
  const program = link(gl, FIELD_VERT, FIELD_FRAG);
  const triangle = gl.createBuffer();
  const lattice = byteTile(gl, LATTICE, latticeValue);
  const grain = byteTile(gl, GRAIN, Math.random);

  const dispose = () => {
    gl.deleteProgram(program);
    gl.deleteBuffer(triangle);
    gl.deleteTexture(lattice);
    gl.deleteTexture(grain);
  };
  if (!program || !triangle || !lattice || !grain) {
    dispose();
    return null;
  }

  gl.bindBuffer(gl.ARRAY_BUFFER, triangle);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(program, 'aPos');
  const at = (name: string) => gl.getUniformLocation(program, name);
  const uSpan = at('uSpan');
  const uLattice = at('uLattice');
  const uGrain = at('uGrain');
  const uOuter = at('uOuter');
  const uInner = at('uInner');
  const uSway = at('uSway');
  const uJolt = at('uJolt');
  const uGrainAt = at('uGrainAt');
  const uGlow = at('uGlow');
  const uGrainGain = at('uGrainGain');

  return {
    draw(f: Frame, density: number) {
      const w = gl.drawingBufferWidth;
      const h = gl.drawingBufferHeight;
      const side = Math.sqrt(w * h);
      const m = motionAt(f.time, f.shake);

      gl.disable(gl.BLEND);
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, triangle);
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, grain);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, lattice);
      gl.uniform1i(uLattice, 0);
      gl.uniform1i(uGrain, 1);
      gl.uniform2f(uSpan, w / side, h / side);
      gl.uniform2f(uOuter, Math.floor(m.outer), fract(m.outer));
      gl.uniform2f(uInner, Math.floor(m.inner), fract(m.inner));
      gl.uniform2f(uSway, (m.sway[0] * h) / side, m.sway[1]);
      gl.uniform2f(uJolt, (m.jolt[0] * h) / side, m.jolt[1]);
      gl.uniform2f(uGrainAt, m.grain[0], m.grain[1]);
      gl.uniform1f(uGlow, Math.max(0, f.ember) * Math.min(1, Math.max(0, f.field)));
      // One grain is one buffer pixel, so it looks larger and harsher on a coarser buffer.
      gl.uniform1f(uGrainGain, density / 3);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.disableVertexAttribArray(aPos);
    },
    dispose,
  };
}

// ---------------------------------------------------------------- renderer

/** Returns null when WebGL is unavailable, so the caller can show the still images. */
export function createRenderer(canvas: HTMLCanvasElement): Renderer | null {
  let gl: WebGLRenderingContext | null;
  try {
    gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false });
  } catch {
    return null;
  }
  if (!gl || gl.isContextLost()) return null;
  const ctx = gl;

  const field = createField(ctx);
  if (!field) return null;

  let visible = true;
  let density = 1;
  let disposed = false;

  return {
    resize(w, h, dpr) {
      const size = bufferSize(w, h, dpr);
      visible = size !== null;
      if (size) density = size[0] / w;
      // Assigning a size clears the canvas even when it is the same size.
      if (!size || (canvas.width === size[0] && canvas.height === size[1])) return;
      [canvas.width, canvas.height] = size;
    },
    draw(f) {
      if (disposed || !visible || ctx.isContextLost()) return;
      ctx.viewport(0, 0, ctx.drawingBufferWidth, ctx.drawingBufferHeight);
      field.draw(f, density);
    },
    // Only the 3D scene reads the quakes and the map; the red field needs neither.
    setData() {},
    // The context itself is left alone: the same canvas may be mounted again.
    dispose() {
      if (disposed) return;
      disposed = true;
      field.dispose();
    },
  };
}
