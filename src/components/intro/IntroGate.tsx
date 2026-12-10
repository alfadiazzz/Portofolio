import { useCallback, useEffect, useRef, useState, type ComponentType } from 'react';
import IntroScene from './IntroScene';
import type { IntroAProps } from './IntroA';
import { HERO_PHOTO } from '../hero/assets';
import { t, type Locale } from '../../lib/i18n';
import { introElapsed, markIntroSeen } from '../../lib/intro';

const PENDING = 'intro-pending';

/** Marks the intro as seen for this browser session and gives the page back. */
export function finishIntro() {
  const html = document.documentElement;
  html.classList.remove(PENDING, 'intro-reduced');
  markIntroSeen();
  restoreFocus();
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
 * script on the first home-page view of a session). The GSAP animation (IntroA) is imported
 * only when the intro actually plays; until then the overlay shows its CSS first frame.
 * The gate unmounts when the intro ends, is skipped, or the head script's safety timeout fires.
 */
export default function IntroGate({ locale, photoSrc = HERO_PHOTO }: { locale: Locale; photoSrc?: string }) {
  const [show, setShow] = useState(true);
  const [showPhoto, setShowPhoto] = useState(false);
  const [Intro, setIntro] = useState<{ C: ComponentType<IntroAProps>; root: HTMLElement; elapsed: number } | null>(
    null,
  );
  const done = useRef(false);

  const finish = useCallback(() => {
    if (done.current) return;
    done.current = true;
    finishIntro();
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

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') finish();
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
      import('./IntroA')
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
        photoSrc={photoSrc}
        showPhoto={showPhoto}
        onSkip={finish}
      />
      {Intro && <Intro.C root={Intro.root} elapsed={Intro.elapsed} onPhoto={() => setShowPhoto(true)} onDone={finish} />}
    </>
  );
}
