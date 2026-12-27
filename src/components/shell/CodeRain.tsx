import { useEffect, useRef } from 'react';

/**
 * Background glyph grid, modelled on the Jervin reference video: a fixed grid of small mono
 * glyphs in square cells, each at its own dim level, with some cells left empty. The grid barely
 * moves (a few glyphs swap now and then); the life comes from short horizontal "decode" runs that
 * light up cell by cell, scramble while lit, then fade back and settle on a new glyph. Now and then
 * one lit glyph is teal. It does not fall. The bottom of the viewport fades out: each row is drawn at
 * its own strength (a CSS mask over the whole screen looks the same but Safari redoes it every frame).
 *
 * Cheap: only changed and lit cells are redrawn, ~16 fps (10 on phones), paused while the tab is
 * hidden, drawn once and left static under reduced motion.
 */
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789{}[]()<>=;:/\\|&*+-_#$%@!?.,'.split('');
const EMPTY = 255;
const FADE_MS = 450;
/** Where the grid starts to thin out above the bottom bar, and where it is gone (share of the height). */
const THIN = [0.76, 0.9] as const;
const TEAL_DARK = '125,214,194';
const TEAL_LIGHT = '13,138,122';

type Run = { row: number; col: number; len: number; grown: number; hold: number };

export default function CodeRain() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let cell = 18;
    let cols = 0;
    let rows = 0;
    let strength = new Float32Array(0); // per row, 1 → 0 across THIN
    let chars = new Uint8Array(0);
    let level = new Uint8Array(0);
    // lit: 0..1 brightness; fading: ms left of the fade-out (0 = held at full or not lit).
    let lit = new Float32Array(0);
    let fading = new Float32Array(0);
    let tint = new Uint8Array(0);
    const active = new Set<number>();
    let runs: Run[] = [];
    let rgb = '255,255,255';
    let teal = TEAL_DARK;
    let levels = [0.07, 0.11, 0.16, 0.22];
    let peak = 0.9;
    let fps = 16;
    let raf = 0;
    let last = 0;
    let curW = 0;
    let curH = 0;
    let dpr = 1;
    let timer = 0;

    const readColors = () => {
      const light = document.documentElement.dataset.theme === 'light';
      rgb = light ? '0,0,0' : '255,255,255';
      teal = light ? TEAL_LIGHT : TEAL_DARK;
      levels = light ? [0.1, 0.16, 0.24, 0.34] : [0.07, 0.11, 0.16, 0.22];
      peak = light ? 0.72 : 0.9;
    };
    const rndGlyph = () => (Math.random() * GLYPHS.length) | 0;
    // ~12 % of cells empty, as in the reference.
    const rndCell = () => (Math.random() < 0.12 ? EMPTY : rndGlyph());
    // Weighted towards the dimmer levels.
    const rndLevel = () => {
      const r = Math.random();
      return r < 0.4 ? 0 : r < 0.72 ? 1 : r < 0.92 ? 2 : 3;
    };

    const drawCell = (i: number) => {
      const x = (i % cols) * cell;
      const y = ((i / cols) | 0) * cell;
      ctx.clearRect(x, y, cell, cell);
      const l = lit[i];
      const g = chars[i];
      if (g === EMPTY) return;
      const b = levels[level[i]];
      const a = (l > 0 ? b + (peak - b) * l : b) * strength[(i / cols) | 0];
      ctx.fillStyle = `rgba(${l > 0 && tint[i] ? teal : rgb},${a.toFixed(3)})`;
      ctx.fillText(GLYPHS[g], x + cell / 2, y + cell / 2);
    };
    const drawAll = () => {
      ctx.clearRect(0, 0, curW, curH);
      for (let i = 0; i < chars.length; i++) drawCell(i);
    };

    const init = () => {
      dpr = Math.min(devicePixelRatio || 1, 2);
      curW = innerWidth;
      curH = innerHeight;
      const small = curW < 768;
      cell = small ? 17 : 18;
      fps = small ? 10 : 16;
      canvas.width = curW * dpr;
      canvas.height = curH * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = `${small ? 10 : 11}px "JetBrains Mono", ui-monospace, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      cols = Math.ceil(curW / cell);
      rows = Math.ceil((curH * THIN[1]) / cell);
      strength = Float32Array.from({ length: rows }, (_, r) =>
        Math.max(0, Math.min(1, (THIN[1] - ((r + 0.5) * cell) / curH) / (THIN[1] - THIN[0]))),
      );
      const n = cols * rows;
      chars = Uint8Array.from({ length: n }, rndCell);
      level = Uint8Array.from({ length: n }, rndLevel);
      lit = new Float32Array(n);
      fading = new Float32Array(n);
      tint = new Uint8Array(n);
      active.clear();
      runs = [];
      drawAll();
    };

    const spawnRun = () => {
      // Mostly 2-7 cells; a fifth are single flashes.
      const len = Math.random() < 0.2 ? 1 : 2 + ((Math.random() * 6) | 0);
      const row = (Math.random() * rows) | 0;
      const col = (Math.random() * Math.max(1, cols - len)) | 0;
      runs.push({ row, col, len, grown: 0, hold: 250 + Math.random() * 500 });
    };

    const tick = (dt: number) => {
      const n = chars.length;
      const dirty = new Set<number>();

      // A slow drift of the dim grid: ~0.25 % of cells per tick.
      const swaps = Math.max(1, (n * 0.0025) | 0);
      for (let k = 0; k < swaps; k++) {
        const i = (Math.random() * n) | 0;
        if (lit[i] > 0) continue;
        chars[i] = rndCell();
        dirty.add(i);
      }

      // About one new run per ~450 cells per second.
      const want = (n / 450) * (dt / 1000);
      let spawn = Math.floor(want) + (Math.random() < want % 1 ? 1 : 0);
      while (spawn-- > 0) spawnRun();

      // Grow runs one cell per tick, hold them lit, then hand their cells to the fade.
      runs = runs.filter((r) => {
        const base = r.row * cols + r.col;
        if (r.grown < r.len) {
          const i = base + r.grown;
          r.grown++;
          lit[i] = 1;
          fading[i] = 0;
          tint[i] = Math.random() < 0.12 ? 1 : 0;
          if (chars[i] === EMPTY) chars[i] = rndGlyph();
          active.add(i);
          return true;
        }
        r.hold -= dt;
        if (r.hold > 0) return true;
        for (let k = 0; k < r.len; k++) fading[base + k] = FADE_MS;
        return false;
      });

      for (const i of active) {
        if (fading[i] > 0) {
          fading[i] = Math.max(0, fading[i] - dt);
          lit[i] = fading[i] / FADE_MS;
          if (lit[i] === 0) {
            active.delete(i);
            tint[i] = 0;
          }
        } else if (Math.random() < 0.6) {
          // Scramble while lit.
          chars[i] = rndGlyph();
        }
        dirty.add(i);
      }
      for (const i of dirty) drawCell(i);
    };
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = now - last;
      if (dt < 1000 / fps) return;
      last = now;
      tick(Math.min(dt, 200));
    };
    const start = () => {
      if (reduced || raf || document.hidden) return;
      raf = requestAnimationFrame(loop);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };
    const resize = () => {
      if (innerWidth !== curW || innerHeight > curH) init();
    };
    const onResize = () => {
      clearTimeout(timer);
      timer = window.setTimeout(resize, 150);
    };
    const onVis = () => (document.hidden ? stop() : start());
    const onTheme = () => {
      readColors();
      drawAll();
    };

    readColors();
    init();
    start();
    // The mono web font may arrive after the first paint: redraw once it is ready.
    document.fonts?.ready.then(() => drawAll()).catch(() => {});
    window.addEventListener('resize', onResize);
    window.addEventListener('themechange', onTheme);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      stop();
      clearTimeout(timer);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('themechange', onTheme);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  return <canvas ref={ref} className="code-rain" data-code-rain aria-hidden="true" />;
}
