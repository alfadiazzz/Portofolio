import { useEffect, useRef, useState } from 'react';
import type { SectionId } from '../../lib/content';
import { t, type Locale } from '../../lib/i18n';
import { toggleTheme } from '../../lib/theme';

interface Props {
  sections: SectionId[];
  locale: Locale;
}

export default function BottomBar({ sections, locale }: Props) {
  const [on, setOn] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      const key = e.key.toLowerCase();
      if (key === 't') toggleTheme();
      else if (key === 'l')
        document.querySelector<HTMLAnchorElement>('[data-lang-toggle]:not([aria-current])')?.click();
      else if (/^[1-9]$/.test(key)) {
        const id = sections[Number(key) - 1];
        if (id) location.hash = id;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sections]);

  useEffect(() => () => audio.current?.pause(), []);

  const toggleSound = () => {
    if (!audio.current) {
      audio.current = new Audio('/audio/ambient.mp3');
      audio.current.loop = true;
      audio.current.volume = 0.25;
    }
    const next = !on;
    setOn(next);
    if (next) audio.current.play().catch(() => setOn(false));
    else audio.current.pause();
  };

  return (
    <div className="bottom-bar">
      <div className="bar-hint">
        <kbd>⌨</kbd>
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
        {t(locale, on ? 'bar.soundOn' : 'bar.sound')}
      </button>
    </div>
  );
}
