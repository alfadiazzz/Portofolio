import { useState } from 'react';

type Kind = string;

interface Props {
  labels: Record<string, string>;
  label: string;
  /** Kinds that have at least one project (pills for empty kinds are omitted). */
  kinds: Kind[];
  /** e.g. "{n} of {total} projects" */
  countTemplate: string;
  total: number;
  /** Selector of the server-rendered grid holding the cards. */
  scope?: string;
  /** Selector of one card inside the grid. */
  item?: string;
  /** data-* attribute (camelCase dataset key) holding the card's category. */
  attr?: string;
}

/** Toggles `hidden` on server-rendered cards (default: #work-grid project cards). Without JS, all cards show. */
export default function WorkFilter({ labels, label, kinds, countTemplate, total, scope = '#work-grid', item = '[data-project-card]', attr = 'kind' }: Props) {
  const [active, setActive] = useState<Kind>('all');
  const [count, setCount] = useState(total);

  function select(k: Kind) {
    setActive(k);
    let n = 0;
    document.querySelectorAll<HTMLElement>(`${scope} ${item}`).forEach((el) => {
      el.hidden = k !== 'all' && el.dataset[attr] !== k;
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
