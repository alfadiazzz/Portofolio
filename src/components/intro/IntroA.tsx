import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { ORIGIN_AT_REST, placeAt } from './IntroScene';

export interface IntroAProps {
  /** The overlay rendered by IntroScene (already on screen, building the letter in CSS). */
  root: HTMLElement;
  /** Seconds since the head script ran when this component mounted. */
  elapsed: number;
  onDone(): void;
}

/**
 * Timeline, in seconds since the head script ran (≈ the overlay's first paint). The letter build
 * before `grey` is CSS (intro.css), so it runs even while scripts load:
 *   0–0.65 blank white · 0.65 slab hard-cut in · 0.65–1.25 slab grows · 1.25–1.65 opens · hold.
 * The hold is 0.95 s (the reference holds ~1.05 s) so the overlay is gone by 3.6 s.
 * The whole intro is anchored to that start, so a slow load joins late instead of running long:
 * total coverage stays under 4 s.
 */
export const T = { grey: 2.6, zoom: 2.9, fade: 3.35, end: 3.6 } as const;
/** Final zoom: the counter then covers the viewport around the hero. */
const K_END = 30;
/** Point of the hero photo the counter zooms onto (fractions of the photo box): the chest. */
const HERO_POINT = { x: 0.5, y: 0.42 } as const;

/** The hero photo's chest point in the overlay's SVG units, or the resting origin. */
function heroTarget(svg: SVGSVGElement): { x: number; y: number } {
  const img = document.querySelector<HTMLElement>('[data-hero-photo]');
  const ctm = svg.getScreenCTM();
  if (!img || !ctm) return { ...ORIGIN_AT_REST };
  const r = img.getBoundingClientRect();
  if (r.width === 0 || r.height === 0) return { ...ORIGIN_AT_REST };
  const p = new DOMPoint(r.left + r.width * HERO_POINT.x, r.top + r.height * HERO_POINT.y).matrixTransform(
    ctm.inverse(),
  );
  const px = r.left + r.width * HERO_POINT.x;
  const py = r.top + r.height * HERO_POINT.y;
  // Off-screen photo point (tiny or scrolled viewport): zoom on the letter itself instead.
  if (px < 0 || py < 0 || px > window.innerWidth || py > window.innerHeight) return { ...ORIGIN_AT_REST };
  return { x: p.x, y: p.y };
}

/**
 * Grows the intro letter with GSAP until its counter, a hole in the white overlay, uncovers the
 * live hero behind it. Loaded on demand by IntroGate (only when the head script marked this visit
 * with `intro-pending`), so GSAP is not part of the initial bundle.
 */
export default function IntroA({ root, elapsed, onDone }: IntroAProps) {
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    let alive = true;
    let tl: gsap.core.Timeline | null = null;
    const finish = () => {
      if (!alive) return;
      alive = false;
      tl?.kill();
      doneRef.current();
    };
    const q = <E extends Element>(sel: string) => root.querySelector<E>(sel);
    const svg = q<SVGSVGElement>('.intro-svg');
    const letter = q<SVGGElement>('[data-intro-letter]');
    const hole = q<SVGGElement>('[data-intro-hole]');
    const counter = q<SVGPolygonElement>('[data-intro-counter]');
    const wash = q<SVGGElement>('[data-intro-wash]');
    const shards = Array.from(root.querySelectorAll<SVGPolygonElement>('[data-shard]'));
    if (elapsed >= T.end || !svg || !letter || !hole || !counter || !wash || shards.length === 0) {
      finish();
      return () => {
        alive = false;
      };
    }

    const z = { k: 1, move: 0 };
    let target = { ...ORIGIN_AT_REST };
    const apply = () => {
      if (!alive || !letter.isConnected) return;
      const cx = ORIGIN_AT_REST.x + (target.x - ORIGIN_AT_REST.x) * z.move;
      const cy = ORIGIN_AT_REST.y + (target.y - ORIGIN_AT_REST.y) * z.move;
      const t = placeAt(z.k, cx, cy);
      letter.setAttribute('transform', t);
      hole.setAttribute('transform', t);
    };

    tl = gsap.timeline({ paused: true, onComplete: finish });
    tl.call(
      () => {
        // The hero is laid out by now: aim the counter at it, and let the page show through.
        target = heroTarget(svg);
        root.classList.add('intro-see-through');
        root.dataset.phase = 'grey';
      },
      [],
      T.grey,
    )
      // grey: the letter fades to mid grey and swells a little
      .to(shards, { fill: '#666', duration: T.zoom - T.grey, ease: 'power1.in' }, T.grey)
      .to(z, { k: 1.15, duration: T.zoom - T.grey, ease: 'power1.in', onUpdate: apply }, T.grey)
      // zoom: explosive growth around the hero; the counter opens onto the page behind
      .call(() => void (root.dataset.phase = 'zoom'), [], T.zoom)
      .to(counter, { attr: { 'fill-opacity': 1 }, duration: 0.15, ease: 'none' }, T.zoom)
      .to(z, { k: K_END, duration: T.fade - T.zoom, ease: 'power4.in', onUpdate: apply }, T.zoom)
      .to(z, { move: 1, duration: 0.4, ease: 'power2.inOut', onUpdate: apply }, T.zoom)
      .to(shards, { fill: '#e8e8e8', duration: 0.4, ease: 'none' }, T.zoom)
      // the legs turn into a pale wash that lets the photo show faintly
      .to(wash, { attr: { 'fill-opacity': 0.85 }, duration: 0.25, ease: 'power1.in' }, T.zoom + 0.2)
      .to(shards, { attr: { 'fill-opacity': 0.15 }, duration: 0.25, ease: 'power1.in' }, T.zoom + 0.2)
      .call(() => void (root.dataset.phase = 'reveal'), [], T.fade)
      // hand over: the faint edges fade, the hero is left exactly where it is
      .to(root, { opacity: 0, duration: T.end - T.fade, ease: 'power1.out' }, T.fade);

    // Join the timeline where the clock already is (the CSS build covers the start).
    tl.time(Math.max(0, elapsed), false);
    if (elapsed >= T.grey) target = heroTarget(svg);
    apply();
    tl.play();

    return () => {
      alive = false;
      tl?.kill();
    };
  }, [root, elapsed]);

  return null;
}
