import { useEffect, useId, useRef, useState } from 'react';
import { formatRange } from '../../lib/dates';

export interface ExperienceItem {
  type: string;
  title: string;
  place: string;
  start: string;
  end?: string;
  description: string;
}

interface Props {
  locale: 'id' | 'en';
  items: ExperienceItem[];
  /** type -> tab label (only types present in `items` are rendered). */
  labels: Record<string, string>;
  tabsLabel: string;
  presentLabel: string;
}

const TYPE_ORDER = ['education', 'work', 'organization'];

export default function Experience({ locale, items, labels, tabsLabel, presentLabel }: Props) {
  const types = TYPE_ORDER.filter((t) => items.some((i) => i.type === t));
  const [active, setActive] = useState(types[0]);
  // Without JS every panel is visible; after mount only the active one is.
  const [mounted, setMounted] = useState(false);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const uid = useId();
  useEffect(() => setMounted(true), []);

  if (items.length === 0) return null;

  function onKeyDown(e: React.KeyboardEvent, i: number) {
    let next = i;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (i + 1) % types.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (i - 1 + types.length) % types.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = types.length - 1;
    else return;
    e.preventDefault();
    setActive(types[next]);
    tabRefs.current[types[next]]?.focus();
  }

  return (
    <div className="xp">
      {types.length > 1 && (
        <div className="xp-tabs" role="tablist" aria-label={tabsLabel}>
          {types.map((type, i) => (
            <button
              key={type}
              ref={(el) => {
                tabRefs.current[type] = el;
              }}
              id={`${uid}-tab-${type}`}
              type="button"
              role="tab"
              className="work-pill"
              aria-selected={active === type}
              aria-controls={`${uid}-panel-${type}`}
              tabIndex={active === type ? 0 : -1}
              onClick={() => setActive(type)}
              onKeyDown={(e) => onKeyDown(e, i)}
            >
              {labels[type]}
            </button>
          ))}
        </div>
      )}
      {types.map((type) => (
        <div
          key={type}
          id={`${uid}-panel-${type}`}
          role="tabpanel"
          aria-labelledby={types.length > 1 ? `${uid}-tab-${type}` : undefined}
          aria-label={types.length > 1 ? undefined : labels[type]}
          hidden={mounted && active !== type}
          tabIndex={types.length > 1 ? 0 : undefined}
          className="xp-panel"
        >
          <ol className="xp-timeline">
            {items
              .filter((i) => i.type === type)
              .sort((a, b) => b.start.localeCompare(a.start))
              .map((it) => (
                <li key={`${it.title}-${it.start}`} className="xp-item">
                  <p className="xp-date">{formatRange(it.start, it.end, locale, presentLabel)}</p>
                  <h3 className="xp-title">{it.title}</h3>
                  <p className="xp-place">{it.place}</p>
                  <p className="xp-desc">{it.description}</p>
                </li>
              ))}
          </ol>
        </div>
      ))}
    </div>
  );
}
