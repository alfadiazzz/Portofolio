import { useEffect, useRef } from 'react';

const GLYPHS = '{}[]()<>=;:/\\|&*+-_#$%01abcdefxyz'.split('');
const FPS = 20;

export default function CodeRain() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const cell = 18;
    let cols = 0;
    let drops: number[] = [];
    let color = '#d6ff3f';
    let raf = 0;
    let last = 0;

    const readColors = () => {
      const cs = getComputedStyle(document.documentElement);
      color = cs.getPropertyValue('--accent').trim() || color;
    };
    let step = cell * 1.4;
    let curW = 0;
    let curH = 0;
    let dpr = 1;
    let timer = 0;
    const init = () => {
      dpr = Math.min(devicePixelRatio || 1, 2);
      curW = innerWidth;
      curH = innerHeight;
      canvas.width = curW * dpr;
      canvas.height = curH * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      step = curW < 768 ? cell * 2.2 : cell * 1.4; // fewer columns on small screens
      cols = Math.ceil(curW / step);
      drops = Array.from({ length: cols }, () => Math.random() * (curH / cell));
      draw(true);
    };
    const resize = () => {
      if (innerWidth !== curW) {
        init();
      } else if (innerHeight !== curH) {
        // height-only change (e.g. mobile URL bar): keep drops, just resize the bitmap
        curH = innerHeight;
        canvas.height = curH * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (reduced) draw(true);
      }
    };
    const onResize = () => {
      clearTimeout(timer);
      timer = window.setTimeout(resize, 150);
    };
    const draw = (full = false) => {
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      ctx.fillStyle = color;
      ctx.font = `${cell - 4}px "JetBrains Mono", monospace`;
      for (let i = 0; i < cols; i++) {
        const trail = full ? 8 : 6;
        for (let j = 0; j < trail; j++) {
          const y = (drops[i] - j) * cell;
          if (y < 0) continue;
          ctx.globalAlpha = 1 - j / trail;
          ctx.fillText(GLYPHS[(i * 7 + Math.floor(y / cell) * 13) % GLYPHS.length], i * step, y);
        }
        if (!full && drops[i] * cell > innerHeight && Math.random() > 0.96) drops[i] = 0;
        if (!full) drops[i] += 1;
      }
      ctx.globalAlpha = 1;
    };
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - last < 1000 / FPS) return;
      last = now;
      draw();
    };
    const start = () => {
      if (reduced || raf || document.hidden) return;
      raf = requestAnimationFrame(loop);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };
    const onVis = () => (document.hidden ? stop() : start());
    const onTheme = () => {
      readColors();
      if (reduced) draw(true);
    };

    readColors();
    init();
    start();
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
