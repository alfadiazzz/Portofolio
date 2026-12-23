// Draws the map mask public/gempa/land.webp from Natural Earth 1:10m country shapes.
// Red = Indonesia, green = other countries, blue = Indonesia's outline.
// Usage: node scripts/gempa-land.mjs
import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { feature } from 'topojson-client';

const WEST = 88;
const NORTH = 12;
const DEGREES = [60, 28];
const SIZE = [2048, 956];
const INDONESIA = '360';
const OUTLINE = 1.6;
const OUT = new URL('../public/gempa/land.webp', import.meta.url);

const world = JSON.parse(await readFile(new URL('../node_modules/world-atlas/countries-10m.json', import.meta.url), 'utf8'));
const countries = feature(world, world.objects.countries).features;

const point = ([lon, lat]) =>
  `${(((lon - WEST) / DEGREES[0]) * SIZE[0]).toFixed(2)} ${(((NORTH - lat) / DEGREES[1]) * SIZE[1]).toFixed(2)}`;
const path = ({ geometry: { type, coordinates } }) =>
  (type === 'Polygon' ? [coordinates] : coordinates).flat().map((ring) => `M${ring.map(point).join('L')}Z`).join('');

// Each channel is drawn on its own in grey, so the outline does not cut into the fill.
const channel = (body) =>
  sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE[0]}" height="${SIZE[1]}"><rect width="100%" height="100%"/>${body}</svg>`,
    ),
  )
    .toColourspace('b-w')
    .raw()
    .toBuffer();

const indonesia = path(countries.find((c) => c.id === INDONESIA));
const others = countries.filter((c) => c.id !== INDONESIA).map(path).join('');
const planes = await Promise.all([
  channel(`<path d="${indonesia}" fill="#fff" fill-rule="evenodd"/>`),
  channel(`<path d="${others}" fill="#fff" fill-rule="evenodd"/>`),
  channel(`<path d="${indonesia}" fill="none" stroke="#fff" stroke-width="${OUTLINE}" stroke-linejoin="round"/>`),
]);

// Lossy WebP smears the channels into each other, so this is lossless, and small because edges
// keep only a few shades: many for Indonesia, whose coast is seen up close, two for the dim neighbours.
const SHADES = [8, 2, 4];
const pixels = Buffer.alloc(SIZE[0] * SIZE[1] * 3);
planes.forEach((plane, c) => {
  const top = SHADES[c] - 1;
  for (let i = 0; i < plane.length; i++) pixels[i * 3 + c] = Math.round((Math.round((plane[i] / 255) * top) / top) * 255);
});

await sharp(pixels, { raw: { width: SIZE[0], height: SIZE[1], channels: 3 } })
  .webp({ lossless: true, effort: 6 })
  .toFile(fileURLToPath(OUT));
console.log(`land.webp: ${(await stat(OUT)).size} bytes`);
