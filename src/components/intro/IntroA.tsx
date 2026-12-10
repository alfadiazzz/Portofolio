import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { placeAt, SHARD_SHIFT, ZOOM_START } from './IntroScene';

export interface IntroAProps {
  /** The overlay rendered by IntroScene (already on screen, showing the CSS first frame). */
  root: HTMLElement;
  /** Seconds since the head script ran when this component mounted. */
  elapsed: number;
  /** Asks the gate to load the photo seen through the counter. */
  onPhoto(): void;
  onDone(): void;
}

/**
 * Timeline, in seconds since the head script ran (the CSS first frame covers 0.2–0.68 s).
 * The whole intro is anchored to that start, so a slow load shortens it instead of
 * extending it: total coverage stays under 4 s.
 */
const T = { open: 0.8, zoom: 1.8, fade: 2.8, end: 3.2 } as const;
/** Mounting later than this skips the opening and goes straight to the zoom. */
const LATE = 0.8;
/** Mounting later than this only fades out. */
const VERY_LATE = T.fade - 0.4;
/** Mounting later than this ends the intro at once. */
const TOO_LATE = 3.4;

/**
 * Animates the intro overlay with GSAP. Loaded on demand by IntroGate (only when the head
 * script marked this visit with `intro-pending`), so GSAP is not part of the initial bundle.
 */
export default function IntroA({ root, elapsed, onPhoto, onDone }: IntroAProps) {
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const photoRef = useRef(onPhoto);
  photoRef.current = onPhoto;

  useEffect(() => {
    let alive = true;
    let tl: gsap.core.Timeline | null = null;
    const finish = () => {
      if (!alive) return;
      alive = false;
      tl?.kill();
      doneRef.current();
    };
    if (elapsed >= TOO_LATE) {
      finish();
      return () => {
        alive = false;
      };
    }

    const q = <T extends Element>(sel: string) => root.querySelector<T>(sel);
    const letter = q<SVGGElement>('[data-intro-letter]');
    const hole = q<SVGGElement>('[data-intro-hole]');
    const holeFill = q<SVGPolygonElement>('[data-intro-hole-fill]');
    const band = q<SVGRectElement>('[data-intro-band]');
    const shards = Array.from(root.querySelectorAll<SVGPolygonElement>('[data-shard]'));
    if (!letter || !hole || !holeFill || !band) {
      finish();
      return () => {
        alive = false;
      };
    }

    // GSAP takes over from the CSS first frame.
    root.classList.add('intro-live');
    if (elapsed < VERY_LATE) photoRef.current();

    const zoom = { k: ZOOM_START };
    const apply = () => {
      if (!alive || !letter.isConnected) return;
      const t = placeAt(zoom.k);
      letter.setAttribute('transform', t);
      hole.setAttribute('transform', t);
    };
    gsap.set(shards, { x: (i: number) => SHARD_SHIFT[i] ?? 0, opacity: 0 });

    tl = gsap.timeline({ paused: true, onComplete: finish });
    // 1. flat parallelogram shards slide in as a thin band at crossbar height
    tl.to(shards, { x: 0, opacity: 1, duration: 0.32, ease: 'power3.out', stagger: 0.04 }, 0.2)
      .to(band, { attr: { y: 43.5, height: 12 }, duration: 0.3, ease: 'power1.inOut' }, 0.5)
      .to(zoom, { k: 0.86, duration: 0.3, ease: 'power1.inOut', onUpdate: apply }, 0.5)
      // 2. the band opens up and down into the full letter
      .to(band, { attr: { y: -10, height: 120 }, duration: 0.6, ease: 'power3.inOut' }, T.open)
      .to(zoom, { k: 1, duration: 0.6, ease: 'power3.inOut', onUpdate: apply }, T.open)
      // 3. hold 0.4 s, then 4. grow past the viewport, turning grey, photo seen through the counter
      .to(zoom, { k: 20, duration: 1.05, ease: 'power3.in', onUpdate: apply }, T.zoom)
      .to(shards, { fill: '#9a9a9a', duration: 0.5, ease: 'none' }, T.zoom)
      .to(shards, { fill: '#ececec', duration: 0.45, ease: 'none' }, T.zoom + 0.5)
      .to(holeFill, { attr: { 'fill-opacity': 1 }, duration: 0.25, ease: 'none' }, T.zoom + 0.35)
      // 5. hand over to the page
      .to(root, { opacity: 0, duration: 0.4, ease: 'power1.out' }, T.fade);

    // Join the timeline where the clock already is; a late start skips ahead.
    const from = elapsed < LATE ? Math.max(0, elapsed) : elapsed < VERY_LATE ? T.zoom : T.fade;
    tl.time(from, false);
    apply();
    tl.play();

    return () => {
      alive = false;
      tl?.kill();
    };
  }, [root, elapsed]);

  return null;
}
