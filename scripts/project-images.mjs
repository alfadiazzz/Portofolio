#!/usr/bin/env node
/**
 * Responsive project pictures. The owner only adds public/projects/<name>.(png|webp|jpg); this script
 * (run before `astro build` and `astro dev`) makes WebP copies at the widths below in
 * public/projects/generated/ (gitignored). The page lists them in `srcset` next to the original
 * (src/lib/project-image.ts), so a failed or skipped run only means the original is served.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, parse } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'public/projects');
const OUT_DIR = join(SRC_DIR, 'generated');
const MANIFEST = join(OUT_DIR, 'manifest.json');
// 1140: a card on the widest 3x phones
const WIDTHS = [320, 640, 1140, 1600];
/** Bump when the settings change, so cached copies are made again. */
const SETTINGS = 'v3';

export async function generateProjectImages({ log = console.log } = {}) {
  let sharp;
  try {
    sharp = (await import('sharp')).default;
  } catch {
    log('[project-images] sharp is not installed: skipped (the originals are served).');
    return;
  }
  mkdirSync(OUT_DIR, { recursive: true });
  let old = {};
  try {
    old = JSON.parse(readFileSync(MANIFEST, 'utf8'));
  } catch {}
  /** file name -> { hash, width, widths }: its own width and the copies made, read by src/lib/project-image.ts. */
  const manifest = {};
  const pictures = readdirSync(SRC_DIR).filter((f) => /\.(png|webp|jpe?g)$/.test(f));

  await Promise.all(
    pictures.map(async (file) => {
      const input = readFileSync(join(SRC_DIR, file));
      const hash = createHash('sha1').update(input).update(SETTINGS).digest('hex');
      const out = (w) => join(OUT_DIR, `${parse(file).name}-${w}.webp`);
      if (old[file]?.hash === hash && old[file].widths.every((w) => existsSync(out(w)))) {
        manifest[file] = old[file];
        return;
      }
      try {
        const { width } = await sharp(input).metadata();
        // never enlarged: a picture narrower than a step gets a copy at its own width instead
        const steps = [...new Set(WIDTHS.map((w) => (w > width * 0.95 ? width : w)))];
        const widths = [];
        for (const w of steps) {
          rmSync(out(w), { force: true });
          const copy = await sharp(input).resize({ width: w }).webp({ quality: 86, effort: 6, smartSubsample: true }).toBuffer();
          // a copy that is no lighter than the original is no use: the original takes that place
          if (copy.length >= input.length) continue;
          writeFileSync(out(w), copy);
          widths.push(w);
        }
        manifest[file] = { hash, width, widths };
        log(`[project-images] ${file}: ${widths.join(', ')}`);
      } catch (e) {
        for (const w of WIDTHS) rmSync(out(w), { force: true });
        log(`[project-images] ${file}: failed, serving the original: ${e}`);
      }
    }),
  );
  writeFileSync(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  generateProjectImages().catch((e) => {
    // Never fail the build over an optimisation: the originals still work.
    console.warn('[project-images] failed, serving the originals only:', e);
  });
}
