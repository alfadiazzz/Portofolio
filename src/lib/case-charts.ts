import olist from '../data/olist.json';
import ipm from '../data/ipm.json';
import judol from '../data/judol.json';
import type { Locale } from './i18n';

/** A row of marks can carry a tooltip: first the name, then its value. */
export type Tip = [name: string, value: string];

interface Base {
  title: string;
  /** Read by screen readers in place of the drawing. */
  summary: string;
  note: string;
  source: { label: string; href: string };
  table: { head: string[]; rows: string[][] };
}
export interface Tick {
  at: number;
  label: string;
}
export interface Mark {
  x: number;
  y: number;
  hot?: boolean;
  label?: string;
  /** Side of the mark the label sits on; `-start` and `-end` keep it inside the plot near an edge. */
  side?: 'right' | 'top' | 'top-end' | 'bottom' | 'bottom-start' | 'bottom-end';
  tip: Tip;
}
export type CaseChart = Base &
  (
    | { kind: 'columns'; ticks: Tick[]; bars: { size: number; hot: boolean; label?: string; axis?: string; tip: Tip }[] }
    | { kind: 'people'; hot: number; legend: [hot: string, rest: string] }
    | { kind: 'bars'; legend?: [string, string]; rows: { name: string; hint?: string; bars: { size: number; hot: boolean; value: string }[] }[] }
    | { kind: 'scatter'; xTicks: Tick[]; yTicks: Tick[]; xName: string; yName: string; line: [number, number, number, number]; gap?: { x: number; from: number; to: number }; marks: Mark[] }
    | { kind: 'strips'; ticks: Tick[]; axisName: string; meanName: string; rows: { name: string; hint: string; mean: number; marks: Mark[] }[] }
    | { kind: 'line'; xTicks: Tick[]; yTicks: Tick[]; yName: string; paths: { d: string; dashed: boolean }[]; marks: Mark[] }
  );

export function formatNumber(v: number, locale: Locale, digits = 0): string {
  return v.toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits }).replace('-', '−');
}
const percent = (v: number, locale: Locale, digits = 1) => `${formatNumber(v * 100, locale, digits)}%`;
const times = (v: number, locale: Locale) => `${formatNumber(v, locale, 1)}×`;
/** Position of `v` between `min` and `max`, in percent of the plot. */
const place = (v: number, min: number, max: number) => ((v - min) / (max - min)) * 100;

const source = (repo: string, commit: string, file: string) => ({
  label: repo,
  href: `https://github.com/alfadiazzz/${repo}/blob/${commit}/${file}`,
});
const olistSource = (file: string) => source('olist-ecommerce-analytics', olist.commit, `app/data/${file}.parquet`);
const judolSource = (file: string) => source('deteksi-judol', judol.commit, file);
const ipmSource = () => source('eda-ipm-kemiskinan-ump', ipm.commit, 'data/processed/panel.csv');

function olistMonthly(l: Locale): CaseChart {
  const id = l === 'id';
  const max = 1_000_000;
  const peak = Math.max(...olist.monthly.map((m) => m.revenue));
  const name = (month: string, style: 'short' | 'long') =>
    new Date(`${month}-01T00:00:00Z`).toLocaleDateString(l, { month: style, year: 'numeric', timeZone: 'UTC' });
  const thousands = (v: number) => `R$ ${formatNumber(v / 1000, l)} ${id ? 'ribu' : 'K'}`.replace(' K', 'K');
  return {
    kind: 'columns',
    title: id ? 'Pendapatan naik sepanjang 2017, lalu mendatar pada 2018' : 'Revenue climbed through 2017, then went flat in 2018',
    note: id ? 'Pendapatan per bulan dari pesanan terkirim, tanpa ongkos kirim.' : 'Monthly revenue from delivered orders, freight excluded.',
    summary: id
      ? `Diagram kolom pendapatan bulanan. Naik dari ${thousands(olist.monthly[0]!.revenue)} pada Januari 2017 ke puncak ${thousands(peak)} pada November 2017, lalu mendatar sepanjang 2018.`
      : `Column chart of monthly revenue. It rises from ${thousands(olist.monthly[0]!.revenue)} in January 2017 to a peak of ${thousands(peak)} in November 2017, then stays flat through 2018.`,
    source: olistSource('sales_monthly'),
    ticks: [0, 250_000, 500_000, 750_000, max].map((v) => ({ at: place(v, 0, max), label: v === max ? (id ? 'R$ 1 jt' : 'R$ 1M') : v ? `${v / 1000}${id ? ' rb' : 'K'}` : '0' })),
    bars: olist.monthly.map((m) => ({
      size: place(m.revenue, 0, max),
      hot: m.revenue === peak,
      ...(m.revenue === peak && { label: 'Black Friday' }),
      ...(m.month.endsWith('-01') && { axis: name(m.month, 'short') }),
      tip: [name(m.month, 'long'), `${thousands(m.revenue)} · ${formatNumber(m.orders, l)} ${id ? 'pesanan' : 'orders'}`],
    })),
    table: {
      head: id ? ['Bulan', 'Pendapatan (R$)', 'Pesanan'] : ['Month', 'Revenue (R$)', 'Orders'],
      rows: olist.monthly.map((m) => [name(m.month, 'long'), formatNumber(m.revenue, l), formatNumber(m.orders, l)]),
    },
  };
}

function olistRepeat(l: Locale): CaseChart {
  const id = l === 'id';
  const rate = olist.repeatCustomers / olist.customers;
  const once = olist.customers - olist.repeatCustomers;
  const hot = Math.round(rate * 100);
  return {
    kind: 'people',
    title: id ? `Dari 100 pelanggan, hanya ${hot} yang memesan lagi` : `Out of 100 customers, only ${hot} ordered again`,
    note: id ? 'Satu titik mewakili satu dari setiap 100 pelanggan.' : 'Each dot stands for one in every 100 customers.',
    summary: id
      ? `Seratus titik, ${hot} di antaranya disorot: ${percent(rate, l)} pelanggan memesan dua kali atau lebih.`
      : `One hundred dots, ${hot} of them highlighted: ${percent(rate, l)} of customers ordered twice or more.`,
    source: olistSource('repeat_summary'),
    hot,
    legend: id ? ['Memesan 2 kali atau lebih', 'Memesan sekali'] : ['Ordered 2 or more times', 'Ordered once'],
    table: {
      head: id ? ['Kelompok', 'Pelanggan', 'Porsi'] : ['Group', 'Customers', 'Share'],
      rows: [
        [id ? 'Memesan 2 kali atau lebih' : 'Ordered 2 or more times', formatNumber(olist.repeatCustomers, l), percent(rate, l)],
        [id ? 'Memesan sekali' : 'Ordered once', formatNumber(once, l), percent(once / olist.customers, l)],
      ],
    },
  };
}

function olistRating(l: Locale): CaseChart {
  const id = l === 'id';
  const names = id
    ? ['Tepat waktu', 'Terlambat 1–3 hari', 'Terlambat 4–7 hari', 'Terlambat 8–14 hari', 'Terlambat 15+ hari']
    : ['On time', '1–3 days late', '4–7 days late', '8–14 days late', '15+ days late'];
  const rows = olist.ratings.map((r, i) => ({ ...r, name: names[i]! }));
  return {
    kind: 'bars',
    title: id ? 'Rating jatuh begitu pesanan lewat dari tanggal janji' : 'Ratings fall as soon as an order misses its promised date',
    note: id ? 'Rata-rata rating ulasan, skala 1 sampai 5. Panjang batang dihitung dari 0.' : 'Average review score on a 1 to 5 scale. Bar length starts at 0.',
    summary: `${id ? 'Diagram batang rata-rata rating' : 'Bar chart of average review score'}: ${rows.map((r) => `${r.name} ${formatNumber(r.rating, l, 2)}`).join('; ')}.`,
    source: olistSource('delivery_vs_rating'),
    rows: rows.map((r, i) => ({ name: r.name, bars: [{ size: place(r.rating, 0, 5), hot: i > 0, value: formatNumber(r.rating, l, 2) }] })),
    table: {
      head: id ? ['Pengiriman', 'Rata-rata rating', 'Pesanan'] : ['Delivery', 'Average rating', 'Orders'],
      rows: rows.map((r) => [r.name, formatNumber(r.rating, l, 2), formatNumber(r.orders, l)]),
    },
  };
}

// What each RFM segment means, from the rules in sql/00_rfm.sql of the project repository.
const SEGMENT_HINTS: Record<string, [id: string, en: string]> = {
  'New High-Value': ['baru membeli sekali, belanja besar', 'one recent order, high spend'],
  'At Risk': ['membeli sekali, belanja besar, lama tidak aktif', 'one order, high spend, long inactive'],
  Others: ['membeli sekali, tidak baru dan tidak lama', 'one order, neither recent nor old'],
  Lost: ['membeli sekali, belanja kecil, lama tidak aktif', 'one order, low spend, long inactive'],
  Promising: ['baru membeli sekali, belanja kecil', 'one recent order, low spend'],
  Loyal: ['2+ pesanan, tidak baru', '2+ orders, not recent'],
  Champions: ['2+ pesanan, masih baru', '2+ orders, recent'],
};

function olistSegments(l: Locale): CaseChart {
  const id = l === 'id';
  const revenue = olist.segments.reduce((sum, s) => sum + s.revenue, 0);
  const rows = olist.segments.map((s) => ({ ...s, share: s.customers / olist.customers, revenueShare: s.revenue / revenue }));
  const top = Math.max(...rows.flatMap((r) => [r.share, r.revenueShare]));
  const head = id ? ['Porsi pelanggan', 'Porsi pendapatan'] : ['Share of customers', 'Share of revenue'];
  return {
    kind: 'bars',
    title: id ? 'Dua segmen pembeli sekali jalan menyumbang lebih dari separuh pendapatan' : 'Two groups of one-time buyers bring in more than half of revenue',
    note: id ? 'Segmen RFM: seberapa baru, sering, dan besar pelanggan berbelanja.' : 'RFM segments: how recently, how often and how much customers buy.',
    summary: `${id ? 'Diagram batang porsi pelanggan dan porsi pendapatan per segmen' : 'Bar chart of customer share and revenue share by segment'}: ${rows
      .map((r) => `${r.name} ${percent(r.share, l)} ${id ? 'dan' : 'and'} ${percent(r.revenueShare, l)}`)
      .join('; ')}.`,
    source: olistSource('rfm_segments'),
    legend: [head[0]!, head[1]!],
    rows: rows.map((r) => ({
      name: r.name,
      hint: SEGMENT_HINTS[r.name]![id ? 0 : 1],
      bars: [
        { size: place(r.share, 0, top), hot: false, value: percent(r.share, l) },
        { size: place(r.revenueShare, 0, top), hot: true, value: percent(r.revenueShare, l) },
      ],
    })),
    table: {
      head: [id ? 'Segmen' : 'Segment', id ? 'Pelanggan' : 'Customers', ...head],
      rows: rows.map((r) => [r.name, formatNumber(r.customers, l), percent(r.share, l), percent(r.revenueShare, l)]),
    },
  };
}

function ipmPoverty(l: Locale): CaseChart {
  const id = l === 'id';
  const [x0, x1, y0, y1] = [60, 85, 0, 30];
  const hdi = id ? 'IPM' : 'HDI';
  const fit = (x: number) => ipm.trend.intercept + ipm.trend.slope * x;
  const px = (v: number) => place(v, x0, x1);
  const py = (v: number) => place(v, y0, y1);
  const xs = ipm.provinces.map((p) => p.hdi);
  const [from, to] = [Math.min(...xs), Math.max(...xs)];
  const diy = ipm.provinces.find((p) => p.name === 'DI Yogyakarta')!;
  const labels: Record<string, Mark['side']> = { 'DI Yogyakarta': 'top-end', Papua: 'right' };
  const pct = (v: number) => `${formatNumber(v, l, 1)}%`;
  return {
    kind: 'scatter',
    title: id ? 'Makin tinggi IPM, makin rendah kemiskinan. DI Yogyakarta paling menyimpang' : 'Higher HDI goes with lower poverty. DI Yogyakarta strays the most',
    note: id
      ? `Satu titik satu provinsi, ${ipm.year}. Garis putus-putus adalah garis tren.`
      : `One dot per province, ${ipm.year}. The dashed line is the trend line.`,
    summary: id
      ? `Diagram sebar ${ipm.provinces.length} provinsi: r = ${formatNumber(ipm.correlation.poverty, l, 2)}. DI Yogyakarta punya IPM ${formatNumber(diy.hdi, l, 1)} dan kemiskinan ${pct(diy.poverty)}, sedangkan garis tren memperkirakan ${pct(fit(diy.hdi))}.`
      : `Scatter plot of ${ipm.provinces.length} provinces: r = ${formatNumber(ipm.correlation.poverty, l, 2)}. DI Yogyakarta has an HDI of ${formatNumber(diy.hdi, l, 1)} and ${pct(diy.poverty)} poverty, while the trend line predicts ${pct(fit(diy.hdi))}.`,
    source: ipmSource(),
    xName: hdi,
    yName: id ? 'Penduduk miskin' : 'Poverty rate',
    xTicks: [60, 65, 70, 75, 80, 85].map((v) => ({ at: px(v), label: String(v) })),
    yTicks: [0, 10, 20, 30].map((v) => ({ at: py(v), label: `${v}%` })),
    line: [px(from), py(fit(from)), px(to), py(fit(to))],
    gap: { x: px(diy.hdi), from: py(fit(diy.hdi)), to: py(diy.poverty) },
    marks: ipm.provinces.map((p) => ({
      x: px(p.hdi),
      y: py(p.poverty),
      hot: p.name === 'DI Yogyakarta' || p.name === 'Papua',
      ...(labels[p.name] && { label: p.name, side: labels[p.name] }),
      tip: [p.name, `${hdi} ${formatNumber(p.hdi, l, 1)} · ${id ? 'miskin' : 'poverty'} ${pct(p.poverty)}`],
    })),
    table: {
      head: [id ? 'Provinsi' : 'Province', hdi, id ? 'Penduduk miskin' : 'Poverty rate'],
      rows: [...ipm.provinces].sort((a, b) => b.hdi - a.hdi).map((p) => [p.name, formatNumber(p.hdi, l, 1), pct(p.poverty)]),
    },
  };
}

const REGIONS_EN: Record<string, string> = { Jawa: 'Java', Sumatera: 'Sumatra', 'Maluku–Papua': 'Maluku–Papua', 'Bali–Nusa Tenggara': 'Bali–Nusa Tenggara' };
const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;

/** Regions from the highest to the lowest average HDI. */
export function regions() {
  return [...new Set(ipm.provinces.map((p) => p.region))]
    .map((name) => {
      const provinces = ipm.provinces.filter((p) => p.region === name);
      return { name, provinces, hdi: mean(provinces.map((p) => p.hdi)), ratio: mean(provinces.map((p) => p.ratio)) };
    })
    .sort((a, b) => b.hdi - a.hdi);
}

function ipmWage(l: Locale): CaseChart {
  const id = l === 'id';
  const [min, max] = [3, 8];
  const labels: Record<string, Mark['side']> = { 'DI Yogyakarta': 'bottom-start', 'DKI Jakarta': 'top', 'Sulawesi Selatan': 'bottom-end', 'Sulawesi Tengah': 'top' };
  const hdi = id ? 'IPM' : 'HDI';
  const name = (region: string) => (id ? region : (REGIONS_EN[region] ?? region));
  const list = regions();
  return {
    kind: 'strips',
    title: id ? 'Upah minimum tertinggi relatif terhadap biaya hidup ada di Sulawesi, bukan di Jawa' : 'The highest minimum wages relative to living costs are in Sulawesi, not Java',
    note: id
      ? `UMP dibagi garis kemiskinan, ${ipm.year}. Satu titik satu provinsi; wilayah diurutkan dari rata-rata IPM tertinggi.`
      : `Minimum wage divided by the poverty line, ${ipm.year}. One dot per province; regions run from the highest to the lowest average HDI.`,
    summary: `${id ? 'Rata-rata rasio UMP terhadap garis kemiskinan per wilayah' : 'Average ratio of minimum wage to poverty line by region'}: ${list.map((r) => `${name(r.name)} ${times(r.ratio, l)}`).join('; ')}.`,
    source: ipmSource(),
    axisName: id ? 'UMP ÷ garis kemiskinan' : 'Minimum wage ÷ poverty line',
    meanName: id ? 'Rata-rata wilayah' : 'Region average',
    ticks: [3, 4, 5, 6, 7, 8].map((v) => ({ at: place(v, min, max), label: `${v}×` })),
    rows: list.map((r) => ({
      name: name(r.name),
      hint: `${hdi} ${formatNumber(r.hdi, l, 1)}`,
      mean: place(r.ratio, min, max),
      marks: r.provinces.map((p) => ({
        x: place(p.ratio, min, max),
        y: 50,
        hot: r.name === 'Sulawesi',
        ...(labels[p.name] && { label: p.name, side: labels[p.name] }),
        tip: [p.name, times(p.ratio, l)],
      })),
    })),
    table: {
      head: [id ? 'Provinsi' : 'Province', id ? 'Wilayah' : 'Region', id ? 'UMP ÷ garis kemiskinan' : 'Minimum wage ÷ poverty line'],
      rows: [...ipm.provinces].sort((a, b) => b.ratio - a.ratio).map((p) => [p.name, name(p.region), times(p.ratio, l)]),
    },
  };
}

function ipmTrend(l: Locale): CaseChart {
  const id = l === 'id';
  const [y0, y1] = [4, 5.5];
  const first = ipm.median[0]!.year;
  const px = (year: number) => place(year, first, ipm.year);
  const py = (v: number) => place(v, y0, y1);
  const known = ipm.median.flatMap((m) => (m.ratio === null ? [] : [{ year: m.year, ratio: m.ratio }]));
  const peak = known.reduce((a, b) => (b.ratio > a.ratio ? b : a));
  const paths = known.slice(1).map((m, i) => {
    const before = known[i]!;
    return { d: `M${px(before.year)} ${100 - py(before.ratio)}L${px(m.year)} ${100 - py(m.ratio)}`, dashed: m.year - before.year > 1 };
  });
  const last = known.at(-1)!;
  return {
    kind: 'line',
    title: id ? `Sejak ${peak.year}, upah minimum kalah cepat dari garis kemiskinan` : `Since ${peak.year}, the minimum wage has lagged behind the poverty line`,
    note: id
      ? 'Median UMP dibagi garis kemiskinan di 34 provinsi. Sumbu mulai dari 4×. Data UMP 2017 tidak diterbitkan BPS.'
      : 'Median minimum wage divided by the poverty line, 34 provinces. The axis starts at 4×. BPS published no 2017 minimum wage.',
    summary: id
      ? `Diagram garis: ${times(known[0]!.ratio, l)} pada ${first}, puncak ${times(peak.ratio, l)} pada ${peak.year}, turun ke ${times(last.ratio, l)} pada ${last.year}.`
      : `Line chart: ${times(known[0]!.ratio, l)} in ${first}, a peak of ${times(peak.ratio, l)} in ${peak.year}, down to ${times(last.ratio, l)} in ${last.year}.`,
    source: ipmSource(),
    yName: id ? 'UMP ÷ garis kemiskinan' : 'Minimum wage ÷ poverty line',
    xTicks: ipm.median.filter((m) => (m.year - first) % 3 === 0).map((m) => ({ at: px(m.year), label: String(m.year) })),
    yTicks: [4, 4.5, 5, 5.5].map((v) => ({ at: py(v), label: times(v, l) })),
    paths,
    marks: known.map((m) => {
      const named = m.year === first || m === peak || m === last;
      return { x: px(m.year), y: py(m.ratio), hot: true, ...(named && { label: times(m.ratio, l), side: m === peak ? ('top' as const) : m.year === first ? ('bottom-start' as const) : ('bottom' as const) }), tip: [String(m.year), times(m.ratio, l)] };
    }),
    table: {
      head: id ? ['Tahun', 'Median rasio', 'Median IPM', 'Median kemiskinan'] : ['Year', 'Median ratio', 'Median HDI', 'Median poverty'],
      rows: ipm.median.map((m) => [
        String(m.year),
        m.ratio === null ? (id ? 'tidak ada data' : 'no data') : `${formatNumber(m.ratio, l, 2)}×`,
        formatNumber(m.hdi, l, 1),
        `${formatNumber(m.poverty, l, 1)}%`,
      ]),
    },
  };
}

function judolTests(l: Locale): CaseChart {
  const id = l === 'id';
  const models = id ? (['Model ringan', 'IndoBERT'] as const) : (['Light model', 'IndoBERT'] as const);
  const tests = (
    [
      ['random', 'Pembagian acak', 'Random split', 'cara uji yang biasa dipakai', 'the usual way to test'],
      ['video', 'Video baru', 'New videos', 'video yang belum pernah dilihat', 'videos never seen in training'],
      ['site', 'Situs baru', 'New sites', 'nama situs yang belum pernah dilihat', 'site names never seen in training'],
    ] as const
  ).map(([key, nameId, nameEn, hintId, hintEn]) => ({
    name: id ? nameId : nameEn,
    hint: id ? hintId : hintEn,
    light: judol.light.f1[key],
    bert: judol.indobert.f1[key],
  }));
  return {
    kind: 'bars',
    title: id ? 'Uji acak membuat kedua model tampak sama. Situs baru membongkar bedanya' : 'A random split makes the two models look equal. New sites tell them apart',
    note: id ? 'Skor F1 untuk promosi, rata-rata dari 5 lipatan.' : 'F1 score for promotions, averaged over 5 folds.',
    summary: `${id ? 'Diagram batang skor F1' : 'Bar chart of F1 scores'}: ${tests
      .map((x) => `${x.name} ${models[0]} ${percent(x.light, l)}, ${models[1]} ${percent(x.bert, l)}`)
      .join('; ')}.`,
    source: judolSource('hasil/ringkasan.csv'),
    legend: [models[0], models[1]],
    rows: tests.map((x) => ({
      name: x.name,
      hint: x.hint,
      bars: [
        { size: x.light * 100, hot: false, value: percent(x.light, l) },
        { size: x.bert * 100, hot: true, value: percent(x.bert, l) },
      ],
    })),
    table: {
      head: [id ? 'Ujian' : 'Test', ...models],
      rows: tests.map((x) => [x.name, percent(x.light, l), percent(x.bert, l)]),
    },
  };
}

function judolRecall(l: Locale): CaseChart {
  const id = l === 'id';
  const head = id ? ['Situs pernah dilihat', 'Situs baru'] : ['Sites seen in training', 'New sites'];
  const rows = [
    { name: id ? 'Model ringan' : 'Light model', hint: 'TF-IDF + Logistic Regression', ...judol.light },
    { name: 'IndoBERT', hint: id ? 'dilatih lanjut' : 'fine-tuned', ...judol.indobert },
  ];
  return {
    kind: 'bars',
    title: id ? 'Begitu nama situsnya baru, model ringan kehilangan lebih dari separuh tangkapannya' : 'Once the site name is new, the light model loses more than half of its catch',
    note: id ? 'Bagian promosi bernama situs yang tertangkap.' : 'Share of promotions naming a site that were caught.',
    summary: `${id ? 'Diagram batang promosi yang tertangkap' : 'Bar chart of promotions caught'}: ${rows
      .map((r) => `${r.name} ${percent(r.recallSeen, l)} ${id ? 'pada situs yang pernah dilihat dan' : 'on seen sites and'} ${percent(r.recallNew, l)} ${id ? 'pada situs baru' : 'on new sites'}`)
      .join('; ')}.`,
    source: judolSource('hasil/ringkasan.csv'),
    legend: [head[0]!, head[1]!],
    rows: rows.map((r) => ({
      name: r.name,
      hint: r.hint,
      bars: [
        { size: r.recallSeen * 100, hot: false, value: percent(r.recallSeen, l) },
        { size: r.recallNew * 100, hot: true, value: percent(r.recallNew, l) },
      ],
    })),
    table: {
      head: ['Model', ...head],
      rows: rows.map((r) => [r.name, percent(r.recallSeen, l), percent(r.recallNew, l)]),
    },
  };
}

function judolChat(l: Locale): CaseChart {
  const id = l === 'id';
  const { ordinary, promotions } = judol.chat;
  const head = id ? ['Obrolan biasa yang dituduh', 'Promosi yang tertangkap'] : ['Ordinary messages flagged', 'Promotions caught'];
  const rows = judol.indobert.otherSource
    .map((m) => ({ ...m, flaggedShare: m.flagged / ordinary, caughtShare: m.caught / promotions }))
    .sort((a, b) => a.flagged - b.flagged)
    .map((m, i) => ({ ...m, name: `IndoBERT ${i + 1}` }));
  const of = id ? 'dari' : 'of';
  return {
    kind: 'bars',
    title: id ? 'Lima model dengan pengaturan sama, hasilnya jauh berbeda di sumber lain' : 'Five models with the same settings behave very differently on another source',
    note: id
      ? `Diuji pada satu live chat: ${formatNumber(ordinary, l)} obrolan biasa dan ${promotions} promosi. Urut dari yang paling jarang menuduh.`
      : `Tested on one live chat: ${formatNumber(ordinary, l)} ordinary messages and ${promotions} promotions. Sorted from the fewest false flags.`,
    summary: `${id ? 'Diagram batang per model' : 'Bar chart by model'}: ${rows
      .map((r) => `${r.name} ${id ? 'menuduh' : 'flagged'} ${percent(r.flaggedShare, l)}, ${id ? 'menangkap' : 'caught'} ${percent(r.caughtShare, l)}`)
      .join('; ')}.`,
    source: judolSource('hasil/prediksi'),
    legend: [head[0]!, head[1]!],
    rows: rows.map((r) => ({
      name: r.name,
      bars: [
        { size: r.flaggedShare * 100, hot: false, value: percent(r.flaggedShare, l) },
        { size: r.caughtShare * 100, hot: true, value: percent(r.caughtShare, l) },
      ],
    })),
    table: {
      head: ['Model', ...head],
      rows: rows.map((r) => [r.name, `${r.flagged} ${of} ${formatNumber(ordinary, l)}`, `${r.caught} ${of} ${promotions}`]),
    },
  };
}

const CHARTS = {
  'olist-monthly': olistMonthly,
  'olist-repeat': olistRepeat,
  'olist-rating': olistRating,
  'olist-segments': olistSegments,
  'ipm-poverty': ipmPoverty,
  'ipm-wage': ipmWage,
  'ipm-trend': ipmTrend,
  'judol-tests': judolTests,
  'judol-recall': judolRecall,
  'judol-chat': judolChat,
} satisfies Record<string, (l: Locale) => CaseChart>;

export type ChartName = keyof typeof CHARTS;

export function caseChart(name: string, locale: Locale): CaseChart {
  if (!Object.hasOwn(CHARTS, name)) throw new Error(`Unknown case study chart: ${name}`);
  return CHARTS[name as ChartName](locale);
}

/** Split a rendered case study at its `<!-- chart: name -->` lines: text, chart name, text, ... */
export function splitCharts(html: string): { html: string; chart?: string }[] {
  const parts = html.split(/<!--\s*chart:\s*([\w-]+)\s*-->/);
  return parts.filter((_, i) => i % 2 === 0).map((text, i) => ({ html: text, chart: parts[i * 2 + 1] }));
}
