#!/usr/bin/env node
/**
 * Builds public/intro/strip.webp: the ten small pictures that unroll beside the portrait in the
 * intro, side by side in one sheet (one request). Run by hand after changing a picture below:
 *   npm run intro-strip
 * `cx`, `cy` are the crop's centre and `h` its height, as fractions of the source picture.
 * Cell size and count are read by src/components/intro/timeline.ts: keep them in sync.
 */
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const PUBLIC = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');
const CELL = { w: 280, h: 350 };
const WHITE = '#ffffff';

/** Left to right on screen; the portrait sits between the fifth and the sixth. */
const PICTURES = [
  { file: 'projects/olist-dashboard.png', cx: 0.52, cy: 0.62, h: 0.6 },
  { file: 'projects/gempa-card.webp', cx: 0.66, cy: 0.45, h: 0.8 },
  { file: 'projects/logikaku.png', cx: 0.5, cy: 0.36, h: 0.72 },
  { file: 'about/card.jpg', cx: 0.55, cy: 0.42, h: 0.72 },
  { file: 'projects/eda-peta-rasio-ump.png', cx: 0.5, cy: 0.5, h: 0.42 },
  { file: 'projects/kantor-ai.png', cx: 0.5, cy: 0.47, h: 0.62 },
  { file: 'hero/alt.png', cx: 0.47, cy: 0.36, h: 0.7, bg: '#1c1e22' },
  { file: 'projects/eda-ipm-vs-miskin.png', cx: 0.45, cy: 0.56, h: 0.4 },
  // the last of the hand's 20 stacked frames
  { file: 'contact/hand.webp', frame: [19, 20], cx: 0.49, cy: 0.5, h: 1, bg: '#10141a' },
  { file: 'certificates/idea-ai-generative-ai-thumb.webp', cx: 0.5, cy: 0.36, h: 0.72 },
];

async function cell({ file, frame, cx, cy, h, bg = WHITE }) {
  let img = sharp(join(PUBLIC, file), { limitInputPixels: false });
  let { width, height } = await img.metadata();
  if (frame) {
    const [i, n] = frame;
    height = Math.floor(height / n);
    img = sharp(await img.extract({ left: 0, top: i * height, width, height }).png().toBuffer());
  }
  const ch = Math.floor(h * height);
  const cw = Math.min(width, Math.floor((ch * CELL.w) / CELL.h));
  const clamp = (v, max) => Math.round(Math.min(Math.max(v, 0), max));
  return img
    .extract({ left: clamp(cx * width - cw / 2, width - cw), top: clamp(cy * height - ch / 2, height - ch), width: cw, height: ch })
    .flatten({ background: bg })
    .resize(CELL.w, CELL.h, { fit: 'cover' })
    .png()
    .toBuffer();
}

const cells = await Promise.all(PICTURES.map(cell));
mkdirSync(join(PUBLIC, 'intro'), { recursive: true });
const out = await sharp({ create: { width: CELL.w * cells.length, height: CELL.h, channels: 3, background: WHITE } })
  .composite(cells.map((input, i) => ({ input, left: i * CELL.w, top: 0 })))
  .webp({ quality: 74, effort: 6 })
  .toFile(join(PUBLIC, 'intro/strip.webp'));
console.log(`[intro-strip] ${cells.length} pictures, ${(out.size / 1024).toFixed(0)} KB`);
