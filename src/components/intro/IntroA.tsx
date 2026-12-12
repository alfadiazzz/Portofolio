import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { placeAt } from './IntroScene';

export interface IntroAProps {
  /** The overlay rendered by IntroScene (already on screen, building the letter in CSS). */
  root: HTMLElement;
  /** Seconds since the head script ran when this component mounted. */
  elapsed: number;
  onDone(): void;
}

/**
 * Timeline, in seconds since the head script ran (≈ the overlay's first paint). The letter build
 * before `crouch` is CSS (intro.css), so it runs even while scripts load:
 *   0–0.65 blank white · 0.65 slab hard-cut in · 0.65–1.0 slab grows · 1.0–1.2 snaps open · hold.
 * Then, like the reference: a short crouch (the letter shrinks ~6 %), a wind-up (it grows past its
 * size and darkens), and the zoom into the crossbar, during which the legs and the crossbar turn
 * into a window onto the page under a thin dark veil. The overlay fades 2.6–2.8 s while the hero
 * photo, seen from a little lower and blurred, rises into place and sharpens by 2.85 s.
 * The whole intro is anchored to that start, so a slow load joins late instead of running long:
 * total coverage stays under 4 s.
 */
export const T = { crouch: 2.0, windup: 2.1, zoom: 2.25, fade: 2.6, faded: 2.8, end: 2.85 } as const;
/** Final zoom: the window then covers the viewport. */
const K_END = 30;
/** Opacity of the dark veil over the window when it opens (it then clears). */
const VEIL = 0.35;
/** How long the window takes to open (and the letter to turn into its veil). */
const OPEN = 0.15;
/** Where the hero photo starts when the window opens: a little lower, and blurred. */
const PHOTO_FROM = { yPercent: 8, filter: 'blur(8px)' } as const;

/**
 * Grows the intro letter with GSAP until its legs and crossbar, cut out of the white overlay,
 * uncover the live hero behind it. Loaded on demand by IntroGate (only when the head script marked
 * this visit with `intro-pending`), so GSAP is not part of the initial bundle.
 */
export default function IntroA({ root, elapsed, onDone }: IntroAProps) {
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    let alive = true;
    let tl: gsap.core.Timeline | null = null;
    // The hero photo's wrapper: seen through the window, it rises and sharpens as the overlay fades.
    const visual = document.querySelector<HTMLElement>('.hero-visual');
    const settlePhoto = () => {
      if (visual) gsap.set(visual, { clearProps: 'transform,filter' });
    };
    const finish = () => {
      if (!alive) return;
      alive = false;
      tl?.kill();
      // ended or skipped: the photo is left exactly in its own place, sharp
      settlePhoto();
      doneRef.current();
    };
    const q = <E extends Element>(sel: string) => root.querySelector<E>(sel);
    const letter = q<SVGGElement>('[data-intro-letter]');
    const hole = q<SVGGElement>('[data-intro-hole]');
    const wash = q<SVGGElement>('[data-intro-wash]');
    const shards = Array.from(root.querySelectorAll<SVGPolygonElement>('[data-shard]'));
    if (elapsed >= T.end || !letter || !hole || !wash || shards.length === 0) {
      finish();
      return () => {
        alive = false;
      };
    }

    const z = { k: 1 };
    const apply = () => {
      if (!alive || !letter.isConnected) return;
      // Scaled around the zoom origin on the crossbar, which stays put: the letter stays centred.
      const t = placeAt(z.k);
      letter.setAttribute('transform', t);
      hole.setAttribute('transform', t);
    };

    tl = gsap.timeline({ paused: true, onComplete: finish });
    tl.call(() => void (root.dataset.phase = 'crouch'), [], T.crouch)
      // crouch: a quick dip before the jump
      .to(z, { k: 0.94, duration: T.windup - T.crouch, ease: 'power2.out', onUpdate: apply }, T.crouch)
      // wind-up: past its size, darkening
      .call(() => void (root.dataset.phase = 'windup'), [], T.windup)
      .to(z, { k: 1.04, duration: T.zoom - T.windup, ease: 'power2.inOut', onUpdate: apply }, T.windup)
      .to(shards, { fill: '#151515', duration: T.zoom - T.windup, ease: 'power1.in' }, T.windup)
      // zoom: into the crossbar; the legs and the crossbar open onto the page behind
      .call(
        () => {
          root.classList.add('intro-see-through');
          root.dataset.phase = 'zoom';
          if (visual) gsap.set(visual, PHOTO_FROM);
        },
        [],
        T.zoom,
      )
      .to(z, { k: K_END, duration: T.fade - T.zoom, ease: 'power3.in', onUpdate: apply }, T.zoom)
      .to(wash, { attr: { 'fill-opacity': 1 }, duration: OPEN, ease: 'none' }, T.zoom)
      // the black letter becomes a thin dark veil over the window, which then clears
      .to(shards, { attr: { 'fill-opacity': VEIL }, duration: OPEN, ease: 'none' }, T.zoom)
      .to(shards, { attr: { 'fill-opacity': 0 }, duration: 0.3, ease: 'power1.out' }, T.zoom + OPEN)
      .call(() => void (root.dataset.phase = 'reveal'), [], T.fade)
      // hand over: the last white fades...
      .to(root, { opacity: 0, duration: T.faded - T.fade, ease: 'power1.out' }, T.fade);
    // ...while the photo rises into place and sharpens
    if (visual) {
      tl.to(visual, { yPercent: 0, filter: 'blur(0px)', duration: T.end - T.fade, ease: 'power2.out' }, T.fade);
    }

    // Join the timeline where the clock already is (the CSS build covers the start).
    tl.time(Math.max(0, elapsed), false);
    apply();
    tl.play();

    return () => {
      alive = false;
      tl?.kill();
      settlePhoto();
    };
  }, [root, elapsed]);

  return null;
}
