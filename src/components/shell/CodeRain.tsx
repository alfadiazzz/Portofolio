import { useEffect, useRef } from 'react';

/**
 * Background glyph grid (Jervin style): a static grid of grey mono characters over the whole
 * page. Each tick a few cells (and short runs in a row) scramble to new glyphs and a handful flash
 * brighter, then fade back. It does not fall.
 *
 * Cheap: only changed and fading cells are redrawn, ~16 fps (10 on phones, with larger cells),
 * paused while the tab is hidden, drawn once and left static under reduced motion.
 */
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789{}[]()<>=;:/\\|&*+-_#$%@!?'.split('');
const HI_MS = 400;

export default function CodeRain() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let cw = 20;
    let ch = 24;
    let cols = 0;
    let rows = 0;
    let chars = new Uint8Array(0);
    let hi = new Float32Array(0);
    const active = new Set<number>();
    let base = 'rgba(255,255,255,0.12)';
    let rgb = '255,255,255';
    let baseA = 0.12;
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
      baseA = light ? 0.09 : 0.11;
      base = `rgba(${rgb},${baseA})`;
    };
    const rnd = () => (Math.random() * GLYPHS.length) | 0;

    const drawCell = (i: number) => {
      const x = (i % cols) * cw;
      const y = ((i / cols) | 0) * ch;
      ctx.clearRect(x, y, cw, ch);
      const h = hi[i];
      ctx.fillStyle = h > 0 ? `rgba(${rgb},${baseA + (0.6 - baseA) * (h / HI_MS)})` : base;
      ctx.fillText(GLYPHS[chars[i]], x + cw / 2, y + ch / 2);
    };
    const drawAll = () => {
      ctx.clearRect(0, 0, curW, curH);
      ctx.fillStyle = base;
      for (let i = 0; i < chars.length; i++) {
        if (hi[i] > 0) drawCell(i);
        else ctx.fillText(GLYPHS[chars[i]], (i % cols) * cw + cw / 2, ((i / cols) | 0) * ch + ch / 2);
      }
    };

    const init = () => {
      dpr = Math.min(devicePixelRatio || 1, 2);
      curW = innerWidth;
      curH = innerHeight;
      const small = curW < 768;
      cw = small ? 24 : 20;
      ch = small ? 30 : 24;
      fps = small ? 10 : 16;
      canvas.width = curW * dpr;
      canvas.height = curH * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = `${small ? 12 : 13}px "JetBrains Mono", ui-monospace, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      cols = Math.ceil(curW / cw);
      rows = Math.ceil(curH / ch);
      chars = Uint8Array.from({ length: cols * rows }, rnd);
      hi = new Float32Array(cols * rows);
      active.clear();
      drawAll();
    };
    const tick = (dt: number) => {
      const n = chars.length;
      const dirty = new Set<number>(active);
      // ~1.5 % of cells per tick, a quarter of them as short runs along a row.
      const swaps = Math.max(1, (n * 0.015) | 0);
      for (let k = 0; k < swaps; k++) {
        const i = (Math.random() * n) | 0;
        const run = Math.random() < 0.25 ? 2 + ((Math.random() * 3) | 0) : 1;
        for (let r = 0; r < run && i + r < n; r++) {
          chars[i + r] = rnd();
          dirty.add(i + r);
        }
      }
      const flashes = Math.max(1, (n * 0.002) | 0);
      for (let k = 0; k < flashes; k++) {
        const i = (Math.random() * n) | 0;
        hi[i] = HI_MS;
        active.add(i);
        dirty.add(i);
      }
      for (const i of dirty) drawCell(i);
      for (const i of active) {
        hi[i] = Math.max(0, hi[i] - dt);
        if (hi[i] === 0) {
          active.delete(i);
          drawCell(i);
        }
      }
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
