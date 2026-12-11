import { useEffect, useId, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { RIBBON_DESKTOP, RIBBON_MOBILE, dashFor, lerpPath, type RibbonSet } from './ribbon-paths';

export interface RibbonRevealProps {
  /** Main photo (transparent PNG). Shown on its own without JS and under reduced motion. */
  photo: string;
  /** Alternate version with the same pose, revealed where the ribbon passes. */
  alt: string;
  /** Accessible description of the photo. */
  label?: string;
}

/** Ribbon sweep length in seconds; one full cycle (sweep + rest) is ~6 s. */
const SWEEP = 3.4;
const CYCLE = 6;
/** Every Nth cycle ends with the alternate image shown full-frame for a moment. */
const FULL_EVERY = 3;
const FULL_HOLD = 0.6;
const HOVER_DEBOUNCE_MS = 400;

/** `waiting`: the intro overlay still covers the page; the loop starts once it is gone. */
type RibbonState = 'idle' | 'waiting' | 'running' | 'paused' | 'static';

export default function RibbonReveal({ photo, alt, label = '' }: RibbonRevealProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const root = useRef<HTMLDivElement>(null);
  const altFull = useRef<HTMLImageElement>(null);
  const edge = useRef<SVGPathElement>(null);
  const band = useRef<SVGPathElement>(null);
  const core = useRef<SVGPathElement>(null);
  const hoverRef = useRef<() => void>(() => {});
  const [state, setState] = useState<RibbonState>('idle');
  const [mobile, setMobile] = useState(false);
  /** Bumped when prefers-reduced-motion changes, so the loop stops or restarts. */
  const [motionKey, setMotionKey] = useState(0);

  // Track the 768 px breakpoint (the ribbon is simplified below it) and the motion preference.
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setMobile(mq.matches);
    const bump = () => setMotionKey((k) => k + 1);
    sync();
    mq.addEventListener('change', sync);
    reduce.addEventListener('change', bump);
    return () => {
      mq.removeEventListener('change', sync);
      reduce.removeEventListener('change', bump);
    };
  }, []);

  useEffect(() => {
    const el = root.current;
    const paths = [edge.current, band.current, core.current];
    if (!el || paths.some((p) => !p)) return;
    const strokes = paths as SVGPathElement[];

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setState('static');
      return;
    }

    const set: RibbonSet = mobile ? RIBBON_MOBILE : RIBBON_DESKTOP;
    const [pa, pb] = set.paths;
    // Longest of the two shapes, so the segment always fully leaves the frame.
    const total = Math.max(
      ...set.paths.map((d) => {
        strokes[0].setAttribute('d', d);
        return strokes[0].getTotalLength();
      }),
    );

    const ribbon = { progress: 0, morph: 0 };
    const render = () => {
      const d = lerpPath(pa, pb, ribbon.morph);
      const { dasharray, dashoffset } = dashFor(total, set.segment, ribbon.progress);
      // Width breathes as the ribbon travels, so it reads as a band twisting round the body.
      const w = set.width * (0.72 + 0.28 * Math.abs(Math.cos(ribbon.progress * Math.PI * 3)));
      const widths = [w + 7, w, w * 0.78];
      strokes.forEach((p, i) => {
        p.setAttribute('d', d);
        p.setAttribute('stroke-dasharray', dasharray);
        p.setAttribute('stroke-dashoffset', String(dashoffset));
        p.setAttribute('stroke-width', String(widths[i]));
      });
    };
    render();

    let cycle = 0;
    let tl: gsap.core.Timeline | null = null;
    let next: gsap.core.Tween | null = null;
    let lastHover = 0;
    let onScreen = true;
    let started = false;

    const run = () => {
      next?.kill();
      tl?.kill();
      cycle += 1;
      ribbon.progress = 0;
      ribbon.morph = 0;
      tl = gsap.timeline({
        onComplete: () => {
          tl = null;
          next = gsap.delayedCall(Math.max(0.5, CYCLE - SWEEP), run);
        },
      });
      tl.to(ribbon, { progress: 1, duration: SWEEP, ease: 'power1.inOut', onUpdate: render }, 0).to(
        ribbon,
        { morph: 1, duration: SWEEP / 2, ease: 'sine.inOut', yoyo: true, repeat: 1 },
        0,
      );
      if (cycle % FULL_EVERY === 0 && altFull.current) {
        tl.to(altFull.current, { opacity: 1, duration: 0.18, ease: 'power1.out' }, SWEEP * 0.55).to(
          altFull.current,
          { opacity: 0, duration: 0.3, ease: 'power1.in' },
          SWEEP * 0.55 + 0.18 + FULL_HOLD,
        );
      }
    };

    const pause = () => {
      if (!started) return;
      tl?.pause();
      next?.pause();
      setState('paused');
    };
    const resume = () => {
      if (!started || document.hidden || !onScreen) return;
      tl?.resume();
      next?.resume();
      setState('running');
    };

    hoverRef.current = () => {
      const now = performance.now();
      if (!started || tl || now - lastHover < HOVER_DEBOUNCE_MS || document.hidden) return; // never stack sweeps
      lastHover = now;
      run();
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        onScreen = entry.isIntersecting;
        if (onScreen) resume();
        else pause();
      },
      { threshold: 0 },
    );
    io.observe(el);
    const onVis = () => (document.hidden ? pause() : resume());
    document.addEventListener('visibilitychange', onVis);
    const start = () => {
      started = true;
      setState('running');
      next = gsap.delayedCall(0.6, run);
      if (document.hidden || !onScreen) pause();
    };
    // Never sweep underneath the intro overlay: wait until it is gone (ended, skipped or timed out).
    const html = document.documentElement;
    let introMo: MutationObserver | null = null;
    if (html.classList.contains('intro-pending')) {
      setState('waiting');
      introMo = new MutationObserver(() => {
        if (html.classList.contains('intro-pending')) return;
        introMo?.disconnect();
        introMo = null;
        start();
      });
      introMo.observe(html, { attributes: true, attributeFilter: ['class'] });
    } else {
      start();
    }

    return () => {
      introMo?.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      tl?.kill();
      next?.kill();
      strokes.forEach((p) => p.removeAttribute('d')); // no frozen half-drawn ribbon if motion gets reduced
      if (altFull.current) gsap.set(altFull.current, { clearProps: 'opacity' });
      hoverRef.current = () => {};
    };
  }, [mobile, motionKey]);

  const mask = `ribbon-mask-${uid}`;
  const pat = `ribbon-pat-${uid}`;
  return (
    <div ref={root} className="ribbon" data-ribbon={state} onPointerEnter={() => hoverRef.current()}>
      <img className="ribbon-img" data-hero-photo src={photo} alt={label} decoding="async" fetchPriority="high" />
      <img ref={altFull} className="ribbon-img ribbon-alt-full" data-hero-alt src={alt} alt="" aria-hidden="true" decoding="async" fetchPriority="low" />
      <svg className="ribbon-svg" viewBox="0 0 400 500" aria-hidden="true" focusable="false">
        <defs>
          {/* Scaled two-tone texture for the visible band. */}
          <pattern id={pat} width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(32)">
            <rect className="ribbon-pat-a" width="22" height="22" />
            <ellipse className="ribbon-pat-b" cx="5.5" cy="5.5" rx="4.6" ry="3.8" />
            <ellipse className="ribbon-pat-b" cx="16.5" cy="16.5" rx="4.6" ry="3.8" />
            <ellipse className="ribbon-pat-c" cx="16.5" cy="5.5" rx="2.2" ry="1.8" />
            <ellipse className="ribbon-pat-c" cx="5.5" cy="16.5" rx="2.2" ry="1.8" />
          </pattern>
          <mask id={mask} maskUnits="userSpaceOnUse" x="-60" y="-60" width="520" height="620">
            <path ref={core} className="ribbon-core" fill="none" stroke="#fff" strokeLinecap="round" />
          </mask>
        </defs>
        <path ref={edge} className="ribbon-edge" fill="none" strokeLinecap="round" />
        <path ref={band} className="ribbon-band" fill="none" stroke={`url(#${pat})`} strokeLinecap="round" />
        {/* The alternate image only where the ribbon's core passes; outside the figure the band shows. */}
        <image href={alt} x="0" y="0" width="400" height="500" preserveAspectRatio="xMidYMax meet" mask={`url(#${mask})`} />
      </svg>
    </div>
  );
}
