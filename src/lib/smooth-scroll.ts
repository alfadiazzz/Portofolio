import Lenis from 'lenis';

/** Nav offset (px) when gliding to an in-page section anchor so the floating PillNav never covers the heading. */
export const NAV_SCROLL_OFFSET = -76;

/** Exponential ease-out curve matching the reference sites (fast launch, feather-light landing). */
export function scrollEaseOutExpo(t: number): number {
  return t >= 1 ? 1 : 1 - Math.pow(2, -10 * Math.max(0, t));
}

/** Maps Lenis scroll velocity (px/frame) to marquee/strip playback multipliers and subtle italic lean. */
export function velocityDynamics(velocity: number): {
  marqueeRate: number;
  stripRate: number;
  skewDeg: number;
} {
  const v = Number.isFinite(velocity) ? velocity : 0;
  const speed = Math.abs(v);
  return {
    marqueeRate: 1 + Math.min(3.2, speed * 0.08),
    stripRate: 1 + Math.min(2.2, speed * 0.05),
    skewDeg: Math.max(-3.5, Math.min(3.5, -v * 0.07)),
  };
}

let activeLenis: Lenis | null = null;

/** Smoothly glides to `target` via Lenis when active, falling back to native `scrollIntoView`. */
export function scrollToSection(target: HTMLElement): void {
  const reduce = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (activeLenis && !reduce) {
    activeLenis.scrollTo(target, {
      offset: NAV_SCROLL_OFFSET,
      duration: 1.05,
      easing: scrollEaseOutExpo,
    });
    return;
  }
  target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
}

function setTrackRate(track: Element | null, rate: number): void {
  if (!track || typeof track.getAnimations !== 'function') return;
  for (const anim of track.getAnimations()) {
    try {
      anim.playbackRate = rate;
    } catch {}
  }
}

/**
 * Mounts Lenis inertial smooth scroll (after any intro overlay clears) plus scroll-velocity
 * acceleration on the marquee and tools strip. Disabled under `prefers-reduced-motion: reduce`.
 */
export function initSmoothScroll(): () => void {
  if (typeof window === 'undefined') return () => {};
  const reduceMq = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (reduceMq.matches) return () => {};

  const html = document.documentElement;
  let lenis: Lenis | null = null;
  let introMo: MutationObserver | null = null;
  let idleTimer = 0;
  let disposed = false;

  const marquee = document.querySelector<HTMLElement>('.marquee');
  const marqueeTrack = document.querySelector<HTMLElement>('.marquee-track');
  const stripTrack = document.querySelector<HTMLElement>('.tools-strip-track');

  const resetDynamics = () => {
    window.clearTimeout(idleTimer);
    idleTimer = 0;
    setTrackRate(marqueeTrack, 1);
    setTrackRate(stripTrack, 1);
    marquee?.style.removeProperty('--marquee-skew');
  };

  const onDocClick = (e: MouseEvent) => {
    if (!lenis || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const anchor = (e.target as Element | null)?.closest<HTMLAnchorElement>('a[href]');
    if (!anchor || anchor.classList.contains('skip-link') || anchor.hasAttribute('data-lang-toggle')) return;
    if (anchor.target && anchor.target !== '_self') return;

    let url: URL;
    try {
      url = new URL(anchor.href, window.location.href);
    } catch {
      return;
    }
    if (url.origin !== window.location.origin || url.pathname !== window.location.pathname || url.hash.length <= 1) {
      return;
    }

    const id = decodeURIComponent(url.hash.slice(1));
    const isTop = id === 'top' || id === 'home';
    const target = isTop ? 0 : document.getElementById(id);
    if (target === null) return;

    e.preventDefault();
    history.pushState(null, '', url.hash);
    lenis.scrollTo(target, {
      offset: isTop ? 0 : NAV_SCROLL_OFFSET,
      duration: 1.05,
      easing: scrollEaseOutExpo,
    });
  };

  // The theme switch freezes the old page as a picture: stop any inertial glide so the live page
  // underneath does not slide out of line with it.
  const onThemeTransition = (e: Event) => {
    if (lenis && (e as CustomEvent<string>).detail === 'start') lenis.scrollTo(lenis.scroll, { immediate: true, force: true });
  };

  const mount = () => {
    if (disposed || lenis || reduceMq.matches) return;
    lenis = new Lenis({
      autoRaf: true,
      lerp: 0.095,
      smoothWheel: true,
      syncTouch: false,
      allowNestedScroll: true,
      stopInertiaOnNavigate: true,
      respectReducedMotion: true,
    });
    activeLenis = lenis;

    lenis.on('scroll', (l) => {
      const { marqueeRate, stripRate, skewDeg } = velocityDynamics(l.velocity);
      if (Math.abs(l.velocity) < 0.04) {
        resetDynamics();
        return;
      }
      setTrackRate(marqueeTrack, marqueeRate);
      setTrackRate(stripTrack, stripRate);
      if (marquee) marquee.style.setProperty('--marquee-skew', `${skewDeg.toFixed(2)}deg`);
      window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(resetDynamics, 140);
    });

    document.addEventListener('click', onDocClick);
    window.addEventListener('theme-transition', onThemeTransition);
  };

  const teardown = () => {
    introMo?.disconnect();
    introMo = null;
    resetDynamics();
    document.removeEventListener('click', onDocClick);
    window.removeEventListener('theme-transition', onThemeTransition);
    if (lenis) {
      lenis.destroy();
      if (activeLenis === lenis) activeLenis = null;
      lenis = null;
    }
  };

  const onReduceChange = () => {
    if (reduceMq.matches) teardown();
    else if (!html.classList.contains('intro-pending')) mount();
  };
  reduceMq.addEventListener('change', onReduceChange);

  if (html.classList.contains('intro-pending')) {
    introMo = new MutationObserver(() => {
      if (html.classList.contains('intro-pending')) return;
      introMo?.disconnect();
      introMo = null;
      mount();
    });
    introMo.observe(html, { attributes: true, attributeFilter: ['class'] });
  } else {
    mount();
  }

  return () => {
    disposed = true;
    reduceMq.removeEventListener('change', onReduceChange);
    teardown();
  };
}
