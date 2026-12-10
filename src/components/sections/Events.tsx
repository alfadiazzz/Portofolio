import { useEffect, useRef, useState } from 'react';

export interface EventItem {
  title: string;
  date: string;
  image: string;
}

interface Props {
  items: EventItem[];
  label: string;
}

/**
 * Server-rendered as a flat grid. Only when JS runs, the viewport is >= 768px and the user has not
 * asked for reduced motion does it become a CSS 3D scene (perspective, slow drift, mouse parallax).
 */
export default function Events({ items, label }: Props) {
  const [is3d, setIs3d] = useState(false);
  const stage = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px) and (prefers-reduced-motion: no-preference)');
    const sync = () => setIs3d(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    const el = stage.current;
    if (!is3d || !el) return;
    let raf = 0;
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        el.style.setProperty('--px', String(((e.clientX - r.left) / r.width - 0.5).toFixed(3)));
        el.style.setProperty('--py', String(((e.clientY - r.top) / r.height - 0.5).toFixed(3)));
      });
    };
    const onLeave = () => {
      cancelAnimationFrame(raf);
      el.style.setProperty('--px', '0');
      el.style.setProperty('--py', '0');
    };
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerleave', onLeave);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
      el.style.removeProperty('--px');
      el.style.removeProperty('--py');
    };
  }, [is3d]);

  if (items.length === 0) return null;

  return (
    <div
      ref={stage}
      data-events-stage
      className={`events-stage${is3d ? ' events--3d' : ''}`}
      role="list"
      aria-label={label}
    >
      {items.map((it, i) => (
        <figure
          key={`${it.title}-${it.date}`}
          role="listitem"
          data-event-card
          className="event-card"
          style={{ ['--i' as string]: i, ['--n' as string]: items.length }}
        >
          <div className="event-card-inner">
            <img src={it.image} alt="" width="480" height="320" loading="lazy" decoding="async" />
            <figcaption>
              <span className="event-title">{it.title}</span>
              <span className="event-date">{it.date}</span>
            </figcaption>
          </div>
        </figure>
      ))}
    </div>
  );
}
