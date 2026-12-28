import { readFileSync } from 'node:fs';
import matter from 'gray-matter';
import { describe, expect, it } from 'vitest';
import olist from '../../src/data/olist.json';
import ipm from '../../src/data/ipm.json';
import judol from '../../src/data/judol.json';
import { caseChart, formatNumber, regions, splitCharts, type ChartName } from '../../src/lib/case-charts';

const read = (slug: string, locale: string) => matter(readFileSync(`src/content/projects/${slug}.${locale}.md`, 'utf8'));
const CHARTS: Record<string, ChartName[]> = {
  'olist-ecommerce-analytics': ['olist-monthly', 'olist-repeat', 'olist-rating', 'olist-segments'],
  'eda-ipm-kemiskinan-ump': ['ipm-poverty', 'ipm-wage', 'ipm-trend'],
  'deteksi-judol': ['judol-tests', 'judol-recall', 'judol-chat'],
};
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const province = (name: string) => ipm.provinces.find((p) => p.name === name)!;

describe('splitCharts', () => {
  it('splits text around chart markers and keeps plain text whole', () => {
    expect(splitCharts('<p>a</p>\n<!-- chart: one-two -->\n<p>b</p>')).toEqual([
      { html: '<p>a</p>\n', chart: 'one-two' },
      { html: '\n<p>b</p>', chart: undefined },
    ]);
    expect(splitCharts('<p>a</p><!-- note -->')).toEqual([{ html: '<p>a</p><!-- note -->', chart: undefined }]);
  });
  it('an unknown chart name fails the build', () => {
    expect(() => caseChart('nope', 'id')).toThrow(/nope/);
    expect(() => caseChart('toString', 'id')).toThrow(/toString/);
  });
});

describe.each(['id', 'en'] as const)('data case studies (%s)', (locale) => {
  const num = (v: number, digits = 0) => formatNumber(v, locale, digits);
  const pct = (v: number, digits = 0) => `${num(v * 100, digits)}%`;

  it.each(Object.keys(CHARTS))('%s follows the full story and shows its charts', (slug) => {
    const { content } = read(slug, locale);
    const headings = [...content.matchAll(/^## (.+)$/gm)].map((m) => m[1]);
    expect(headings).toEqual(
      locale === 'id'
        ? ['Data', 'Metode', 'Temuan', 'Rekomendasi', 'Keterbatasan']
        : ['Data', 'Method', 'Findings', 'Recommendations', 'Limitations'],
    );
    expect(splitCharts(content).flatMap((p) => p.chart ?? [])).toEqual(CHARTS[slug]);
  });

  it.each(Object.values(CHARTS).flat())('%s stays inside its plot and has a complete table', (name) => {
    const c = caseChart(name, locale);
    expect(c.table.rows.length).toBeGreaterThan(1);
    for (const row of c.table.rows) expect(row).toHaveLength(c.table.head.length);
    const marks = c.kind === 'strips' ? c.rows.flatMap((r) => r.marks) : 'marks' in c ? c.marks : [];
    const sizes = c.kind === 'columns' ? c.bars.map((b) => b.size) : c.kind === 'bars' ? c.rows.flatMap((r) => r.bars.map((b) => b.size)) : [];
    for (const v of [...marks.flatMap((m) => [m.x, m.y]), ...sizes]) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(100);
    }
    expect(JSON.stringify(c)).not.toMatch(/NaN|undefined/);
  });

  it('Olist numbers match the exported data', () => {
    const { content } = read('olist-ecommerce-analytics', locale);
    const share = (names: string[], key: 'customers' | 'revenue') =>
      sum(olist.segments.filter((s) => names.includes(s.name)).map((s) => s[key])) / sum(olist.segments.map((s) => s[key]));
    const y2018 = olist.monthly.filter((m) => m.month.startsWith('2018')).map((m) => m.revenue / 1e6);
    const peak = olist.monthly.reduce((a, b) => (b.revenue > a.revenue ? b : a));
    const spenders = ['New High-Value', 'At Risk'];
    const repeaters = ['Loyal', 'Champions'];
    expect(peak.month).toBe('2017-11');
    expect(Math.floor(peak.revenue / olist.monthly[0]!.revenue)).toBe(8);
    expect(sum(olist.monthly.map((m) => m.orders))).toBe(olist.orders);
    expect(sum(olist.monthly.map((m) => m.revenue))).toBeCloseTo(olist.revenue, 0);
    expect(olist.retention.bestMonth).toBeLessThan(0.008);
    // 5% of both high-spend groups against today's repeat customers: "about half".
    expect((0.05 * share(spenders, 'customers') * olist.customers) / olist.repeatCustomers).toBeCloseTo(0.5, 1);
    const facts = [
      num(olist.revenue / 1e6, 1),
      num(olist.orders / 1000, 1),
      `R$ ${num(olist.revenue / olist.orders)}`,
      `R$ ${num(peak.revenue / 1000)}`,
      num(Math.min(...y2018), 2),
      num(Math.max(...y2018), 2),
      pct(sum(olist.topCategories.map((c) => c.revenue)) / olist.revenue),
      pct(olist.topState.revenue / olist.revenue),
      pct(olist.repeatCustomers / olist.customers, 1),
      num(olist.customers / 1000, 1),
      num(olist.repeatCustomers / 1000, 1),
      pct(olist.retention.month1Mean, 1),
      String(olist.medianDaysToSecond),
      pct(olist.lateRate, 1),
      num(olist.ratings[0]!.rating, 2),
      num(olist.ratings[1]!.rating, 2),
      num(olist.ratings[0]!.rating - olist.ratings[3]!.rating, 1),
      pct(share(spenders, 'customers')),
      pct(share(spenders, 'revenue')),
      pct(share(repeaters, 'customers')),
      pct(share(repeaters, 'revenue'), 1),
    ];
    for (const fact of facts) expect(content, fact).toContain(fact);
  });

  it('IPM numbers match the exported data', () => {
    const { content } = read('eda-ipm-kemiskinan-ump', locale);
    const fit = (p: { hdi: number }) => ipm.trend.intercept + ipm.trend.slope * p.hdi;
    const [diy, papua, dki] = ['DI Yogyakarta', 'Papua', 'DKI Jakarta'].map(province) as [ReturnType<typeof province>, ReturnType<typeof province>, ReturnType<typeof province>];
    const byRatio = [...ipm.provinces].sort((a, b) => b.ratio - a.ratio);
    const sulawesi = byRatio.filter((p) => p.region === 'Sulawesi' && p.ratio > dki.ratio);
    const [first, last] = [ipm.median[0]!, ipm.median.at(-1)!];
    const peak = ipm.median.reduce((a, b) => ((b.ratio ?? 0) > (a.ratio ?? 0) ? b : a));
    expect(ipm.provinces).toHaveLength(34);
    expect([...ipm.provinces].sort((a, b) => b.hdi - a.hdi)[1]!.name).toBe(diy.name);
    expect(Math.round(fit(diy))).toBe(2);
    expect(Math.round(papua.poverty - fit(papua))).toBe(6);
    for (const name of ['Kalimantan Barat', 'Kalimantan Selatan', 'Maluku Utara']) {
      const gap = fit(province(name)) - province(name).poverty;
      expect(Math.floor(gap), name).toBeGreaterThanOrEqual(5);
      expect(Math.round(gap), name).toBeLessThanOrEqual(6);
    }
    expect(sulawesi).toHaveLength(5);
    expect(byRatio.at(-1)!.name).toBe(diy.name);
    expect(Math.max(...ipm.provinces.map((p) => p.wage))).toBe(dki.wage);
    expect(byRatio.indexOf(dki) + 1).toBe(7);
    expect(regions()[0]!.name).toBe('Jawa');
    expect(Math.min(...regions().map((r) => r.ratio))).toBe(regions()[0]!.ratio);
    expect(peak.year).toBe(2020);
    const facts = [
      `r = ${num(ipm.correlation.poverty, 2)}`,
      `r = ${num(ipm.correlation.ratio, 2)}`,
      `r = ${num(ipm.correlation.povertyChangeVsHdiChange, 2)}`,
      `r = ${num(ipm.correlation.povertyChangeVsWageChange, 2)}`,
      num(diy.hdi + 1e-9, 1),
      `${num(diy.poverty, 1)}%`,
      `${num(papua.poverty, 1)}%`,
      `${num(sulawesi.at(-1)!.ratio, 1)} `,
      `${num(sulawesi[0]!.ratio, 1)} `,
      `${num(dki.ratio, 1)}×`,
      `${num(diy.ratio, 1)}×`,
      `${num(regions()[0]!.ratio, 1)}×`,
      `${num(peak.ratio!, 1)}×`,
      `${num(last.ratio!, 1)}×`,
      `${num(first.ratio!, 1)}×`,
      `${num((last.realWage! / first.realWage! - 1) * 100)}%`,
    ];
    for (const fact of facts) expect(content, fact).toContain(fact);
  });

  it('gambling spam numbers match the exported data', () => {
    const { content, data } = read('deteksi-judol', locale);
    const { light, indobert, chat, sameStrictness } = judol;
    const drop = (m: typeof light) => (m.recallSeen - m.recallNew) * 100;
    const flagged = (m: typeof light) => m.otherSource.map((x) => x.flagged / chat.ordinary);
    const mean = (values: number[]) => sum(values) / values.length;
    const most = indobert.otherSource.reduce((a, b) => (b.flagged > a.flagged ? b : a));
    expect(most.caught).toBe(Math.max(...indobert.otherSource.map((x) => x.caught)));
    expect(light.otherSource.every((x) => x.caught === 2)).toBe(true);
    // The verdicts follow the thresholds the text gives: 5 to 15 points is mixed, above 15 is names.
    expect(drop(indobert)).toBeGreaterThan(5);
    expect(drop(indobert)).toBeLessThan(15);
    expect(drop(light)).toBeGreaterThan(15);
    const facts = [
      num(judol.comments),
      num(judol.promotions),
      num(chat.ordinary),
      ...[light, indobert].flatMap((m) => [pct(m.f1.random, 1), pct(m.f1.site, 1), num(drop(m), 1), num(m.disguiseDrop, 1)]),
      pct(mean(flagged(indobert)), 1),
      pct(mean(flagged(light)), 2),
      pct(Math.min(...flagged(indobert)), 2),
      pct(Math.max(...flagged(indobert)), 1),
      `${num(sameStrictness.gap, 1)} `,
      `${num(sameStrictness.indobert, 1)}%`,
      `${num(sameStrictness.light, 1)}%`,
    ];
    for (const fact of facts) expect(content, fact).toContain(fact);
    const findings = JSON.stringify(data.findings);
    for (const m of [light, indobert]) for (const v of [m.recallSeen, m.recallNew]) expect(findings).toContain(pct(v, 1));
  });
});
