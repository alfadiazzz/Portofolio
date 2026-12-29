import { describe, expect, it } from 'vitest';
import data from '../../src/data/olist-explorer.json';
import olist from '../../src/data/olist.json';
import { GROUPS, METRICS, YEARS, explore } from '../../src/lib/olist-explorer';

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

describe('Olist explorer data', () => {
  it('agrees with the numbers of the written case study', () => {
    const all = data.years.All;
    expect(data.commit).toBe(olist.commit);
    expect(data.monthly).toEqual(olist.monthly);
    expect([all.revenue, all.orders, all.lateRate]).toEqual([olist.revenue, olist.orders, olist.lateRate]);
    expect(all.repeatRate).toBeCloseTo(olist.repeatCustomers / olist.customers, 5);
    expect(all.ratings).toEqual(olist.ratings.map(({ orders, rating }) => ({ orders, rating })));
    expect(all.category.revenue.slice(0, 5).map(({ name, revenue }) => ({ name, revenue }))).toEqual(olist.topCategories);
  });

  it.each(['2017', '2018'] as const)('%s adds up to its months', (year) => {
    const months = data.monthly.filter((m) => m.month.startsWith(year));
    expect(sum(months.map((m) => m.orders))).toBe(data.years[year].orders);
    expect(sum(months.map((m) => m.revenue))).toBeCloseTo(data.years[year].revenue, 0);
  });
});

describe.each(['id', 'en'] as const)('explore (%s)', (locale) => {
  it('names the axis steps in full', () => {
    const ticks = (metric: 'revenue' | 'orders') => explore('All', metric, 'state', locale).monthly.ticks.map((k) => k.label);
    expect(ticks('orders')).toEqual(locale === 'id' ? ['0', '2.000', '4.000', '6.000', '8.000'] : ['0', '2,000', '4,000', '6,000', '8,000']);
    expect(ticks('revenue')).toEqual(locale === 'id' ? ['0', '250 rb', '500 rb', '750 rb', 'R$ 1 jt'] : ['0', '250K', '500K', '750K', 'R$ 1M']);
  });
  const views = YEARS.flatMap((y) => METRICS.flatMap((m) => GROUPS.map((g) => [y, m, g] as const)));
  it.each(views)('%s / %s / %s fits its plot and fills its tables', (year, metric, group) => {
    const v = explore(year, metric, group, locale);
    expect(v.monthly.columns).toHaveLength({ All: 20, '2017': 12, '2018': 8 }[year]);
    expect(v.breakdown.rows).toHaveLength(8);
    expect(v.monthly.columns.filter((c) => c.hot)).toHaveLength(1);
    const sizes = [...v.monthly.columns, ...v.breakdown.rows, ...v.ratings.rows].map((r) => r.size);
    expect(Math.min(...sizes)).toBeGreaterThan(0);
    expect(Math.max(...sizes)).toBeLessThanOrEqual(100);
    // Largest first, by the chosen measure.
    expect(v.breakdown.rows.map((r) => r.size)).toEqual([...v.breakdown.rows.map((r) => r.size)].sort((a, b) => b - a));
    for (const part of [{ head: v.monthly.head, rows: v.monthly.columns }, v.breakdown, v.ratings]) for (const r of part.rows) expect(r.row).toHaveLength(part.head.length);
    expect(JSON.stringify(v)).not.toMatch(/NaN|undefined|null/);
  });
});
