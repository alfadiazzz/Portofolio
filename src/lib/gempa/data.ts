/** `t` is UTC milliseconds, `d` is depth in km. */
export type Quake = { t: number; lon: number; lat: number; m: number; d: number; place?: string };

/** As stored: `t` is whole hours since the Unix epoch (UTC, rounded down) to keep the file small. */
export type Row = [t: number, lon: number, lat: number, m: number, d: number, place?: string];

/** `cloud` holds only the quakes that are not already in `story`; both are in time order. */
export type QuakeFile = { until: string; cloudMin: number; story: Row[]; cloud: Row[] };

const HOUR = 3_600_000;

const toQuake = ([t, lon, lat, m, d, place]: Row): Quake => ({
  t: t * HOUR,
  lon,
  lat,
  m,
  d,
  ...(place ? { place } : {}),
});

export function parseQuakes(f: QuakeFile): { story: Quake[]; cloud: Quake[] } {
  return { story: f.story.map(toQuake), cloud: f.cloud.map(toQuake) };
}

/** Decimal UTC year: the middle of 2004 is 2004.5. */
export function yearOf(t: number): number {
  const year = new Date(t).getUTCFullYear();
  const start = Date.UTC(year, 0);
  return year + (t - start) / (Date.UTC(year + 1, 0) - start);
}

/** Relative seismic energy; only ratios between quakes are meaningful. */
export const energy = (m: number): number => 10 ** (1.5 * m);

export function storyStats(story: Quake[]): { count: number; topShare: number; first: Quake; top: Quake; deepest: Quake } {
  const top = story.reduce((a, b) => (b.m > a.m ? b : a));
  const deepest = story.reduce((a, b) => (b.d > a.d ? b : a));
  const total = story.reduce((sum, q) => sum + energy(q.m), 0);
  return { count: story.length, topShare: energy(top.m) / total, first: story[0], top, deepest };
}

// USGS titles the best-known events "<year> ... Earthquake" instead of giving a place.
const NAMED: Record<number, string> = {
  1972: 'Mindanao',
  1977: 'Sumba',
  1996: 'Biak',
  2004: 'Aceh',
  2005: 'Nias',
  2007: 'Bengkulu',
};

export function placeName(usgs: string, t: number): string {
  const named = usgs.endsWith('Earthquake') ? NAMED[new Date(t).getUTCFullYear()] : undefined;
  return named ?? usgs.replace(/^\d+ km [NSEW]+ of /, '').replace(/, Indonesia$/, '');
}
