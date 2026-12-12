import { safeGet, safeSet } from './storage';
import { prefetchHeroPhoto, syncHeroPhoto } from './hero-photo';

export type Theme = 'dark' | 'light';

export function currentTheme(): Theme {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
}

/** Browser UI colour per theme (matches --bg in tokens.css and the head script). */
export const THEME_COLOR: Record<Theme, string> = { dark: '#0a0a0a', light: '#f1f1ee' };

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[theme]);
  safeSet('local', 'theme', theme);
  window.dispatchEvent(new CustomEvent('themechange', { detail: theme }));
}

/** Theme + matching hero portrait, without animation. */
function swapNow(theme: Theme): void {
  applyTheme(theme);
  void syncHeroPhoto(theme);
}

// ---- heatmap transition ----------------------------------------------------------------------
// The new theme is revealed cell by cell, like a heatmap filling in: square cells grow from the
// toggle outwards (with a little jitter), each flashing an accent shade as it flips. Built on the
// View Transitions API: the live new page (::view-transition-new(root)) is masked by an SVG of the
// revealed cells, and a canvas with the flashes rides above it in its own transition group.

/** Total length (ms) and the share of it one cell takes to grow. */
export const HEAT = { duration: 1000, cell: 0.16, spread: 0.72, jitter: 0.12 } as const;
/** Flash shades, darkest first, per theme being switched to. */
const HEAT_SHADES: Record<Theme, string[]> = {
  dark: ['#1d2b05', '#4c6b0a', '#9cc520', '#d6ff3f'],
  light: ['#c9d79a', '#8aa43a', '#5a7a10', '#3f5a00'],
};

/** Cell size in CSS px: ~34 columns on a desktop, never under 22 px. */
export function heatCellSize(width: number): number {
  return Math.max(22, Math.round(width / 34));
}

/** Grow progress (0..1) of a cell whose start delay is `delay` at overall progress `p`. */
export function cellProgress(p: number, delay: number): number {
  return Math.min(1, Math.max(0, (p - delay) / HEAT.cell));
}

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

interface Running {
  vt: { skipTransition(): void; finished: Promise<void>; ready: Promise<void> };
  target: Theme;
}
let running: Running | null = null;

/** Wheel / touch scrolling during the switch would slide the live page under the frozen old one. */
const blockScroll = (e: Event) => {
  e.preventDefault();
  e.stopImmediatePropagation();
};
function holdScroll(on: boolean): void {
  const opts = { capture: true, passive: false } as AddEventListenerOptions;
  if (on) {
    window.addEventListener('wheel', blockScroll, opts);
    window.addEventListener('touchmove', blockScroll, opts);
  } else {
    window.removeEventListener('wheel', blockScroll, opts);
    window.removeEventListener('touchmove', blockScroll, opts);
  }
  window.dispatchEvent(new CustomEvent('theme-transition', { detail: on ? 'start' : 'end' }));
}

/**
 * Switch theme. With a View Transitions API and motion allowed, the new theme fills in as a
 * heatmap grid from `origin` (the toggle button, or the top-right corner), ~1 s. Elsewhere
 * (Safari < 18, Firefox < 144, reduced motion) the swap is instant. The hero portrait swaps
 * with the theme (light theme photo).
 */
export function toggleTheme(origin?: Element | null): Theme {
  const next: Theme = (running?.target ?? currentTheme()) === 'dark' ? 'light' : 'dark';
  const doc = document as Document & {
    startViewTransition?: (cb: () => Promise<void> | void) => {
      ready: Promise<void>;
      finished: Promise<void>;
      skipTransition(): void;
    };
  };
  // A second switch while the grid is still filling: drop the first one and swap instantly.
  if (running) {
    running.vt.skipTransition();
    running = null;
    swapNow(next);
    return next;
  }
  let reduce = false;
  try {
    reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {}
  if (reduce || typeof doc.startViewTransition !== 'function') {
    swapNow(next);
    return next;
  }

  const W = innerWidth;
  const H = innerHeight;
  const el = origin ?? document.querySelector('[data-theme-toggle]');
  const r = el?.getBoundingClientRect();
  const ox = r && r.width ? r.left + r.width / 2 : W - 40;
  const oy = r && r.height ? r.top + r.height / 2 : 40;
  const size = heatCellSize(W);
  const nx = Math.ceil(W / size);
  const ny = Math.ceil(H / size);
  const far = Math.hypot(Math.max(ox, W - ox), Math.max(oy, H - oy)) || 1;
  const delays = new Float32Array(nx * ny);
  const shades = new Uint8Array(nx * ny);
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const k = j * nx + i;
      const d = Math.hypot(i * size + size / 2 - ox, j * size + size / 2 - oy) / far;
      delays[k] = d * HEAT.spread + Math.random() * HEAT.jitter;
      shades[k] = Math.floor(Math.random() * 4);
    }

  const html = document.documentElement;
  const style = document.createElement('style');
  const canvas = document.createElement('canvas');
  const dpr = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  canvas.setAttribute('aria-hidden', 'true');
  canvas.className = 'theme-heat';
  const ctx = canvas.getContext('2d');
  const colours = HEAT_SHADES[next];

  /** Mask of the revealed cells (an SVG path) + the flashes on the canvas, at progress p. */
  const frame = (p: number) => {
    let d = '';
    ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx?.clearRect(0, 0, W, H);
    for (let k = 0; k < delays.length; k++) {
      const q = cellProgress(p, delays[k]);
      if (q <= 0) continue;
      const x = (k % nx) * size;
      const y = Math.floor(k / nx) * size;
      if (q >= 1) {
        d += `M${x} ${y}h${size + 0.5}v${size + 0.5}h${-size - 0.5}z`;
        continue;
      }
      const z = size * easeInOut(q);
      const o = (size - z) / 2;
      d += `M${(x + o).toFixed(1)} ${(y + o).toFixed(1)}h${z.toFixed(1)}v${z.toFixed(1)}h${(-z).toFixed(1)}z`;
      if (ctx) {
        ctx.globalAlpha = Math.sin(q * Math.PI) * 0.85;
        ctx.fillStyle = colours[shades[k]];
        ctx.fillRect(x + 1, y + 1, size - 2, size - 2);
      }
    }
    if (ctx) ctx.globalAlpha = 1;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><path d="${d || 'M0 0'}"/></svg>`;
    const url = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
    style.textContent = `html.theme-vt::view-transition-new(root){-webkit-mask-image:${url};mask-image:${url}}`;
  };

  frame(0);
  document.head.append(style);
  html.classList.add('theme-vt');
  holdScroll(true);

  const cleanup = () => {
    html.classList.remove('theme-vt');
    style.remove();
    canvas.remove();
    holdScroll(false);
    if (running?.vt === vt) running = null;
  };

  let vt: Running['vt'];
  try {
    vt = doc.startViewTransition(async () => {
      applyTheme(next);
      document.body.append(canvas);
      // Wait (briefly) for the new portrait so the new page is captured with it.
      await Promise.race([syncHeroPhoto(next), new Promise((res) => setTimeout(res, 250))]);
    });
  } catch {
    cleanup();
    if (currentTheme() !== next) swapNow(next);
    return next;
  }
  running = { vt, target: next };
  vt.finished.catch(() => {}).finally(cleanup);
  vt.ready
    .then(() => {
      // Keeps the transition alive for the whole fill; the mask itself is driven per frame below.
      const keep = html.animate(
        { opacity: [1, 1] },
        { duration: HEAT.duration, pseudoElement: '::view-transition-new(root)' },
      );
      const t0 = performance.now();
      const tick = (now: number) => {
        if (running?.vt !== vt) return;
        const p = Math.min(1, (now - t0) / HEAT.duration);
        frame(p);
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      return keep.finished;
    })
    .catch(() => {});
  return next;
}

export function storedTheme(): Theme | null {
  const v = safeGet('local', 'theme');
  return v === 'light' || v === 'dark' ? v : null;
}

/** After load, quietly fetch the other theme's portrait so the first switch is instant. */
export function warmThemeAssets(): void {
  const go = () => prefetchHeroPhoto(currentTheme() === 'dark' ? 'light' : 'dark');
  const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
  if (w.requestIdleCallback) w.requestIdleCallback(go, { timeout: 4000 });
  else setTimeout(go, 2500);
}
