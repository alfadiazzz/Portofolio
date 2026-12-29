import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { GROUPS, METRICS, YEARS, explore, type Group, type Metric, type Year } from '../../lib/olist-explorer';
import { t, type Locale } from '../../lib/i18n';

const TEXT = {
  id: {
    title: 'Jelajahi angkanya',
    intro: 'Pilih tahun dan ukuran. Semua angka dan grafik di bawah ikut berubah.',
    year: 'Tahun',
    metric: 'Ukuran',
    group: 'Kelompokkan menurut',
    years: { All: 'Semua', '2017': '2017', '2018': '2018 (Jan–Agu)' },
    metrics: { revenue: 'Pendapatan', orders: 'Pesanan' },
    groups: { category: 'Kategori', state: 'Negara bagian' },
  },
  en: {
    title: 'Explore the numbers',
    intro: 'Pick a year and a measure. Every number and chart below follows.',
    year: 'Year',
    metric: 'Measure',
    group: 'Group by',
    years: { All: 'All', '2017': '2017', '2018': '2018 (Jan–Aug)' },
    metrics: { revenue: 'Revenue', orders: 'Orders' },
    groups: { category: 'Category', state: 'State' },
  },
} as const;

type View = ReturnType<typeof explore>;

function Pills<T extends string>(props: { label: string; name: string; options: readonly T[]; text: Record<T, string>; value: T; onPick: (v: T) => void }) {
  return (
    <div className="explorer-pills" role="group" aria-label={props.label} data-control={props.name}>
      <span aria-hidden="true">{props.label}</span>
      {props.options.map((o) => (
        <button key={o} type="button" className="work-pill" data-value={o} aria-pressed={o === props.value} onClick={() => props.onPick(o)}>
          {props.text[o]}
        </button>
      ))}
    </div>
  );
}

interface FigureProps {
  name: string;
  kind: 'columns' | 'bars';
  locale: Locale;
  part: { title: string; note: string; summary: string; source: string; head: string[] };
  rows: string[][];
  controls?: ReactNode;
  children: ReactNode;
}
function Figure({ name, kind, locale, part, rows, controls, children }: FigureProps) {
  return (
    <figure className={`chart chart--${kind}`} data-chart={name}>
      <figcaption>
        <p className="chart-title">{part.title}</p>
        <p className="chart-note">{part.note}</p>
      </figcaption>
      {controls}
      {children}
      <div className="chart-foot">
        <details>
          <summary>{t(locale, 'chart.table')}</summary>
          <div className="chart-table" tabIndex={0} role="region" aria-label={part.title}>
            <table>
              <thead>
                <tr>{part.head.map((h) => <th key={h} scope="col">{h}</th>)}</tr>
              </thead>
              <tbody>
                {rows.map(([first, ...rest]) => (
                  <tr key={first}>
                    <th scope="row">{first}</th>
                    {rest.map((v, i) => <td key={i}>{v}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
        <a href={part.source} target="_blank" rel="noopener noreferrer">{t(locale, 'chart.source')}: olist-ecommerce-analytics ↗</a>
      </div>
    </figure>
  );
}

function Columns({ part }: { part: View['monthly'] }) {
  const [active, setActive] = useState<number | null>(null);
  const plot = useRef<HTMLDivElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const count = part.columns.length;
  const current = active === null ? undefined : part.columns[active];

  // Keep the label inside the plot, whatever its width.
  useLayoutEffect(() => {
    if (!plot.current || !tip.current || active === null) return;
    const width = plot.current.clientWidth;
    const half = tip.current.offsetWidth / 2;
    const x = ((active + 0.5) / count) * width;
    tip.current.style.left = `${Math.min(Math.max(x, half), Math.max(width - half, half))}px`;
  }, [active, count, current?.value]);

  const point = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    setActive(Math.min(count - 1, Math.max(0, Math.floor(((e.clientX - box.left) / box.width) * count))));
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const from = active ?? (e.key === 'ArrowLeft' ? count : -1);
    const next = { ArrowLeft: from - 1, ArrowRight: from + 1, Home: 0, End: count - 1 }[e.key];
    if (e.key === 'Escape') setActive(null);
    if (next === undefined) return;
    e.preventDefault();
    setActive(Math.min(count - 1, Math.max(0, next)));
  };

  return (
    <div className="chart-draw">
      <div
        ref={plot}
        className="chart-plot"
        role="img"
        aria-label={part.summary}
        tabIndex={0}
        onPointerMove={point}
        onPointerDown={point}
        onPointerLeave={(e) => e.pointerType === 'mouse' && setActive(null)}
        onBlur={() => setActive(null)}
        onKeyDown={onKeyDown}
      >
        {part.ticks.map((k) => <span key={k.at} className="chart-grid-y" style={{ bottom: `${k.at}%` }}><b>{k.label}</b></span>)}
        <div className="chart-columns">
          {part.columns.map((c, i) => (
            <span key={c.key} className={`chart-column${c.hot ? ' is-hot' : ''}${i === active ? ' is-active' : ''}`}>
              <i style={{ height: `${c.size.toFixed(2)}%` }}>{c.label && <b className="chart-label">{c.label}</b>}</i>
              {c.axis && <b className="chart-axis-x">{c.axis}</b>}
            </span>
          ))}
        </div>
        {current && (
          <div ref={tip} className="chart-tip" style={{ bottom: `calc(${current.size.toFixed(2)}% + 0.6rem)` }}>
            <b>{current.value}</b>
            <span>{current.name}</span>
          </div>
        )}
      </div>
      <span className="sr-only" role="status">{current && `${current.name}: ${current.value}`}</span>
    </div>
  );
}

function Bars({ rows, summary }: { rows: { key: string; name: string; size: number; hot: boolean; value: string; share?: string; hint?: string }[]; summary: string }) {
  return (
    <div className="chart-draw" role="img" aria-label={summary}>
      <div className="chart-bars">
        {rows.map((r) => (
          <div key={r.key} className="chart-bar-row">
            <p>{r.name}{r.hint && <small>{r.hint}</small>}</p>
            <div className="chart-bar">
              <span><i className={r.hot ? 'is-hot' : undefined} style={{ width: `${r.size.toFixed(2)}%` }} /></span>
              <b>{r.value}</b>
              {r.share && <b className="explorer-share">{r.share}</b>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Filters over the exported Olist numbers. Without JavaScript the full period is shown and the filters stay hidden. */
export default function OlistExplorer({ locale }: { locale: Locale }) {
  const [year, setYear] = useState<Year>('All');
  const [metric, setMetric] = useState<Metric>('revenue');
  const [group, setGroup] = useState<Group>('category');
  const text = TEXT[locale];
  const view = explore(year, metric, group, locale);

  return (
    <section className="explorer" aria-labelledby="explorer-title" data-explorer>
      <h2 id="explorer-title">{text.title}</h2>
      <div className="explorer-controls">
        <p>{text.intro}</p>
        <Pills name="year" label={text.year} options={YEARS} text={text.years} value={year} onPick={setYear} />
        <Pills name="metric" label={text.metric} options={METRICS} text={text.metrics} value={metric} onPick={setMetric} />
      </div>
      <dl className="explorer-kpis" aria-live="polite">
        {view.kpis.map((k) => (
          <div key={k.label}>
            <dt>{k.label}</dt>
            <dd>{k.value}</dd>
          </div>
        ))}
      </dl>
      {view.kpiNote && <p className="explorer-note">{view.kpiNote}</p>}

      <Figure name="explorer-monthly" kind="columns" locale={locale} part={view.monthly} rows={view.monthly.columns.map((c) => c.row)}>
        <Columns key={year} part={view.monthly} />
      </Figure>
      <div className="explorer-pair">
        <Figure
          name="explorer-breakdown"
          kind="bars"
          locale={locale}
          part={view.breakdown}
          rows={view.breakdown.rows.map((r) => r.row)}
          controls={<Pills name="group" label={text.group} options={GROUPS} text={text.groups} value={group} onPick={setGroup} />}
        >
          <Bars rows={view.breakdown.rows} summary={view.breakdown.summary} />
        </Figure>
        <Figure name="explorer-ratings" kind="bars" locale={locale} part={view.ratings} rows={view.ratings.rows.map((r) => r.row)}>
          <Bars rows={view.ratings.rows} summary={view.ratings.summary} />
        </Figure>
      </div>
    </section>
  );
}
