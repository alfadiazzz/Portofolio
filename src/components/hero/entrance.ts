/**
 * Hero entrance: the nav pill drops in, the name lines rise and the bullets/CTA follow.
 *
 * The head script adds `hero-enter` (home pages, motion allowed), which hides those elements
 * (hero.css), and removes it again after a timeout in case this script never runs. Here the class
 * is swapped for `hero-entering`, which plays the CSS animations: while the intro lands the photo
 * (it adds `intro-reveal`; the name then rises letter by letter), once the intro is gone if it was
 * cut short, or almost at once when there is no intro.
 */
const ENTER = 'hero-enter';
const ENTERING = 'hero-entering';
const PENDING = 'intro-pending';
const REVEAL = 'intro-reveal';
/** Name letters rise one by one (only behind the intro). */
const LETTERS = 'hero-letters';
/** Delay of the first element on a load without the intro, or after it was skipped. */
const BASE = 0.1;
/** Long enough for the last element to finish (see hero.css). */
const CLEANUP_MS = 2600;

export function initHeroEntrance(): void {
  const html = document.documentElement;
  if (!html.classList.contains(ENTER)) return;

  const go = (letters: boolean) => {
    if (!html.classList.contains(ENTER)) return; // the fallback already showed everything
    html.style.setProperty('--enter-base', `${letters ? 0 : BASE}s`);
    html.classList.toggle(LETTERS, letters);
    html.classList.add(ENTERING);
    html.classList.remove(ENTER);
    window.setTimeout(() => {
      html.classList.remove(ENTERING, LETTERS);
      html.style.removeProperty('--enter-base');
    }, CLEANUP_MS);
  };

  if (!html.classList.contains(PENDING)) {
    go(false);
    return;
  }
  const mo = new MutationObserver(() => {
    const revealed = html.classList.contains(REVEAL);
    // skipped, faded or uncovered by the safety timeout: all of them remove `intro-pending`
    if (!revealed && html.classList.contains(PENDING)) return;
    mo.disconnect();
    go(revealed);
  });
  mo.observe(html, { attributes: true, attributeFilter: ['class'] });
}
