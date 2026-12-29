import data from '../data/olist-explorer.json';
import { formatNumber, percent } from './format';
import type { Locale } from './i18n';

export const YEARS = ['All', '2017', '2018'] as const;
export const METRICS = ['revenue', 'orders'] as const;
export const GROUPS = ['category', 'state'] as const;
export type Year = (typeof YEARS)[number];
export type Metric = (typeof METRICS)[number];
export type Group = (typeof GROUPS)[number];

type Pair = [id: string, en: string];
const pick = (pair: Pair, l: Locale) => pair[l === 'id' ? 0 : 1];

// Spelled out, not taken from Intl: the server and the visitor's browser must print the same text.
const MONTHS: Pair[] = [
  ['Januari', 'January'],
  ['Februari', 'February'],
  ['Maret', 'March'],
  ['April', 'April'],
  ['Mei', 'May'],
  ['Juni', 'June'],
  ['Juli', 'July'],
  ['Agustus', 'August'],
  ['September', 'September'],
  ['Oktober', 'October'],
  ['November', 'November'],
  ['Desember', 'December'],
];
const CATEGORIES: Record<string, Pair> = {
  health_beauty: ['Kesehatan & kecantikan', 'Health & beauty'],
  watches_gifts: ['Jam tangan & hadiah', 'Watches & gifts'],
  bed_bath_table: ['Perlengkapan tidur, mandi & meja', 'Bed, bath & table'],
  sports_leisure: ['Olahraga & rekreasi', 'Sports & leisure'],
  computers_accessories: ['Aksesori komputer', 'Computer accessories'],
  furniture_decor: ['Furnitur & dekorasi', 'Furniture & decor'],
  housewares: ['Peralatan rumah tangga', 'Housewares'],
  cool_stuff: ['Barang unik (cool stuff)', 'Cool stuff'],
  auto: ['Otomotif', 'Auto'],
  toys: ['Mainan', 'Toys'],
  telephony: ['Telepon', 'Telephony'],
};
const STATES: Record<string, string> = {
  SP: 'São Paulo',
  RJ: 'Rio de Janeiro',
  MG: 'Minas Gerais',
  RS: 'Rio Grande do Sul',
  PR: 'Paraná',
  SC: 'Santa Catarina',
  BA: 'Bahia',
  DF: 'Distrito Federal',
  GO: 'Goiás',
  ES: 'Espírito Santo',
};
const DELAYS: Pair[] = [
  ['Tepat waktu', 'On time'],
  ['Terlambat 1–3 hari', '1–3 days late'],
  ['Terlambat 4–7 hari', '4–7 days late'],
  ['Terlambat 8–14 hari', '8–14 days late'],
  ['Terlambat 15+ hari', '15+ days late'],
];

/** The same top value for every year, so that switching years keeps the columns comparable. */
const SCALE: Record<Metric, { max: number; step: number }> = {
  revenue: { max: 1_000_000, step: 250_000 },
  orders: { max: 8000, step: 2000 },
};

export function money(v: number, l: Locale): string {
  if (v >= 1e6) return `R$ ${formatNumber(v / 1e6, l, 2)}${l === 'id' ? ' jt' : 'M'}`;
  if (v >= 1e3) return `R$ ${formatNumber(v / 1e3, l)}${l === 'id' ? ' rb' : 'K'}`;
  return `R$ ${formatNumber(v, l)}`;
}
const show = (v: number, metric: Metric, l: Locale) => (metric === 'revenue' ? money(v, l) : formatNumber(v, l));

/** Axis labels are short; only the top one names the currency. */
function tick(v: number, metric: Metric, l: Locale): string {
  if (metric === 'orders' || v === 0) return formatNumber(v, l);
  return v < 1e6 ? money(v, l).replace('R$ ', '') : `R$ ${v / 1e6}${l === 'id' ? ' jt' : 'M'}`;
}

function groupName(group: Group, name: string, l: Locale): string {
  const label = group === 'state' ? STATES[name] : CATEGORIES[name] && pick(CATEGORIES[name], l);
  if (!label) throw new Error(`No label for Olist ${group} "${name}"`);
  return label;
}

const source = (file: string) => `https://github.com/alfadiazzz/olist-ecommerce-analytics/blob/${data.commit}/app/data/${file}.parquet`;

export function explore(year: Year, metric: Metric, group: Group, l: Locale) {
  const id = l === 'id';
  const now = data.years[year];
  const orders = (v: number) => `${formatNumber(v, l)} ${id ? 'pesanan' : 'orders'}`;
  const metricName = metric === 'revenue' ? (id ? 'Pendapatan' : 'Revenue') : id ? 'Pesanan' : 'Orders';
  const groupTitle = group === 'category' ? (id ? 'Kategori' : 'Category') : id ? 'Negara bagian' : 'State';
  const period = year === 'All' ? (id ? 'Jan 2017 – Agu 2018' : 'Jan 2017 – Aug 2018') : year === '2018' ? (id ? 'Jan – Agu 2018' : 'Jan – Aug 2018') : '2017';

  const months = data.monthly.filter((m) => year === 'All' || m.month.startsWith(year));
  const peak = months.reduce((a, b) => (b[metric] > a[metric] ? b : a));
  const { max, step } = SCALE[metric];
  const columns = months.map((m) => {
    const [y, n] = m.month.split('-').map(Number) as [number, number];
    const name = pick(MONTHS[n - 1]!, l);
    const axis = year === 'All' ? n === 1 && `${name.slice(0, 3)} ${y}` : n % 3 === 1 && name.slice(0, 3);
    return {
      key: m.month,
      name: `${name} ${y}`,
      size: (m[metric] / max) * 100,
      hot: m === peak,
      label: m === peak ? show(m[metric], metric, l) : undefined,
      axis: axis || undefined,
      value: `${money(m.revenue, l)} · ${orders(m.orders)}`,
      row: [`${name} ${y}`, formatNumber(m.revenue, l), formatNumber(m.orders, l), formatNumber(m.revenue / m.orders, l)],
    };
  });

  const rows = now[group][metric].map((r, i, all) => ({
    key: r.name,
    name: groupName(group, r.name, l),
    size: (r[metric] / all[0]![metric]) * 100,
    hot: i === 0,
    value: show(r[metric], metric, l),
    share: percent(r[metric] / now[metric], l),
    row: [groupName(group, r.name, l), formatNumber(r.revenue, l), formatNumber(r.orders, l), percent(r[metric] / now[metric], l)],
  }));

  const ratings = now.ratings.map((r, i) => ({
    key: String(i),
    name: pick(DELAYS[i]!, l),
    size: (r.rating / 5) * 100,
    hot: i > 0,
    value: formatNumber(r.rating, l, 2),
    hint: orders(r.orders),
    row: [pick(DELAYS[i]!, l), formatNumber(r.rating, l, 2), formatNumber(r.orders, l)],
  }));

  return {
    period,
    kpis: [
      { label: id ? 'Pendapatan' : 'Revenue', value: money(now.revenue, l) },
      { label: id ? 'Pesanan terkirim' : 'Delivered orders', value: formatNumber(now.orders, l) },
      { label: id ? 'Rata-rata per pesanan' : 'Average per order', value: money(now.revenue / now.orders, l) },
      { label: id ? 'Pelanggan memesan 2+ kali' : 'Customers with 2+ orders', value: percent(now.repeatRate, l) },
      { label: id ? 'Pesanan terlambat' : 'Late orders', value: percent(now.lateRate, l) },
      { label: id ? 'Rata-rata rating' : 'Average rating', value: formatNumber(now.rating, l, 2) },
    ],
    kpiNote:
      year === 'All'
        ? undefined
        : id
          ? `Pembelian ulang dihitung di dalam ${period} saja, jadi angkanya lebih rendah daripada seluruh periode.`
          : `Repeat purchases are counted within ${period} only, so the figure is lower than for the full period.`,
    monthly: {
      title: id ? `${metricName} per bulan` : `${metricName} by month`,
      note: id ? `${period}. Bulan tertinggi disorot.` : `${period}. The highest month is highlighted.`,
      summary: id
        ? `Diagram kolom ${metricName.toLowerCase()} per bulan, ${period}. Tertinggi ${show(peak[metric], metric, l)} pada ${columns.find((c) => c.hot)!.name}.`
        : `Column chart of ${metricName.toLowerCase()} by month, ${period}. The highest is ${show(peak[metric], metric, l)} in ${columns.find((c) => c.hot)!.name}.`,
      ticks: Array.from({ length: max / step + 1 }, (_, i) => ({ at: ((i * step) / max) * 100, label: tick(i * step, metric, l) })),
      columns,
      source: source('sales_monthly'),
      head: id ? ['Bulan', 'Pendapatan (R$)', 'Pesanan', 'R$ per pesanan'] : ['Month', 'Revenue (R$)', 'Orders', 'R$ per order'],
    },
    breakdown: {
      title: id ? `${metricName} per ${groupTitle.toLowerCase()}` : `${metricName} by ${groupTitle.toLowerCase()}`,
      note:
        (id
          ? `8 teratas dari ${now[group].count}, dengan porsinya dari seluruh ${metricName.toLowerCase()}.`
          : `Top 8 of ${now[group].count}, with their share of all ${metricName.toLowerCase()}.`) +
        (group === 'category' && metric === 'orders'
          ? id
            ? ' Pesanan berisi beberapa kategori dihitung di tiap kategorinya.'
            : ' An order with several categories counts in each of them.'
          : ''),
      summary: `${id ? 'Diagram batang' : 'Bar chart'}, ${period}: ${rows.map((r) => `${r.name} ${r.value} (${r.share})`).join('; ')}.`,
      rows,
      source: source(group === 'category' ? 'sales_by_category' : 'sales_by_state'),
      head: [groupTitle, id ? 'Pendapatan (R$)' : 'Revenue (R$)', id ? 'Pesanan' : 'Orders', id ? 'Porsi' : 'Share'],
    },
    ratings: {
      title: id ? 'Rating menurut keterlambatan' : 'Rating by delivery delay',
      note: id ? `Rata-rata rating ulasan, skala 1 sampai 5, ${period}.` : `Average review score on a 1 to 5 scale, ${period}.`,
      summary: `${id ? 'Diagram batang rata-rata rating' : 'Bar chart of average rating'}, ${period}: ${ratings.map((r) => `${r.name} ${r.value}`).join('; ')}.`,
      rows: ratings,
      source: source('delivery_vs_rating'),
      head: id ? ['Pengiriman', 'Rata-rata rating', 'Pesanan'] : ['Delivery', 'Average rating', 'Orders'],
    },
  };
}
