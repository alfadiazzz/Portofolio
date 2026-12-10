import { useEffect, useRef, useState } from 'react';
import type { SectionId } from '../../lib/content';
import { t, type Locale } from '../../lib/i18n';
import { toggleTheme } from '../../lib/theme';

interface Props {
  sections: SectionId[];
  locale: Locale;
  /** Home path prefix for pages without section elements (e.g. project pages). */
  base?: string;
}

export default function BottomBar({ sections, locale, base = '' }: Props) {
  const [on, setOn] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  const wantOn = useRef(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      const key = e.key?.toLowerCase() ?? '';
      if (key === 't') toggleTheme();
      else if (key === 'l')
        document.querySelector<HTMLAnchorElement>('[data-lang-toggle]:not([aria-current])')?.click();
      else if (/^[1-9]$/.test(key)) {
        const id = sections[Number(key) - 1];
        const target = id && document.getElementById(id);
        if (target) {
          history.replaceState(null, '', `#${id}`);
          target.scrollIntoView({
            behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
          });
        } else if (id && base) {
          location.href = `${base}#${id}`;
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sections, base]);

  useEffect(() => () => audio.current?.pause(), []);

  const toggleSound = () => {
    if (!audio.current) {
      audio.current = new Audio('/audio/ambient.mp3');
      audio.current.loop = true;
      audio.current.volume = 0.25;
    }
    const next = !on;
    setOn(next);
    const a = audio.current;
    if (next) {
      wantOn.current = true;
      a.play().catch(() => {
        // ignore if the user has toggled since this attempt
        if (wantOn.current) {
          wantOn.current = false;
          setOn(false);
        }
      });
    }
    else {
      wantOn.current = false;
      a.pause();
    }
  };

  return (
    <div className="bottom-bar">
      <div className="bar-hint">
        <kbd aria-hidden="true">⌨</kbd>
        <span className="bar-label">{t(locale, 'bar.keyboard')}</span>
        <span className="bar-keys">{t(locale, 'bar.keys')}</span>
      </div>
      <button
        type="button"
        className="bar-sound"
        data-sound-toggle
        aria-pressed={on}
        onClick={toggleSound}
      >
        <span className={`dot${on ? ' on' : ''}`} aria-hidden="true" />
        {t(locale, 'bar.sound')}
      </button>
    </div>
  );
}
