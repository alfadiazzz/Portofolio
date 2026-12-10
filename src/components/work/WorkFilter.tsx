import { useState } from 'react';

type Kind = 'all' | 'data' | 'web' | 'other';

interface Props {
  labels: Record<Kind, string>;
  label: string;
  /** Kinds that have at least one project (pills for empty kinds are omitted). */
  kinds: Kind[];
}

/** Toggles `hidden` on server-rendered cards in #work-grid. Without JS, all cards show. */
export default function WorkFilter({ labels, label, kinds }: Props) {
  const [active, setActive] = useState<Kind>('all');

  function select(k: Kind) {
    setActive(k);
    document.querySelectorAll<HTMLElement>('#work-grid [data-project-card]').forEach((el) => {
      el.hidden = k !== 'all' && el.dataset.kind !== k;
    });
  }

  return (
    <div className="work-filter" role="group" aria-label={label}>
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
