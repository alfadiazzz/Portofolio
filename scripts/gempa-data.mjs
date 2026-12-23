// Freezes the USGS catalogue into public/gempa/quakes.json.
// Usage: node scripts/gempa-data.mjs [saved-response.geojson]
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const UNTIL = '2026-12-23';
const STORY_MIN = 6.7;
const CLOUD_LIMIT = 4000;
const OUT = new URL('../public/gempa/quakes.json', import.meta.url);

async function fetchFeatures(minMagnitude) {
  const url = new URL('https://earthquake.usgs.gov/fdsnws/event/1/query');
  url.search = new URLSearchParams({
    format: 'geojson',
    starttime: '1970-01-01',
    endtime: UNTIL,
    minlongitude: '94',
    maxlongitude: '141.1',
    minlatitude: '-11.5',
    maxlatitude: '6.5',
    minmagnitude: String(minMagnitude),
    orderby: 'time-asc',
  }).toString();
  const res = await fetch(url);
  if (res.status !== 200) throw new Error(`USGS responded ${res.status}`);
  return (await res.json()).features;
}

const local = process.argv[2];
const load = local
  ? async (min) => JSON.parse(await readFile(local, 'utf8')).features.filter((f) => f.properties.mag >= min)
  : fetchFeatures;

let cloudMin = 5.5;
let features = await load(cloudMin);
if (features.length > CLOUD_LIMIT) {
  cloudMin = 6;
  features = await load(cloudMin);
}
features.sort((a, b) => a.properties.time - b.properties.time);

const round2 = (n) => Math.round(n * 100) / 100;
const story = [];
const cloud = [];
for (const { properties: p, geometry } of features) {
  const [lon, lat, depth] = geometry.coordinates;
  const row = [Math.floor(p.time / 3_600_000), round2(lon), round2(lat), round2(p.mag), Math.round(depth)];
  if (p.mag >= STORY_MIN) story.push(p.place ? [...row, p.place] : row);
  else cloud.push(row);
}

// An empty answer means the query went wrong; keep the good file.
if (!story.length) throw new Error('no earthquakes in the response, quakes.json left as it was');

await mkdir(new URL('.', OUT), { recursive: true });
await writeFile(OUT, JSON.stringify({ until: UNTIL, cloudMin, story, cloud }));
console.log(`story ${story.length}, cloud ${cloud.length}, min ${cloudMin}`);
