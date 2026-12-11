/**
 * Scroll parallax on the hero (Rin reference): as the hero scrolls away, its content drifts up
 * slower than the page (up to -15 % of its height) and dims to 0.3. Desktop only, never under
 * reduced motion. A passive scroll listener writes at most once per frame, and only while the
 * hero is (partly) in view.
 */
const MAX_SHIFT = 0.15;
const MIN_OPACITY = 0.3;

export function parallaxAt(scrollY: number, heroHeight: number) {
  const p = heroHeight > 0 ? Math.min(1, Math.max(0, scrollY / heroHeight)) : 0;
  return { y: -MAX_SHIFT * p, opacity: 1 - (1 - MIN_OPACITY) * p };
}

export function initHeroParallax(): () => void {
  const hero = document.getElementById('home');
  if (!hero) return () => {};
  const targets = Array.from(hero.querySelectorAll<HTMLElement>('.hero-copy, .hero-visual'));
  const desktop = window.matchMedia('(min-width: 768px)');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  let raf = 0;
  let height = hero.offsetHeight;
  let applied = false;

  const reset = () => {
    if (!applied) return;
    for (const t of targets) {
      t.style.transform = '';
      t.style.opacity = '';
    }
    applied = false;
  };
  const update = () => {
    raf = 0;
    if (!desktop.matches || reduce.matches) return reset();
    const y = window.scrollY;
    if (y > height * 1.2 && !applied) return; // far below: nothing to do
    const { y: shift, opacity } = parallaxAt(y, height);
    if (shift === 0) return reset();
    const px = (shift * height).toFixed(1);
    for (const t of targets) {
      t.style.transform = `translate3d(0, ${px}px, 0)`;
      t.style.opacity = opacity.toFixed(3);
    }
    applied = true;
  };
  const onScroll = () => {
    if (!raf) raf = requestAnimationFrame(update);
  };
  const onResize = () => {
    height = hero.offsetHeight;
    onScroll();
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onResize, { passive: true });
  desktop.addEventListener('change', onResize);
  reduce.addEventListener('change', onResize);
  update();
  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onResize);
    desktop.removeEventListener('change', onResize);
    reduce.removeEventListener('change', onResize);
    reset();
  };
}
