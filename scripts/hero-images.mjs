#!/usr/bin/env node
/**
 * Responsive hero images. The owner only replaces public/hero/photo.png and public/hero/alt.png;
 * this script (run before `astro build` and `astro dev`) turns each into AVIF and WebP copies at
 * 480 and 800 px wide in public/hero/generated/ (gitignored). Each copy is kept under a byte
 * budget by stepping the quality down. Outputs are reused while the source PNG is unchanged.
 * The PNGs stay the final fallback: the hero only lists a generated file in its <picture> when
 * it exists (src/components/hero/assets.ts), so a failed or skipped run never breaks the page.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC_DIR = join(ROOT, 'public/hero');
const OUT_DIR = join(SRC_DIR, 'generated');
const MANIFEST = join(OUT_DIR, 'manifest.json');

// Keep in sync with src/components/hero/assets.ts.
const NAMES = ['photo', 'alt', 'photo-light'];
const WIDTHS = [480, 800];
const BUDGET = 70_000; // bytes per file
/** Quality ladders, best first: the first step that fits the budget wins. */
const FORMATS = {
  avif: { ladder: [60, 55, 50, 45, 40, 35], opts: (q) => ({ quality: q, effort: 4 }) },
  // WebP's alpha plane is a large share of a cut-out photo: lower its quality alongside
  webp: {
    ladder: [80, 74, 68, 62, 56, 50, 44, 38],
    opts: (q) => ({ quality: q, alphaQuality: q >= 74 ? 90 : Math.max(30, q - 6), effort: 6, smartSubsample: true }),
  },
};
/** Bump when the encoding settings change, so cached outputs are regenerated. */
const SETTINGS = 'v2';

const kb = (n) => `${(n / 1024).toFixed(1)} KB`;

async function encode(sharp, input, width, format) {
  const { ladder, opts } = FORMATS[format];
  let buf;
  let quality;
  for (quality of ladder) {
    buf = await sharp(input).resize({ width, withoutEnlargement: true })[format](opts(quality)).toBuffer();
    if (buf.length <= BUDGET) break;
  }
  return { buf, quality };
}

export async function generateHeroImages({ log = console.log } = {}) {
  let sharp;
  try {
    sharp = (await import('sharp')).default;
  } catch {
    log('[hero-images] sharp is not installed: skipped (the PNGs are served as they are).');
    return;
  }
  mkdirSync(OUT_DIR, { recursive: true });
  let manifest = {};
  try {
    manifest = JSON.parse(readFileSync(MANIFEST, 'utf8'));
  } catch {}

  for (const name of NAMES) {
    const src = join(SRC_DIR, `${name}.png`);
    if (!existsSync(src)) {
      log(`[hero-images] ${name}.png not found: skipped.`);
      continue;
    }
    const input = readFileSync(src);
    const hash = createHash('sha1').update(input).update(SETTINGS).digest('hex');
    const files = WIDTHS.flatMap((w) => Object.keys(FORMATS).map((f) => `${name}-${w}.${f}`));
    if (manifest[name] === hash && files.every((f) => existsSync(join(OUT_DIR, f)))) continue;
    const t0 = Date.now();
    const report = [];
    // stale copies of an older PNG must never be served
    for (const f of files) rmSync(join(OUT_DIR, f), { force: true });
    delete manifest[name];
    try {
      for (const w of WIDTHS)
        for (const format of Object.keys(FORMATS)) {
          const { buf, quality } = await encode(sharp, input, w, format);
          writeFileSync(join(OUT_DIR, `${name}-${w}.${format}`), buf);
          const over = buf.length > BUDGET ? ' (over budget at the lowest quality)' : '';
          report.push(`${w}.${format} q${quality} ${kb(buf.length)}${over}`);
        }
    } catch (e) {
      for (const f of files) rmSync(join(OUT_DIR, f), { force: true });
      log(`[hero-images] ${name}: failed, serving the PNG only: ${e}`);
      continue;
    }
    manifest[name] = hash;
    log(`[hero-images] ${name}: ${report.join(', ')} (${Date.now() - t0} ms)`);
  }
  writeFileSync(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  generateHeroImages().catch((e) => {
    // Never fail the build over an optimisation: the PNG fallback still works.
    console.warn('[hero-images] failed, serving the PNGs only:', e);
  });
}
