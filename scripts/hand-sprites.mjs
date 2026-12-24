/**
 * Packs the Blender frames of the Contact hands into sprite sheets (public/contact/hand-*.webp).
 *   node scripts/hand-sprites.mjs FRAMES_DIR   (frames come from scripts/blender/hands.py)
 * Prints the cell ratio and the fingertip height that contact.css needs.
 */
import sharp from 'sharp';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2];
for (const who of ['human', 'robot']) {
  const files = readdirSync(dir).filter((f) => f.startsWith(`${who}-`) && f.endsWith('.png')).sort();
  if (files.length !== 20) throw new Error(`${who}: expected 20 frames, got ${files.length}`);
  const raw = await Promise.all(files.map((f) => sharp(join(dir, f)).ensureAlpha().raw().toBuffer({ resolveWithObject: true })));
  const { width: w, height: h } = raw[0].info;
  // one vertical crop for every frame, so the arm does not jump
  let top = h;
  let bottom = 0;
  let tip = { x: 0, y: 0 };
  raw.forEach(({ data }, n) => {
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        if (data[(y * w + x) * 4 + 3] > 12) {
          top = Math.min(top, y);
          bottom = Math.max(bottom, y);
          if (x === w - 1) throw new Error(`${files[n]}: fingertips are cut off by the frame`);
          if (n === raw.length - 1 && x > tip.x) tip = { x, y };
        }
  });
  top = Math.max(0, top - 4);
  const ch = Math.min(h, bottom + 5) - top;
  for (const [suffix, cw] of [['', 1000], ['-sm', 480]]) {
    const rh = Math.round((ch * cw) / w);
    const cells = await Promise.all(
      files.map((f) => sharp(join(dir, f)).extract({ left: 0, top, width: w, height: ch }).flop(who === 'robot').resize(cw, rh, { fit: 'fill' }).png().toBuffer()),
    );
    const sheet = sharp({ create: { width: cw, height: rh * files.length, channels: 4, background: '#0000' } });
    const out = `public/contact/hand-${who}${suffix}.webp`;
    const info = await sheet
      .composite(cells.map((input, i) => ({ input, left: 0, top: i * rh })))
      .webp({ quality: 74, alphaQuality: 80, effort: 6 })
      .toFile(out);
    console.log(out, `${(info.size / 1024).toFixed(0)} KB`, `cell ${cw}x${rh}`, `tip x ${((tip.x / w) * 100).toFixed(1)}% y ${(((tip.y - top) / ch) * 100).toFixed(1)}%`);
  }
}
