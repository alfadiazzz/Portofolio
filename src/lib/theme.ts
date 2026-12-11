import { safeGet, safeSet } from './storage';

export type Theme = 'dark' | 'light';

export function currentTheme(): Theme {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
}

/** Browser UI colour per theme (matches --bg in tokens.css and the head script). */
export const THEME_COLOR: Record<Theme, string> = { dark: '#0a0a0a', light: '#f1f1ee' };

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLOR[theme]);
  safeSet('local', 'theme', theme);
  window.dispatchEvent(new CustomEvent('themechange', { detail: theme }));
}

/**
 * Switch theme. With a View Transitions API and motion allowed, the new theme is revealed by a
 * circle growing from `origin` (the toggle button, or the top-right corner), ~0.38 s. Elsewhere
 * (Safari < 18, Firefox < 144, reduced motion) the swap is instant.
 */
let running: { skipTransition(): void } | null = null;
/** Theme a running transition is switching to (its callback may not have run yet). */
let target: Theme | null = null;

export function toggleTheme(origin?: Element | null): Theme {
  const next: Theme = ((running && target) || currentTheme()) === 'dark' ? 'light' : 'dark';
  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => { ready: Promise<void>; finished: Promise<void>; skipTransition(): void };
  };
  // A second switch while the circle is still growing: finish the first one and swap instantly.
  if (running) {
    running.skipTransition();
    running = null;
    document.documentElement.classList.remove('theme-vt');
    applyTheme(next);
    return next;
  }
  let reduce = false;
  try {
    reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {}
  if (reduce || typeof doc.startViewTransition !== 'function') {
    applyTheme(next);
    return next;
  }
  const el = origin ?? document.querySelector('[data-theme-toggle]');
  const r = el?.getBoundingClientRect();
  const x = r && r.width ? r.left + r.width / 2 : innerWidth - 40;
  const y = r && r.height ? r.top + r.height / 2 : 40;
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const html = document.documentElement;
  html.classList.add('theme-vt');
  try {
    const vt = doc.startViewTransition(() => applyTheme(next));
    running = vt;
    target = next;
    vt.finished
      .catch(() => {})
      .finally(() => {
        if (running === vt) running = null;
      });
    vt.ready
      .then(() =>
        html.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
          { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)', pseudoElement: '::view-transition-new(root)' },
        ).finished,
      )
      .catch(() => {})
      .finally(() => html.classList.remove('theme-vt'));
  } catch {
    html.classList.remove('theme-vt');
    if (currentTheme() !== next) applyTheme(next);
  }
  return next;
}

export function storedTheme(): Theme | null {
  const v = safeGet('local', 'theme');
  return v === 'light' || v === 'dark' ? v : null;
}
