// Photographs the built page: each scene into public/gempa/still-*.webp, for visitors who see no animation,
// and the tilted map into public/projects/: gempa.png for the case study and link previews, and a light
// gempa-card.webp for the project card.
// Usage: npm run build && node scripts/gempa-stills.mjs && npm run build
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { stat } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const PORT = 4329;
const SCENES = ['hero', 'aceh', 'map', 'tilt', 'dive'];
const SIZES = [
  { width: 1440, height: 900, scenes: SCENES, file: (id) => `public/gempa/still-${id}.webp` },
  { width: 390, height: 844, scenes: SCENES, file: (id) => `public/gempa/still-${id}-phone.webp` },
  { width: 1600, height: 1000, scenes: ['tilt'], file: () => 'public/projects/gempa.png' },
];
const CARD = 'public/projects/gempa-card.webp';
const MAX_BYTES = { webp: 180_000, png: 900_000, card: 90_000 };

async function check(file, most) {
  const { size } = await stat(file);
  console.log(file, size);
  if (size > most) throw new Error(`${file} is over ${most} bytes`);
}

const sandboxChromium = '/opt/pw-browsers/chromium';
const executablePath = process.env.PW_CHROMIUM_PATH ?? (existsSync(sandboxChromium) ? sandboxChromium : undefined);
const url = `http://127.0.0.1:${PORT}/gempa/`;

const server = spawn('node_modules/.bin/astro', ['preview', '--port', String(PORT), '--host', '127.0.0.1'], { stdio: 'ignore' });
let browser;
try {
  for (let tries = 0; ; tries++) {
    if (await fetch(url).then((r) => r.ok, () => false)) break;
    if (tries > 50) throw new Error('preview did not start; run `npm run build` first');
    await new Promise((r) => setTimeout(r, 200));
  }
  browser = await chromium.launch({ executablePath });
  for (const { width, height, scenes, file: fileOf } of SIZES) {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.goto(url);
    await page.addStyleTag({ content: 'html { scrollbar-width: none } .g-inner { visibility: hidden !important }' });
    await page.locator('main.gempa[data-gempa-state="live"]').waitFor({ timeout: 60_000 });
    for (const id of scenes) {
      await page.locator(`[data-scene="${id}"]`).evaluate((s) => scrollTo(0, s.offsetTop + s.offsetHeight - innerHeight));
      await page.locator(`main[data-gempa-scene="${id}"]`).waitFor({ timeout: 30_000 });
      // Lets the arrival fade and the first tremor of the title settle.
      await page.waitForTimeout(2500);
      const file = fileOf(id);
      const type = file.split('.').pop();
      const picture = await page.screenshot();
      const shot = sharp(picture);
      await (type === 'png' ? shot.png({ palette: true, colours: 128, effort: 10 }) : shot.webp({ quality: 70 })).toFile(file);
      await check(file, MAX_BYTES[type]);
      if (type !== 'png') continue;
      // The card is drawn at up to half this width, so it stays full size for dense screens.
      await sharp(picture).webp({ quality: 55 }).toFile(CARD);
      await check(CARD, MAX_BYTES.card);
    }
    await page.close();
  }
} finally {
  await browser?.close();
  server.kill();
}
