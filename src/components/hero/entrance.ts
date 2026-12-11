/**
 * Hero entrance: the nav pill drops in, the name lines rise and the bullets/CTA follow.
 *
 * The head script adds `hero-enter` (home pages, motion allowed), which hides those elements
 * (hero.css), and removes it again after a timeout in case this script never runs. Here the class
 * is swapped for `hero-entering`, which plays the CSS animations, once the intro overlay is gone:
 * 0.5 s after it ends (like the reference), or almost at once when there is no intro.
 */
const ENTER = 'hero-enter';
const ENTERING = 'hero-entering';
const PENDING = 'intro-pending';
/** Delay of the first element after the intro ends, and on a load without the intro. */
const AFTER_INTRO = 0.5;
const NO_INTRO = 0.1;
/** After Skip/Escape the page is already waiting: only a short beat. */
const AFTER_SKIP = 0.1;
/** Long enough for the last element to finish (see hero.css). */
const CLEANUP_MS = 2000;

export function initHeroEntrance(): void {
  const html = document.documentElement;
  if (!html.classList.contains(ENTER)) return;

  const go = (base: number) => {
    if (!html.classList.contains(ENTER)) return; // the fallback already showed everything
    html.style.setProperty('--enter-base', `${base}s`);
    html.classList.add(ENTERING);
    html.classList.remove(ENTER);
    window.setTimeout(() => {
      html.classList.remove(ENTERING);
      html.style.removeProperty('--enter-base');
    }, CLEANUP_MS + base * 1000);
  };

  if (!html.classList.contains(PENDING)) {
    go(NO_INTRO);
    return;
  }
  // Ended, skipped or uncovered by the safety timeout: all of them remove `intro-pending`.
  const mo = new MutationObserver(() => {
    if (html.classList.contains(PENDING)) return;
    mo.disconnect();
    go('introSkipped' in html.dataset ? AFTER_SKIP : AFTER_INTRO);
  });
  mo.observe(html, { attributes: true, attributeFilter: ['class'] });
}
