/**
 * The "digit vapour" aura behind the alternate portrait: numbers and symbols that rise from its
 * silhouette. Loaded only when the aura is first switched on (RibbonReveal imports it lazily).
 *
 * Two passes: the rising field is computed once per character cell into a tiny texture, then the
 * full-size pass only looks up that cell and its glyph.
 */

/** Size of the aura canvas and position of the 4:5 portrait frame in it, in frame widths. Keep in sync with `.ribbon-aura` (hero.css). */
export const AURA_W = 1.8;
export const AURA_H = 1.57;
export const AURA_X = 0.4;
export const AURA_Y = 0.32;
/** Character cell, in frame widths. */
export const AURA_CELL = 0.0205;
export const AURA_COLS = Math.ceil(AURA_W / AURA_CELL);
export const AURA_ROWS = Math.ceil(AURA_H / AURA_CELL);
/** Seconds for the aura to open out from the body, and to close again. */
export const AURA_IN = 0.9;
export const AURA_OUT = 0.45;

const FIELD_W = 360;
const FIELD_H = Math.round((FIELD_W * AURA_H) / AURA_W);
const GLYPHS = '0123456789+%#/<>';

/** Next value of the aura's strength (0..1) after `dt` seconds. */
export function stepPower(power: number, on: boolean, dt: number): number {
  return Math.max(0, Math.min(1, power + (on ? dt / AURA_IN : -dt / AURA_OUT)));
}

/** Squared distance to the nearest zero cell, in place (Felzenszwalb and Huttenlocher). */
function squaredDistance(f: Float64Array, w: number, h: number): void {
  const n = Math.max(w, h);
  const v = new Int32Array(n);
  const z = new Float64Array(n + 1);
  const g = new Float64Array(n);
  const pass = (len: number, at: (q: number) => number) => {
    let k = 0;
    v[0] = 0;
    z[0] = -1e20;
    z[1] = 1e20;
    for (let q = 0; q < len; q++) g[q] = f[at(q)];
    for (let q = 1; q < len; q++) {
      let s = 0;
      for (;;) {
        const r = v[k];
        s = (g[q] + q * q - g[r] - r * r) / (2 * q - 2 * r);
        if (s > z[k] || k === 0) break;
        k--;
      }
      k++;
      v[k] = q;
      z[k] = s;
      z[k + 1] = 1e20;
    }
    k = 0;
    for (let q = 0; q < len; q++) {
      while (z[k + 1] < q) k++;
      f[at(q)] = (q - v[k]) ** 2 + g[v[k]];
    }
  };
  for (let x = 0; x < w; x++) pass(h, (q) => q * w + x);
  for (let y = 0; y < h; y++) pass(w, (q) => y * w + q);
}

/** Signed distance to the edge of an alpha mask, in cells: positive outside, negative inside. */
export function signedDistance(alpha: ArrayLike<number>, w: number, h: number): Float32Array {
  const outside = new Float64Array(w * h);
  const inside = new Float64Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const solid = alpha[i] > 127;
    outside[i] = solid ? 0 : 1e9;
    inside[i] = solid ? 1e9 : 0;
  }
  squaredDistance(outside, w, h);
  squaredDistance(inside, w, h);
  const d = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) d[i] = Math.sqrt(outside[i]) - Math.sqrt(inside[i]);
  return d;
}

/** Distance field of the portrait's silhouette, in frame widths. */
function silhouetteField(img: HTMLImageElement): Float32Array | null {
  const c = document.createElement('canvas');
  c.width = FIELD_W;
  c.height = FIELD_H;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  const s = FIELD_W / AURA_W;
  ctx.drawImage(img, AURA_X * s, AURA_Y * s, s, 1.25 * s);
  const { data } = ctx.getImageData(0, 0, FIELD_W, FIELD_H);
  const alpha = new Uint8Array(FIELD_W * FIELD_H);
  for (let i = 0; i < alpha.length; i++) alpha[i] = data[i * 4 + 3];
  const d = signedDistance(alpha, FIELD_W, FIELD_H);
  for (let i = 0; i < d.length; i++) d[i] /= s;
  return d;
}

function glyphAtlas(): Uint8Array | null {
  const c = document.createElement('canvas');
  c.width = GLYPHS.length * 64;
  c.height = 64;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.fillStyle = '#fff';
  ctx.font = '700 54px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  [...GLYPHS].forEach((g, i) => ctx.fillText(g, i * 64 + 32, 35));
  const { data } = ctx.getImageData(0, 0, c.width, 64);
  const out = new Uint8Array(c.width * 64);
  for (let i = 0; i < out.length; i++) out[i] = data[i * 4 + 3];
  return out;
}

const VERT = `#version 300 es
void main() {
  gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0, 0.0, 1.0);
}`;

const COMMON = `#version 300 es
precision highp float;
uniform sampler2D uField;
const vec2 WORLD = vec2(${AURA_W.toFixed(4)}, ${AURA_H.toFixed(4)});
const vec2 ORIGIN = vec2(${AURA_X.toFixed(4)}, ${AURA_Y.toFixed(4)});
const float CELL = ${AURA_CELL.toFixed(5)};
float dist(vec2 p) { return texture(uField, (p + ORIGIN) / WORLD).r; }
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
`;

/** One pixel per character cell: strength of the rising field (r), glyph index (g), brightness (b). */
const CELLS_FRAG = `${COMMON}
uniform float uTime;
out vec4 o;
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 5; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= 0.5; }
  return s;
}
void main() {
  vec2 id = floor(gl_FragCoord.xy);
  vec2 p = (id + 0.5) * CELL - ORIGIN;
  // the silhouette, pulled upwards in tongues that sway with the noise
  float sway = fbm(vec2(p.x * 3.2, p.y * 2.4 + uTime * 0.9)) - 0.5;
  float reach = 0.5 * (0.45 + 1.1 * fbm(vec2(p.x * 6.5 + 3.0, p.y * 1.3 + uTime * 0.675)));
  float f = 0.0;
  for (int i = 0; i < 22; i++) {
    float s = float(i) / 21.0;
    float m = smoothstep(0.11 * (1.0 - 0.8 * s), -0.012, dist(p + vec2(sway * 0.34 * s, s * reach)));
    f = max(f, m * (1.0 - s * 0.93));
  }
  float e = clamp(f * 1.45 - fbm(vec2(p.x * 7.0, p.y * 3.0 + uTime * 1.1)) * 0.85, 0.0, 1.0);
  float r = hash(id);
  float g = floor(hash(id + floor(mod(uTime, 512.0) * (1.0 + 5.0 * r))) * ${GLYPHS.length}.0);
  o = vec4(e, g / 255.0, r, 1.0);
}`;

const FRAG = `${COMMON}
uniform sampler2D uCells, uGlyphs;
uniform vec2 uSize;
uniform float uPower, uLight;
out vec4 o;
void main() {
  vec2 uv = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y) / uSize;
  vec2 q = uv * WORLD / CELL;
  vec2 p = uv * WORLD - ORIGIN;
  vec3 cell = texelFetch(uCells, ivec2(q), 0).rgb;
  float e = cell.r, d = max(dist(p), 0.0);
  float glyph = texture(uGlyphs, vec2((floor(cell.g * 255.0 + 0.5) + fract(q.x)) / ${GLYPHS.length}.0, fract(q.y))).r;
  float warm = smoothstep(0.45, 0.85, e), body = smoothstep(0.1, 0.45, e);
  vec3 dark = mix(mix(vec3(0.08, 0.56, 0.62), vec3(0.20, 0.90, 0.82), body), vec3(1.0, 0.88, 0.42), warm);
  vec3 light = mix(mix(vec3(0.02, 0.47, 0.54), vec3(0.02, 0.30, 0.38), body), vec3(0.80, 0.42, 0.0), warm);
  float a = clamp(glyph * smoothstep(0.03, 0.42, e) * (0.55 + 0.45 * cell.b) * 1.25, 0.0, 1.0);
  float halo = exp(-d * 11.0) * 0.32;
  vec4 c = vec4(mix(dark, light, uLight) * a, a);
  c += vec4(mix(vec3(0.10, 0.62, 0.62), vec3(0.25, 0.72, 0.72), uLight) * halo, halo) * (1.0 - c.a);
  // fade out before the canvas ends, and open outwards from the body
  c *= smoothstep(0.0, 0.1, min(uv.x, 1.0 - uv.x)) * smoothstep(0.0, 0.07, uv.y) * smoothstep(1.25, 1.12, p.y);
  c *= smoothstep(0.0, 0.18, uPower * 0.95 - d);
  o = vec4(c.rgb, c.a * mix(0.82, 1.0, uLight));
}`;

export interface AuraGL {
  /** Draws one frame at `time` seconds with the given strength (0..1). */
  render(time: number, power: number, light: boolean): void;
  dispose(): void;
}

function link(gl: WebGL2RenderingContext, frag: string): WebGLProgram | null {
  const prog = gl.createProgram();
  for (const [type, src] of [
    [gl.VERTEX_SHADER, VERT],
    [gl.FRAGMENT_SHADER, frag],
  ] as const) {
    const sh = gl.createShader(type);
    if (!sh) return null;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    gl.attachShader(prog, sh);
    gl.deleteShader(sh);
  }
  gl.linkProgram(prog);
  return gl.getProgramParameter(prog, gl.LINK_STATUS) ? prog : null;
}

/** Creates the aura renderer for a decoded portrait; null when WebGL2 is unavailable (the portrait then shows alone). */
export function createAuraGL(canvas: HTMLCanvasElement, img: HTMLImageElement, maxDpr = 2): AuraGL | null {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: true,
    powerPreference: 'low-power',
  });
  if (!gl) return null;
  const field = silhouetteField(img);
  const atlas = glyphAtlas();
  const cellsProg = link(gl, CELLS_FRAG);
  const prog = link(gl, FRAG);
  if (!field || !atlas || !cellsProg || !prog) return null;

  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const texture = (unit: number, filter: number) => {
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  };
  const texField = texture(0, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, FIELD_W, FIELD_H, 0, gl.RED, gl.FLOAT, field);
  const texGlyphs = texture(1, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, GLYPHS.length * 64, 64, 0, gl.RED, gl.UNSIGNED_BYTE, atlas);
  const texCells = texture(2, gl.NEAREST);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, AURA_COLS, AURA_ROWS, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  const target = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, target);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texCells, 0);

  gl.useProgram(cellsProg);
  gl.uniform1i(gl.getUniformLocation(cellsProg, 'uField'), 0);
  const uTime = gl.getUniformLocation(cellsProg, 'uTime');
  gl.useProgram(prog);
  gl.uniform1i(gl.getUniformLocation(prog, 'uField'), 0);
  gl.uniform1i(gl.getUniformLocation(prog, 'uGlyphs'), 1);
  gl.uniform1i(gl.getUniformLocation(prog, 'uCells'), 2);
  const uSize = gl.getUniformLocation(prog, 'uSize');
  const uPower = gl.getUniformLocation(prog, 'uPower');
  const uLight = gl.getUniformLocation(prog, 'uLight');

  return {
    render(time, power, light) {
      if (gl.isContextLost()) return;
      const w = Math.max(1, Math.round(canvas.clientWidth * Math.min(window.devicePixelRatio || 1, maxDpr)));
      const h = Math.max(1, Math.round((w * AURA_H) / AURA_W));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.viewport(0, 0, AURA_COLS, AURA_ROWS);
      gl.useProgram(cellsProg);
      gl.uniform1f(uTime, time);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, w, h);
      gl.useProgram(prog);
      gl.uniform2f(uSize, w, h);
      gl.uniform1f(uPower, power);
      gl.uniform1f(uLight, light ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      if (gl.isContextLost()) return;
      for (const t of [texField, texGlyphs, texCells]) gl.deleteTexture(t);
      gl.deleteFramebuffer(target);
      gl.deleteProgram(cellsProg);
      gl.deleteProgram(prog);
    },
  };
}
