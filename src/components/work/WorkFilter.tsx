import { useState } from 'react';

type Kind = 'all' | 'data' | 'web' | 'other';

interface Props {
  labels: Record<Kind, string>;
  label: string;
  /** Kinds that have at least one project (pills for empty kinds are omitted). */
  kinds: Kind[];
  /** e.g. "{n} of {total} projects" */
  countTemplate: string;
  total: number;
}

/** Toggles `hidden` on server-rendered cards in #work-grid. Without JS, all cards show. */
export default function WorkFilter({ labels, label, kinds, countTemplate, total }: Props) {
  const [active, setActive] = useState<Kind>('all');
  const [count, setCount] = useState(total);

  function select(k: Kind) {
    setActive(k);
    let n = 0;
    document.querySelectorAll<HTMLElement>('#work-grid [data-project-card]').forEach((el) => {
      el.hidden = k !== 'all' && el.dataset.kind !== k;
      if (!el.hidden) n++;
    });
    setCount(n);
  }

  return (
    <div className="work-filter" role="group" aria-label={label}>
      <span className="sr-only" role="status" aria-live="polite" data-filter-status>
        {countTemplate.replace('{n}', String(count)).replace('{total}', String(total))}
      </span>
      {kinds.map((k) => (
        <button
          key={k}
          type="button"
          className="work-pill"
          data-filter={k}
          aria-pressed={active === k}
          onClick={() => select(k)}
        >
          {labels[k]}
        </button>
      ))}
    </div>
  );
}
