import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { SectionId } from '../../lib/content';
import { t, type Locale } from '../../lib/i18n';
import LogoA from './LogoA';
import ThemeToggle from './ThemeToggle';

interface Props {
  sections: SectionId[];
  locale: Locale;
  /** Prefix for in-page links when rendered outside the home page, e.g. "/" or "/en/". */
  base?: string;
  children?: ReactNode; // language toggle (rendered by Astro)
}

export default function PillNav({ sections, locale, base = '', children }: Props) {
  const [active, setActive] = useState<SectionId | null>(null);
  const [open, setOpen] = useState(false);
  const btn = useRef<HTMLElement | null>(null);
  const details = useRef<HTMLDetailsElement>(null);

  // The <details> may have been opened natively before hydration; adopt its real state.
  useEffect(() => {
    if (details.current?.open) setOpen(true);
  }, []);

  // The menu only exists below 768 px; close it when the viewport grows past that.
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const close = () => {
      if (mq.matches) setOpen(false);
    };
    mq.addEventListener('change', close);
    return () => mq.removeEventListener('change', close);
  }, []);

  useEffect(() => {
    const els = sections.map((s) => document.getElementById(s)).filter(Boolean) as HTMLElement[];
    if (!els.length || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(
      (entries) => {
        const hit = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (hit) setActive(hit.target.id as SectionId);
        // back above the first section (hero): nothing is active
        else if (els[0].getBoundingClientRect().top > window.innerHeight * 0.5) setActive(null);
      },
      { rootMargin: '-40% 0px -50% 0px' },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [sections]);

  // Escape closes the menu; reads the DOM state so it also works right after a native toggle.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !details.current?.open) return;
      details.current.open = false;
      setOpen(false);
      btn.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <header className="pill-wrap">
      <nav className="pill" aria-label={t(locale, 'nav.primary')}>
        <a className="pill-logo" href={`${base}#top`} aria-label={t(locale, 'nav.home')}>
          <LogoA size={30} />
        </a>
        <ul className="pill-items">
          {sections.map((s) => (
            <li key={s}>
              <a
                href={`${base}#${s}`}
                data-nav-item
                aria-current={active === s ? 'true' : undefined}
                className={active === s ? 'is-active' : undefined}
              >
                {t(locale, `nav.${s}` as const)}
              </a>
            </li>
          ))}
        </ul>
        <div className="pill-tools">
          {children}
          <ThemeToggle label={t(locale, 'theme.toggle')} />
          <a className="say-hi" href={`${base}#contact`}>
            {t(locale, 'cta.sayHi')} <span aria-hidden="true">↗</span>
          </a>
          <details ref={details} className="menu-details" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
            <summary
              ref={btn}
              className="icon-btn menu-btn"
              data-menu-button
              aria-controls="nav-panel"
              aria-label={t(locale, open ? 'nav.close' : 'nav.menu')}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 8h16M4 16h16" />}
              </svg>
            </summary>
            <div className="menu-panel" id="nav-panel" data-menu-panel>
              <ul>
                {sections.map((s) => (
                  <li key={s}>
                    <a href={`${base}#${s}`} data-menu-item onClick={() => setOpen(false)}>
                      {t(locale, `nav.${s}` as const)}
                    </a>
                  </li>
                ))}
                <li>
                  <a href={`${base}#contact`} className="say-hi" onClick={() => setOpen(false)}>
                    {t(locale, 'cta.sayHi')} ↗
                  </a>
                </li>
              </ul>
            </div>
          </details>
        </div>
      </nav>
    </header>
  );
}
