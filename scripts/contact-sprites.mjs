/**
 * Packs the Blender frames of the Contact scene into sprite sheets (public/contact/*.webp).
 *   node scripts/contact-sprites.mjs FRAMES_DIR   (frames come from scripts/blender/contact.py)
 * One column per sheet, so neighbouring frames never bleed in from the side (the spin frames have clear
 * margins, so they may use four: a taller sheet would pass WebP's 16383 px); the last two rows of a frame stay
 * empty, or the forearm would show as a thin line above the next frame.
 */
import sharp from 'sharp';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2];
/** part → frame count, widths, and the slice of the frame height to keep (spin has no open flap: 20 of 30 cm) */
const PARTS = {
  hand: { frames: 20, widths: { '': 1000, '-sm': 560 }, flop: true },
  spin: { frames: 88, cols: 4, widths: { '': 480, '-sm': 320 }, crop: [10 / 30, 20 / 30] },
  flap: { frames: 10, widths: { '': 560, '-sm': 320 } },
  pocket: { frames: 1, widths: { '': 560, '-sm': 320 } },
};
for (const [part, { frames, cols = 1, widths, flop = false, crop = [0, 1] }] of Object.entries(PARTS)) {
  const files = readdirSync(dir).filter((f) => new RegExp(`^${part}-\\d+\\.png$`).test(f)).sort();
  if (files.length !== frames) throw new Error(`${part}: expected ${frames} frames, got ${files.length}`);
  const rows = frames / cols;
  const { width: w, height: h } = await sharp(join(dir, files[0])).metadata();
  const [top, ch] = crop.map((c) => Math.round(c * h));
  for (const [suffix, cw] of Object.entries(widths)) {
    const rh = Math.round((cw * ch) / w);
    const cells = await Promise.all(
      files.map((f) => sharp(join(dir, f)).extract({ left: 0, top, width: w, height: ch }).flop(flop).resize(cw, rh - 2, { fit: 'fill' }).png().toBuffer()),
    );
    const out = `public/contact/${part === 'hand' ? 'hand' : `envelope-${part}`}${suffix}.webp`;
    const info = await sharp({ create: { width: cw * cols, height: rh * rows, channels: 4, background: '#0000' } })
      .composite(cells.map((input, i) => ({ input, left: Math.floor(i / rows) * cw, top: (i % rows) * rh })))
      .webp({ quality: 78, alphaQuality: 85, effort: 6 })
      .toFile(out);
    console.log(out, `${(info.size / 1024).toFixed(0)} KB`, `cell ${cw}x${rh}`);
  }
}
