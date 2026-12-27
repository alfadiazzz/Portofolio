import { useEffect, useRef } from 'react';
import { createSheets, type SheetsGL } from './sheets-gl';
import { STRIP, T, clamp01, markAt, pictureAt, portraitAt, smooth, span, type Rect, type Stage } from './timeline';

export interface IntroStripProps {
  /** The overlay rendered by IntroScene (already on screen, drawing the letter in CSS). */
  root: HTMLElement;
  /** Seconds since the head script ran when this component mounted. */
  elapsed: number;
  onDone(): void;
}

/** Set on <html> when the page behind may start its entrance (entrance.ts, hero.css). */
const REVEAL = 'intro-reveal';
const FADE_MS = 300;

const rectOf = (el: Element | null): Rect | null => {
  const r = el?.getBoundingClientRect();
  return r && r.width > 0 && r.height > 0 ? { x: r.x, y: r.y, w: r.width, h: r.height } : null;
};

/** Sheet colour behind the cut-out portrait, from --intro-card (a #rrggbb value). */
function cardColour(root: HTMLElement): [number, number, number] {
  const m = /^#([0-9a-f]{6})$/i.exec(getComputedStyle(root).getPropertyValue('--intro-card').trim());
  const n = parseInt(m?.[1] ?? 'cbcbc6', 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/**
 * Plays the intro after the letter: a strip of pictures unrolls beside the portrait, then falls
 * together and lands as the live hero photo. Loaded on demand by IntroGate, only when the head
 * script marked this visit with `intro-pending`.
 */
export default function IntroStrip({ root, elapsed, onDone }: IntroStripProps) {
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    const html = document.documentElement;
    const canvas = root.querySelector<HTMLCanvasElement>('[data-intro-canvas]');
    const mark = root.querySelector<HTMLElement>('[data-intro-mark]');
    const back = root.querySelector<HTMLElement>('[data-intro-bg]');
    const skip = root.querySelector<HTMLElement>('.intro-skip');
    const visual = document.querySelector<HTMLElement>('.hero-visual');
    const frame = visual?.querySelector('.ribbon') ?? null;
    const photo = document.querySelector<HTMLImageElement>('img[data-hero-photo]');

    let alive = true;
    let raf = 0;
    let gl: SheetsGL | null = null;
    let fading = false;

    const cleanup = () => {
      alive = false;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', measure);
      visual?.style.removeProperty('opacity');
      html.classList.remove(REVEAL);
      gl?.dispose();
      gl = null;
    };
    const finish = () => {
      if (!alive) return;
      cleanup();
      doneRef.current();
    };
    /** No strip (pictures late, no WebGL, hero off screen): the overlay just fades to the page. */
    const fade = () => {
      if (!alive || fading) return;
      fading = true;
      cancelAnimationFrame(raf);
      visual?.style.removeProperty('opacity');
      const a = root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FADE_MS, fill: 'forwards' });
      a.onfinish = finish;
    };

    let stage: Stage | null = null;
    let logo: Rect | null = null;
    function measure() {
      const box = rectOf(root);
      const target = rectOf(frame);
      if (!box || !target || !mark) {
        stage = null;
        return;
      }
      const m = mark.offsetHeight;
      stage = { width: box.w, height: box.h, mark: m, card: m / 0.6, target };
      logo = rectOf(document.querySelector('.pill-logo svg g'));
    }

    let t = Math.min(elapsed * 1000, T.hold);
    let last = 0;
    let ready = false;
    let portrait: WebGLTexture | null = null;
    let pictures: (WebGLTexture | null)[] = [];
    const colour = cardColour(root);

    const draw = () => {
      if (!stage || !gl || !mark) return;
      const s = stage;
      gl.begin(s.width, s.height, Math.min(2, window.devicePixelRatio || 1), t, s.card * 1.25);
      // outermost first, so the pictures next to the portrait lie on top
      const half = STRIP.count / 2;
      for (let o = half; o > 0; o--)
        for (const side of [-1, 1] as const) {
          const i = side < 0 ? half - o : half + o - 1;
          const p = pictureAt(i, t, s);
          if (p) gl.sheet(pictures[i], p, { side, zoom: 1 + 0.12 * (1 - p.reveal) });
        }
      const after = t - T.leave;
      const swap = span(after, T.swap.at, T.swap.dur);
      const solid = 1 - smooth(span(after, T.fall * 0.66, T.fall * 0.34 + 150));
      // the live photo comes in under the canvas one before that one goes: no dip in between
      gl.sheet(portrait, portraitAt(t, s), { opacity: 1 - clamp01(swap * 2 - 1), bg: [...colour, solid] });
      if (visual && after > 0) visual.style.opacity = String(clamp01(swap * 2));

      const m = markAt(t, s, logo);
      mark.style.transform = `translate(${m.x}px, ${m.y}px) scale(${m.h / s.mark})`;
      if (!logo) mark.style.opacity = String(1 - span(after, 0, 400));
      if (back) back.style.opacity = String(1 - smooth(span(after, T.uncover.at, T.uncover.dur)));
      if (skip) {
        skip.style.opacity = String(1 - span(after, T.uncover.at, 250));
        if (after > T.uncover.at + 250) skip.style.visibility = 'hidden';
      }
      if (after >= T.enter) html.classList.add(REVEAL);
    };

    const tick = (now: number) => {
      if (!alive || fading) return;
      const dt = last ? Math.min(50, now - last) : 0;
      last = now;
      t += dt;
      if (!ready) {
        t = Math.min(t, T.hold);
      } else {
        root.dataset.phase = t < T.leave ? 'strip' : 'leave';
        draw();
        if (t >= T.end) {
          finish();
          return;
        }
      }
      raf = requestAnimationFrame(tick);
    };

    measure();
    const onScreen = stage && (stage as Stage).target.y < window.innerHeight * 0.9 && (stage as Stage).target.y > -window.innerHeight * 0.3;
    gl = canvas && onScreen && photo ? createSheets(canvas) : null;
    if (!gl || !photo) {
      // let the letter finish, then uncover the page
      const id = window.setTimeout(fade, Math.max(0, T.hold + 250 - elapsed * 1000));
      return () => {
        window.clearTimeout(id);
        cleanup();
      };
    }

    window.addEventListener('resize', measure);
    const strip = new Image();
    strip.src = STRIP.src;
    const late = window.setTimeout(fade, Math.max(0, T.patience - elapsed * 1000));
    Promise.all([strip.decode(), photo.decode()])
      .then(() => {
        if (!alive || fading || !gl) return;
        window.clearTimeout(late);
        const w = strip.naturalWidth / STRIP.count;
        pictures = Array.from({ length: STRIP.count }, (_, i) => {
          const c = document.createElement('canvas');
          c.width = w;
          c.height = strip.naturalHeight;
          c.getContext('2d')?.drawImage(strip, -i * w, 0);
          return gl!.texture(c);
        });
        // through a canvas: a <picture> image is uploaded at the size it was picked for
        const c = document.createElement('canvas');
        c.width = 800;
        c.height = 1000;
        c.getContext('2d')?.drawImage(photo, 0, 0, c.width, c.height);
        portrait = gl.texture(c);
        ready = true;
      })
      .catch(fade);
    raf = requestAnimationFrame(tick);
    return () => {
      window.clearTimeout(late);
      cleanup();
    };
  }, [root, elapsed]);

  return null;
}
