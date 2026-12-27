import type { Rect, Sheet } from './timeline';

const VERT = `#version 300 es
in vec2 q;
uniform vec4 rect; uniform vec2 view, dir; uniform float amt, soft, time;
out vec2 uv; out float shade;
void main() {
  uv = q;
  vec2 c = q - 0.5;
  float across = dir.x * c.y - dir.y * c.x, along = dot(dir, c);
  // the middle of the leading edge pulls; corners and tail lag behind, with a small ripple
  float lag = amt * (across * across * 1.5 + (0.5 - along) * 0.32);
  float wave = along * 9.0 + across * 5.0 - time * 0.009;
  vec2 pos = rect.xy + q * rect.zw + (vec2(-dir.y, dir.x) * amt * 0.045 * sin(wave) - dir * lag) * soft;
  shade = amt * (0.22 * cos(wave) - abs(across) * 0.25);
  gl_Position = vec4(pos.x / view.x * 2.0 - 1.0, 1.0 - pos.y / view.y * 2.0, 0.0, 1.0);
}`;

const FRAG = `#version 300 es
precision highp float;
in vec2 uv; in float shade;
uniform sampler2D tex; uniform vec4 bg; uniform float reveal, side, zoom, opacity;
out vec4 o;
void main() {
  // unrolls from the top (side 0) or away from the portrait (side -1 / 1) behind a curved edge
  float d = side == 0.0 ? uv.y : side > 0.0 ? uv.x : 1.0 - uv.x;
  float k = side == 0.0 ? 0.0 : 0.45 * (1.0 - reveal), a = (uv.y - 0.5) * 2.0;
  float edge = reveal * (1.0 + k) - k * a * a;
  float m = reveal >= 1.0 ? 1.0 : clamp((edge - d) / (fwidth(d) + 1e-4) + 0.5, 0.0, 1.0);
  vec4 c = texture(tex, (uv - 0.5) / zoom + 0.5);
  c += vec4(bg.rgb * bg.a, bg.a) * (1.0 - c.a);
  c.rgb = clamp(c.rgb * (1.0 + shade), 0.0, 1.0);
  o = c * m * opacity;
}`;

const COLS = 16;
const ROWS = 20;
const UNIFORMS = ['rect', 'view', 'dir', 'amt', 'soft', 'time', 'bg', 'reveal', 'side', 'zoom', 'opacity'] as const;

export interface DrawOptions {
  /** 0 unrolls downwards, -1 / 1 to the left / right. */
  side?: -1 | 0 | 1;
  zoom?: number;
  opacity?: number;
  /** Colour behind a cut-out picture (0..1 rgb + alpha). */
  bg?: [number, number, number, number];
}

export interface SheetsGL {
  texture(source: TexImageSource): WebGLTexture | null;
  /** Clears the canvas; `card` is the resting picture height, which sets how far cloth may bend. */
  begin(width: number, height: number, dpr: number, time: number, card: number): void;
  sheet(tex: WebGLTexture | null, s: Sheet, opts?: DrawOptions): void;
  dispose(): void;
}

/** Draws pictures as cloth-like sheets. Null when WebGL2 is not available. */
export function createSheets(canvas: HTMLCanvasElement): SheetsGL | null {
  const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: true });
  if (!gl) return null;
  const prog = gl.createProgram();
  for (const [type, src] of [
    [gl.VERTEX_SHADER, VERT],
    [gl.FRAGMENT_SHADER, FRAG],
  ] as const) {
    const sh = gl.createShader(type);
    if (!sh) return null;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    gl.attachShader(prog, sh);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  const u = Object.fromEntries(UNIFORMS.map((n) => [n, gl.getUniformLocation(prog, n)])) as Record<
    (typeof UNIFORMS)[number],
    WebGLUniformLocation | null
  >;

  const grid: number[] = [];
  for (let j = 0; j < ROWS; j++)
    for (let i = 0; i < COLS; i++) {
      const [a, b, c, d] = [i / COLS, j / ROWS, (i + 1) / COLS, (j + 1) / ROWS];
      grid.push(a, b, c, b, a, d, a, d, c, b, c, d);
    }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(grid), gl.STATIC_DRAW);
  const q = gl.getAttribLocation(prog, 'q');
  gl.enableVertexAttribArray(q);
  gl.vertexAttribPointer(q, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  let cardH = 1;

  return {
    texture(source) {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    },
    begin(width, height, dpr, time, card) {
      const w = Math.round(width * dpr);
      const h = Math.round(height * dpr);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(u.view, width, height);
      gl.uniform1f(u.time, time);
      cardH = card;
    },
    sheet(tex, { rect, reveal, bend }, { side = 0, zoom = 1, opacity = 1, bg = [0, 0, 0, 0] } = {}) {
      if (!tex || reveal <= 0 || opacity <= 0) return;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform4f(u.rect, rect.x, rect.y, rect.w, rect.h);
      gl.uniform2f(u.dir, ...bend.dir);
      gl.uniform1f(u.amt, bend.amt);
      gl.uniform1f(u.soft, softness(rect, cardH));
      gl.uniform4fv(u.bg, bg);
      gl.uniform1f(u.reveal, reveal);
      gl.uniform1f(u.side, side);
      gl.uniform1f(u.zoom, zoom);
      gl.uniform1f(u.opacity, opacity);
      gl.drawArrays(gl.TRIANGLES, 0, grid.length / 2);
    },
    dispose() {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}

/** Bend in px: a large sheet waves less than its size would suggest. */
const softness = (r: Rect, card: number) => Math.min(r.h, card + (r.h - card) * 0.28);
