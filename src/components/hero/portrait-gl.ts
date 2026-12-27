import { containRect } from './ribbon-paths';

/** Offscreen 2D trail canvas dimensions (4:5 aspect matching the hero frame, after Rin's 192px buffer). */
export const TRAIL_W = 192;
export const TRAIL_H = 240;
/** Per-frame (60 Hz) alpha decay on the offscreen trail canvas. */
export const TRAIL_DECAY_60HZ = 0.045;
/** Full-portrait FBM burn sweep duration in seconds (Rin: 1.3 s). */
export const BURN_DURATION = 1.3;
/** FBM noise burn edge half-width in noise units (Rin: 0.07). */
export const BURN_EDGE = 0.07;
/** Default electric golden-yellow rim colour (#ffd43b). */
export const DEFAULT_GLOW_RGB: readonly [number, number, number] = [255, 212, 59];

/** Time-normalised destination-out decay factor for frame delta `dt` (seconds), matching 0.045 at 60 Hz. */
export function trailDecayForDt(dt: number): number {
  const clamped = Math.max(0, Math.min(0.1, dt));
  return 1 - Math.pow(1 - TRAIL_DECAY_60HZ, clamped * 60);
}

/** Brush radius in trail-canvas pixels (~10 % of the portrait width, matching Rin's 90px @ ~900px). */
export function trailBrushRadius(clientWidth: number, trailWidth = TRAIL_W): number {
  if (clientWidth <= 0) return 19;
  const r = (90 / clientWidth) * trailWidth;
  return Math.max(14, Math.min(30, r));
}

/** Normalised [x, y, w, h] box in 0..1 where an image of size nw x nh sits inside bw x bh (contain, 50% 100%). */
export function normalizedContainRect(nw: number, nh: number, bw: number, bh: number): [number, number, number, number] {
  if (nw <= 0 || nh <= 0 || bw <= 0 || bh <= 0) return [0, 0, 1, 1];
  const r = containRect(nw, nh, bw, bh);
  return [r.x / bw, r.y / bh, r.w / bw, r.h / bh];
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0 || 1e-6)));
  return t * t * (3 - 2 * t);
}

/** CPU mirror of the shader's burn front at noise value `n` (0..1) and progress `uProgress` (0..1). */
export function evalBurnFront(n: number, uProgress: number, edge = BURN_EDGE): { revealed: number; burnGlow: number } {
  const threshold = uProgress * (1 + edge * 2) - edge;
  const revealed = 1 - smoothstep(threshold - edge * 0.35, threshold + edge * 0.35, n);
  const burnGlow = 1 - smoothstep(0, edge, Math.abs(n - threshold));
  return { revealed, burnGlow };
}

/** CPU mirror of the shader's cursor-trail cutout and razor rim at trail alpha `trailAlpha` and FBM noise `n`. */
export function evalTrailCutout(trailAlpha: number, n: number): { trailMask: number; trailGlow: number } {
  const trail = trailAlpha + (n - 0.5) * 0.35;
  const trailMask = smoothstep(0.28, 0.55, trail);
  const rim = 4 * trailMask * (1 - trailMask);
  const trailGlow = Math.pow(rim, 4) * 0.8;
  return { trailMask, trailGlow };
}

/** Stamps an interpolated soft white radial brush stroke from (x0, y0) to (x1, y1) onto the trail 2D context. */
export function stampTrailSegment(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  radius: number,
  peakAlpha = 0.35,
): void {
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.max(1, Math.ceil(dist / Math.max(1, radius * 0.35)));
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 1; i <= steps; i++) {
    const t = steps === 1 && dist === 0 ? 1 : i / steps;
    const x = x0 + (x1 - x0) * t;
    const y = y0 + (y1 - y0) * t;
    const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, `rgba(255, 255, 255, ${peakAlpha})`);
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Fades the offscreen trail canvas toward transparent using destination-out. */
export function decayTrailCanvas(ctx: CanvasRenderingContext2D, w: number, h: number, decay: number): void {
  if (decay <= 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = `rgba(0, 0, 0, ${Math.min(1, decay)})`;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

const VERT_SRC = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const PRECISION = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
`;

/** The burn's noise never changes for a given canvas size, so it is drawn once into a texture (16 bits
 * packed in red + green) instead of being computed for every pixel of every frame. */
const NOISE_SRC = `${PRECISION}
varying vec2 vUv;

float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * vnoise(p);
    p *= 2.0;
    a *= 0.5;
  }
  return v / 0.9375;
}

void main() {
  float n = floor(clamp(fbm(vUv * vec2(4.2, 4.0) + 1.7), 0.0, 1.0) * 65535.0 + 0.5);
  float hi = floor(n / 256.0);
  gl_FragColor = vec4(hi / 255.0, (n - hi * 256.0) / 255.0, 0.0, 1.0);
}
`;

const FRAG_SRC = `${PRECISION}
varying vec2 vUv;
uniform sampler2D uPhoto;
uniform sampler2D uAlt;
uniform sampler2D uTrail;
uniform vec4 uPhotoRect;
uniform vec4 uAltRect;
uniform float uProgress;
uniform vec3 uGlow;
uniform sampler2D uNoise;
uniform vec2 uSize;

vec4 sampleContained(sampler2D tex, vec2 uv, vec4 rect) {
  vec2 tuv = (uv - rect.xy) / rect.zw;
  if (tuv.x < 0.0 || tuv.x > 1.0 || tuv.y < 0.0 || tuv.y > 1.0) {
    return vec4(0.0);
  }
  return texture2D(tex, tuv);
}

void main() {
  vec4 photo = sampleContained(uPhoto, vUv, uPhotoRect);
  vec4 alt = sampleContained(uAlt, vUv, uAltRect);

  vec2 bytes = texture2D(uNoise, gl_FragCoord.xy / uSize).rg;
  float n = (bytes.r * 65280.0 + bytes.g * 255.0) / 65535.0;
  float edge = 0.07;
  float threshold = uProgress * (1.0 + edge * 2.0) - edge;
  float revealed = 1.0 - smoothstep(threshold - edge * 0.35, threshold + edge * 0.35, n);
  float burnGlow = 1.0 - smoothstep(0.0, edge, abs(n - threshold));

  float tAlpha = texture2D(uTrail, vUv).a;
  float trail = tAlpha + (n - 0.5) * 0.35;
  float trailMask = smoothstep(0.28, 0.55, trail);
  float rim = 4.0 * trailMask * (1.0 - trailMask);
  float trailGlow = pow(rim, 4.0) * 0.8;

  float coverage = mix(photo.a, alt.a, revealed);
  float showPhoto = mix(revealed, 1.0 - revealed, trailMask * coverage);

  vec4 pPremul = vec4(photo.rgb * photo.a, photo.a);
  vec4 aPremul = vec4(alt.rgb * alt.a, alt.a);
  vec4 color = mix(aPremul, pPremul, showPhoto);

  float sil = max(photo.a, alt.a);
  float glow = clamp(burnGlow + trailGlow, 0.0, 1.0) * sil;
  color.rgb += uGlow * glow;
  color.a = max(color.a, glow);

  gl_FragColor = color;
}
`;

export interface PortraitGL {
  setImages(photo: TexImageSource, photoW: number, photoH: number, alt: TexImageSource, altW: number, altH: number): void;
  updateTrail(trailCanvas: HTMLCanvasElement): void;
  render(progress: number, glowRgb: readonly [number, number, number], boxW: number, boxH: number): void;
  clear(): void;
  dispose(): void;
}

function compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

function createProgram(gl: WebGLRenderingContext, fragment: string): WebGLProgram | null {
  const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragment);
  const prog = vs && fs ? gl.createProgram() : null;
  if (prog && vs && fs) {
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    // one vertex buffer serves both programs
    gl.bindAttribLocation(prog, 0, 'aPos');
    gl.linkProgram(prog);
  }
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (prog && !gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.deleteProgram(prog);
    return null;
  }
  return prog;
}

function createLinearTexture(gl: WebGLRenderingContext): WebGLTexture | null {
  const tex = gl.createTexture();
  if (!tex) return null;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  return tex;
}

/** Creates the lightweight WebGL1 portrait reveal renderer; returns null if WebGL is unavailable. */
export function createPortraitGL(canvas: HTMLCanvasElement): PortraitGL | null {
  let gl: WebGLRenderingContext | null = null;
  try {
    gl = (canvas.getContext('webgl', {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: true,
      powerPreference: 'low-power',
    }) ||
      canvas.getContext('experimental-webgl', {
        alpha: true,
        antialias: false,
        premultipliedAlpha: true,
      })) as WebGLRenderingContext | null;
  } catch {
    return null;
  }
  if (!gl) return null;

  const prog = createProgram(gl, FRAG_SRC);
  const noiseProg = createProgram(gl, NOISE_SRC);
  if (!prog || !noiseProg) {
    gl.deleteProgram(prog);
    gl.deleteProgram(noiseProg);
    return null;
  }

  const buf = gl.createBuffer();
  const texPhoto = createLinearTexture(gl);
  const texAlt = createLinearTexture(gl);
  const texTrail = createLinearTexture(gl);
  const texNoise = createLinearTexture(gl);
  const noiseTarget = gl.createFramebuffer();
  const release = () => {
    for (const t of [texPhoto, texAlt, texTrail, texNoise]) gl.deleteTexture(t);
    gl.deleteFramebuffer(noiseTarget);
    gl.deleteBuffer(buf);
    gl.deleteProgram(prog);
    gl.deleteProgram(noiseProg);
  };
  if (!buf || !texPhoto || !texAlt || !texTrail || !texNoise || !noiseTarget) {
    release();
    return null;
  }
  // packed values must not be blended with their neighbours
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  // Initialise 1x1 transparent trail texture so renders before any trail upload are clean.
  gl.bindTexture(gl.TEXTURE_2D, texTrail);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));

  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const uPhoto = gl.getUniformLocation(prog, 'uPhoto');
  const uAlt = gl.getUniformLocation(prog, 'uAlt');
  const uTrail = gl.getUniformLocation(prog, 'uTrail');
  const uPhotoRect = gl.getUniformLocation(prog, 'uPhotoRect');
  const uAltRect = gl.getUniformLocation(prog, 'uAltRect');
  const uProgress = gl.getUniformLocation(prog, 'uProgress');
  const uGlow = gl.getUniformLocation(prog, 'uGlow');
  const uNoise = gl.getUniformLocation(prog, 'uNoise');
  const uSize = gl.getUniformLocation(prog, 'uSize');

  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);

  let photoDims: [number, number] = [4, 5];
  let altDims: [number, number] = [4, 5];
  let disposed = false;

  let noiseW = 0;
  let noiseH = 0;
  /** Draws the noise texture at the canvas size, only when that size changed. */
  const drawNoise = () => {
    const { width: w, height: h } = canvas;
    if (w === noiseW && h === noiseH) return;
    noiseW = w;
    noiseH = h;
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, texNoise);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, noiseTarget);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texNoise, 0);
    gl.viewport(0, 0, w, h);
    gl.useProgram(noiseProg);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };

  return {
    setImages(photo, photoW, photoH, alt, altW, altH) {
      if (disposed || gl.isContextLost()) return;
      photoDims = [photoW, photoH];
      altDims = [altW, altH];
      gl.bindTexture(gl.TEXTURE_2D, texPhoto);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, photo);
      gl.bindTexture(gl.TEXTURE_2D, texAlt);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, alt);
    },
    updateTrail(trailCanvas) {
      if (disposed || gl.isContextLost()) return;
      gl.bindTexture(gl.TEXTURE_2D, texTrail);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, trailCanvas);
    },
    render(progress, glowRgb, boxW, boxH) {
      if (disposed || gl.isContextLost()) return;
      drawNoise();
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      gl.useProgram(prog);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texPhoto);
      gl.uniform1i(uPhoto, 0);

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, texAlt);
      gl.uniform1i(uAlt, 1);

      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, texTrail);
      gl.uniform1i(uTrail, 2);

      gl.activeTexture(gl.TEXTURE3);
      gl.bindTexture(gl.TEXTURE_2D, texNoise);
      gl.uniform1i(uNoise, 3);
      gl.uniform2f(uSize, canvas.width, canvas.height);

      const pRect = normalizedContainRect(photoDims[0], photoDims[1], boxW, boxH);
      const aRect = normalizedContainRect(altDims[0], altDims[1], boxW, boxH);
      gl.uniform4f(uPhotoRect, pRect[0], pRect[1], pRect[2], pRect[3]);
      gl.uniform4f(uAltRect, aRect[0], aRect[1], aRect[2], aRect[3]);
      gl.uniform1f(uProgress, Math.max(0, Math.min(1, progress)));
      gl.uniform3f(uGlow, glowRgb[0] / 255, glowRgb[1] / 255, glowRgb[2] / 255);

      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    clear() {
      if (disposed || gl.isContextLost()) return;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (!gl.isContextLost()) release();
    },
  };
}
