/** sessionStorage key of the "intro already played" flag. */
export const INTRO_KEY = 'intro-seen';
/** Marker kept in `window.name` when sessionStorage is blocked (it survives same-tab navigation). */
export const INTRO_NAME_MARK = '__intro-seen__';

/** Remembers that the intro played, in sessionStorage or, if that is blocked, in `window.name`. */
export function markIntroSeen(): void {
  try {
    sessionStorage.setItem(INTRO_KEY, '1');
    return;
  } catch {
    /* storage blocked: fall back to window.name */
  }
  try {
    if (!window.name.includes(INTRO_NAME_MARK)) window.name = `${window.name}${INTRO_NAME_MARK}`;
  } catch {
    /* nothing else to try */
  }
}

/** Seconds since the head script started the intro clock (`window.__introT0`). */
export function introElapsed(): number {
  const t0 = (window as Window & { __introT0?: number }).__introT0 ?? 0;
  return Math.max(0, (performance.now() - t0) / 1000);
}
