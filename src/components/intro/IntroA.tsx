import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { A_COUNTER, A_SHARDS, A_ZOOM_ORIGIN } from './a-shards';
import { HERO_PHOTO } from '../hero/assets';
import './intro.css';

export interface IntroAProps {
  onDone(): void;
  skipLabel?: string;
  label?: string;
  photoSrc?: string;
}

/* The letter (100-unit box) is drawn at 48 % of the overlay's 100-unit viewBox, centred. */
const PLACE = 'translate(26 26) scale(0.48)';
const { x: OX, y: OY } = A_ZOOM_ORIGIN;
const placeAt = (k: number) => `${PLACE} translate(${OX} ${OY}) scale(${k}) translate(${-OX} ${-OY})`;

/* Band of the letter visible when the shards first appear (crossbar height, like the reference). */
const BAND_START = { y: 45, height: 7 };
const SHARD_SHIFT = [-7, 2, 7];

export default function IntroA({ onDone, skipLabel = 'Skip', label = 'Intro', photoSrc = HERO_PHOTO }: IntroAProps) {
  const root = useRef<HTMLDivElement>(null);
  const letter = useRef<SVGGElement>(null);
  const hole = useRef<SVGGElement>(null);
  const holeFill = useRef<SVGPolygonElement>(null);
  const band = useRef<SVGRectElement>(null);
  const skipBtn = useRef<HTMLButtonElement>(null);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  const finished = useRef(false);
  /** The photo is only requested once we know the full sequence will play (not on SSR, not if seen, not reduced). */
  const [showPhoto, setShowPhoto] = useState(false);
  /** Ends the intro exactly once (timeline end, Skip button or Escape). */
  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    doneRef.current();
  };

  useEffect(() => {
    const el = root.current!;
    const shards = Array.from(el.querySelectorAll<SVGPolygonElement>('[data-shard]'));
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!reduce && document.documentElement.classList.contains('intro-pending')) setShowPhoto(true);
    skipBtn.current?.focus({ preventScroll: true });

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') finish();
    };
    window.addEventListener('keydown', onKey);

    let tl: gsap.core.Timeline;
    if (reduce) {
      tl = gsap.timeline({ onComplete: finish }).to(el, { opacity: 0, duration: 0.25, ease: 'none' });
    } else {
      const zoom = { k: 0.82 };
      const apply = () => {
        const t = placeAt(zoom.k);
        letter.current!.setAttribute('transform', t);
        hole.current!.setAttribute('transform', t);
      };
      apply();
      gsap.set(shards, { x: (i: number) => SHARD_SHIFT[i] ?? 0, opacity: 0 });

      tl = gsap.timeline({ onComplete: finish, delay: 0.2 });
      // 1. flat parallelogram shards slide in as a thin band at crossbar height
      tl.to(shards, { x: 0, opacity: 1, duration: 0.32, ease: 'power3.out', stagger: 0.04 }, 0)
        .to(band.current, { attr: { y: 43.5, height: 12 }, duration: 0.3, ease: 'power1.inOut' }, 0.3)
        .to(zoom, { k: 0.86, duration: 0.3, ease: 'power1.inOut', onUpdate: apply }, 0.3)
        // 2. the band opens up and down into the full letter (≈1.2 s after the first shard)
        .to(band.current, { attr: { y: -10, height: 120 }, duration: 0.6, ease: 'power3.inOut' }, 0.6)
        .to(zoom, { k: 1, duration: 0.6, ease: 'power3.inOut', onUpdate: apply }, 0.6)
        // 3. hold 0.4 s, then 4. grow past the viewport, turning grey, photo seen through the counter
        .to(zoom, { k: 20, duration: 1.05, ease: 'power3.in', onUpdate: apply }, 1.6)
        .to(shards, { fill: '#9a9a9a', duration: 0.5, ease: 'none' }, 1.6)
        .to(shards, { fill: '#ececec', duration: 0.45, ease: 'none' }, 2.1)
        .to(holeFill.current, { attr: { 'fill-opacity': 1 }, duration: 0.25, ease: 'none' }, 1.95)
        // 5. hand over to the page
        .to(el, { opacity: 0, duration: 0.4, ease: 'power1.out' }, 2.6);
    }

    return () => {
      window.removeEventListener('keydown', onKey);
      tl.kill();
    };
  }, []);

  return (
    <div ref={root} className="intro-overlay" data-intro role="dialog" aria-modal="true" aria-label={label}>
      {showPhoto && <img className="intro-photo" src={photoSrc} alt="" decoding="async" />}
      <svg className="intro-svg" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <defs>
          <mask id="intro-counter" maskUnits="userSpaceOnUse" x="-5000" y="-5000" width="10000" height="10000">
            <rect x="-5000" y="-5000" width="10000" height="10000" fill="#fff" />
            <g ref={hole} transform={placeAt(0.82)}>
              <polygon ref={holeFill} points={A_COUNTER} fill="#000" fillOpacity="0" />
            </g>
          </mask>
          <clipPath id="intro-band" clipPathUnits="userSpaceOnUse">
            <rect ref={band} x="-10" y={BAND_START.y} width="120" height={BAND_START.height} />
          </clipPath>
        </defs>
        <rect x="-5000" y="-5000" width="10000" height="10000" fill="#fff" mask="url(#intro-counter)" />
        <g ref={letter} transform={placeAt(0.82)}>
          <g clipPath="url(#intro-band)">
            {A_SHARDS.map((points, i) => (
              <polygon key={i} data-shard points={points} fill="#000" style={{ opacity: 0 }} />
            ))}
          </g>
        </g>
      </svg>
      <button ref={skipBtn} type="button" className="intro-skip" onClick={finish}>
        {skipLabel}
      </button>
    </div>
  );
}
