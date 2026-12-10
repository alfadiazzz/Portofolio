import { useEffect, useState } from 'react';
import IntroA from './IntroA';
import { HERO_PHOTO } from '../hero/assets';
import { safeSet } from '../../lib/storage';
import { t, type Locale } from '../../lib/i18n';

const PENDING = 'intro-pending';

/** Marks the intro as seen for this browser session and gives the page back. */
export function finishIntro() {
  const html = document.documentElement;
  html.classList.remove(PENDING, 'intro-reduced');
  safeSet('session', 'intro-seen', '1');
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
 * Mounts the intro only while <html> carries `intro-pending` (set by the head script on the
 * first page of a session) and unmounts it when the intro ends, is skipped, or the head
 * script's safety timeout clears the class.
 */
export default function IntroGate({ locale, photoSrc = HERO_PHOTO }: { locale: Locale; photoSrc?: string }) {
  const [show, setShow] = useState(true);

  useEffect(() => {
    const html = document.documentElement;
    if (!html.classList.contains(PENDING)) {
      setShow(false);
      return;
    }
    const mo = new MutationObserver(() => {
      if (!html.classList.contains(PENDING)) {
        // e.g. the head script's safety timeout: still hand focus back to the page
        if ((document.activeElement as HTMLElement | null)?.closest('[data-intro]')) restoreFocus();
        setShow(false);
        mo.disconnect();
      }
    });
    mo.observe(html, { attributes: true, attributeFilter: ['class'] });
    return () => mo.disconnect();
  }, []);

  if (!show) return null;
  return (
    <IntroA
      skipLabel={t(locale, 'intro.skip')}
      label={t(locale, 'intro.label')}
      photoSrc={photoSrc}
      onDone={() => {
        finishIntro();
        setShow(false);
      }}
    />
  );
}
