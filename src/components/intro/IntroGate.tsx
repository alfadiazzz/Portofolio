import { useCallback, useEffect, useRef, useState, type ComponentType } from 'react';
import IntroScene from './IntroScene';
import type { IntroStripProps } from './IntroStrip';
import { t, type Locale } from '../../lib/i18n';
import { introElapsed, markIntroSeen } from '../../lib/intro';

const PENDING = 'intro-pending';

/** Marks the intro as seen for this browser session and gives the page back. */
export function finishIntro(skipped = false) {
  const html = document.documentElement;
  if (skipped) html.dataset.introSkipped = '';
  html.classList.remove(PENDING, 'intro-reduced');
  markIntroSeen();
  restoreFocus();
}

/**
 * The CSS letter build starts when the overlay is first styled, which can trail the head script's
 * clock by ~0.1 s; line it up with that clock so the scripted part (timed from the same clock) follows
 * on seamlessly.
 */
function syncLetterBuild(root: HTMLElement) {
  const ms = introElapsed() * 1000;
  for (const el of root.querySelectorAll('.intro-line, .intro-open')) {
    for (const a of el.getAnimations?.() ?? []) {
      try {
        a.currentTime = ms;
      } catch {
        /* not adjustable: keep the CSS timing */
      }
    }
  }
}

/** Moves focus from the (closing) overlay to the page's main content. */
function restoreFocus() {
  const active = document.activeElement as HTMLElement | null;
  if (active && active.closest('[data-intro]')) active.blur();
  const main = document.querySelector('main');
  if (main) {
    if (!main.hasAttribute('tabindex')) main.setAttribute('tabindex', '-1');
    main.focus({ preventScroll: true });
  }
}

/**
 * Renders the intro overlay (visible only while <html> carries `intro-pending`, set by the head
 * script on the first home-page view of a session). The animation (IntroStrip) is imported
 * only when the intro actually plays; until then the overlay draws the letter in CSS.
 * The gate unmounts when the intro ends, is skipped, or the head script's safety timeout fires.
 */
export default function IntroGate({ locale }: { locale: Locale }) {
  const [show, setShow] = useState(true);
  const [Intro, setIntro] = useState<{ C: ComponentType<IntroStripProps>; root: HTMLElement; elapsed: number } | null>(
    null,
  );
  const done = useRef(false);

  const finish = useCallback((skipped = false) => {
    if (done.current) return;
    done.current = true;
    finishIntro(skipped);
    setShow(false);
  }, []);

  useEffect(() => {
    const html = document.documentElement;
    if (!html.classList.contains(PENDING)) {
      setShow(false);
      return;
    }
    const root = document.querySelector<HTMLElement>('[data-intro]');
    root?.querySelector<HTMLButtonElement>('.intro-skip')?.focus({ preventScroll: true });
    if (root) syncLetterBuild(root);
    html.dataset.introOn = ''; // the head script's early safety timeout stands down

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') finish(true);
    };
    window.addEventListener('keydown', onKey);

    const mo = new MutationObserver(() => {
      if (!html.classList.contains(PENDING)) {
        // e.g. the head script's safety timeout: still hand focus back to the page
        done.current = true;
        if ((document.activeElement as HTMLElement | null)?.closest('[data-intro]')) restoreFocus();
        setShow(false);
        mo.disconnect();
      }
    });
    mo.observe(html, { attributes: true, attributeFilter: ['class'] });

    // Reduced motion: the CSS fade and the head script's 300 ms timeout are all there is.
    let alive = true;
    if (root && !html.classList.contains('intro-reduced')) {
      import('./IntroStrip')
        .then((m) => {
          if (alive && html.classList.contains(PENDING)) setIntro({ C: m.default, root, elapsed: introElapsed() });
        })
        .catch(() => {
          /* the safety timeout uncovers the page */
        });
    }
    return () => {
      alive = false;
      window.removeEventListener('keydown', onKey);
      mo.disconnect();
    };
  }, [finish]);

  if (!show) return null;
  return (
    <>
      <IntroScene
        skipLabel={t(locale, 'intro.skip')}
        label={t(locale, 'intro.label')}
        onSkip={() => finish(true)}
      />
      {Intro && <Intro.C root={Intro.root} elapsed={Intro.elapsed} onDone={() => finish()} />}
    </>
  );
}
