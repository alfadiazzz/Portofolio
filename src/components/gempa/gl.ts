import type { Cam, View } from '../../lib/gempa/camera';
import type { Quake } from '../../lib/gempa/data';
import { GRAIN, LATTICE, motionAt } from './motion';
import { createScene } from './scene';
import { link, PRECISION } from './webgl';

export { motionAt, shakeFor } from './motion';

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
  /** CSS pixels; the density cap is applied here. `lean` asks for the fewest pixels on a phone. */
  resize(w: number, h: number, dpr: number, lean?: boolean): void;
  draw(f: Frame): void;
  setData(d: { story: Quake[]; cloud: Quake[]; land: ImageBitmap | HTMLImageElement }): void;
  dispose(): void;
};

/** Drawing buffer size, or null when there is nothing to draw on. Breakpoints match gempa.css. */
export function bufferSize(w: number, h: number, dpr: number, lean = false): [number, number] | null {
  if (!(w > 0 && h > 0)) return null;
  const phone = w < 768 || h <= 480;
  const density = Math.min(dpr || 1, phone && (lean || dpr < 2) ? 1 : 1.5);
  return [Math.max(1, Math.round(w * density)), Math.max(1, Math.round(h * density))];
}

// ---------------------------------------------------------------- red field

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
    /** Shared with the scene, so the whole picture has one grain. */
    grain,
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
  const scene = field && createScene(ctx, field.grain);
  if (!field || !scene) {
    field?.dispose();
    return null;
  }

  let visible = true;
  let density = 1;
  let disposed = false;

  return {
    resize(w, h, dpr, lean) {
      if (disposed) return;
      const size = bufferSize(w, h, dpr, lean);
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
      if (f.scene > 0) scene.draw(f, density);
    },
    setData(d) {
      if (!disposed && !ctx.isContextLost()) scene.setData(d);
    },
    // The context itself is left alone: the same canvas may be mounted again.
    dispose() {
      if (disposed) return;
      disposed = true;
      field.dispose();
      scene.dispose();
    },
  };
}
