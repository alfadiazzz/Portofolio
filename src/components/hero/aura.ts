import type { AuraGL } from './aura-gl';

export interface AuraOptions {
  /** Draw one still frame instead of animating (reduced motion). */
  still?: boolean;
  maxDpr?: number;
}

export interface Aura {
  /** Switch the aura on or off; it opens and closes by itself. */
  set(on: boolean): void;
  /** Stop drawing while the hero is off-screen or the tab is hidden. */
  pause(paused: boolean): void;
  dispose(): void;
}

/**
 * Runs the aura canvas behind the alternate portrait. The renderer is loaded on the first switch-on,
 * so a visit that never uses it costs nothing. `data-aura="on"` marks the canvas while it is drawn.
 */
export function createAura(canvas: HTMLCanvasElement, img: HTMLImageElement, { still = false, maxDpr = 2 }: AuraOptions = {}): Aura {
  let renderer: AuraGL | null = null;
  let mod: typeof import('./aura-gl') | null = null;
  let loading = false;
  let failed = false;
  let on = false;
  let paused = false;
  let disposed = false;
  let power = 0;
  let time = 2;
  let last = 0;
  let raf = 0;

  const isLight = () => document.documentElement.getAttribute('data-theme') === 'light';
  const show = (visible: boolean) => {
    if (visible) canvas.setAttribute('data-aura', 'on');
    else canvas.removeAttribute('data-aura');
  };

  const load = async () => {
    if (loading || failed) return;
    loading = true;
    try {
      mod = await import('./aura-gl');
      await Promise.all([img.decode(), document.fonts.load('700 54px "JetBrains Mono"')]);
      if (disposed) return;
      renderer = mod.createAuraGL(canvas, img, maxDpr);
      failed = !renderer;
    } catch {
      // the portrait is complete without its aura
      failed = true;
    }
    loading = false;
    wake();
  };

  const draw = () => {
    renderer?.render(time, power, isLight());
    show(power > 0);
  };

  const tick = (now: number) => {
    raf = 0;
    if (disposed || paused || !renderer || !mod) return;
    const dt = last ? Math.min(0.064, (now - last) / 1000) : 1 / 60;
    last = now;
    time += dt;
    power = mod.stepPower(power, on, dt);
    draw();
    if (on || power > 0) raf = requestAnimationFrame(tick);
    else last = 0;
  };

  const wake = () => {
    if (disposed || paused || !renderer) return;
    if (still) {
      power = on ? 1 : 0;
      draw();
    } else if (!raf && (on || power > 0)) {
      last = 0;
      raf = requestAnimationFrame(tick);
    }
  };

  // a still aura has no loop to pick up a new theme or size
  const redraw = () => {
    if (still && on) wake();
  };
  const themes = still ? new MutationObserver(redraw) : null;
  themes?.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  const sizes = still ? new ResizeObserver(redraw) : null;
  sizes?.observe(canvas);

  const onLost = (e: Event) => {
    e.preventDefault();
    renderer = null;
    failed = true;
    show(false);
  };
  canvas.addEventListener('webglcontextlost', onLost);

  return {
    set(next) {
      on = next;
      if (on && !renderer) void load();
      wake();
    },
    pause(next) {
      paused = next;
      if (paused) {
        cancelAnimationFrame(raf);
        raf = 0;
      } else wake();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      themes?.disconnect();
      sizes?.disconnect();
      canvas.removeEventListener('webglcontextlost', onLost);
      renderer?.dispose();
      show(false);
    },
  };
}
