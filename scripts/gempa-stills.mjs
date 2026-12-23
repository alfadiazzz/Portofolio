// Photographs each scene of the built page into public/gempa/still-*.webp, for visitors who see no animation.
// Usage: npm run build && node scripts/gempa-stills.mjs && npm run build
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { stat } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const PORT = 4329;
const SCENES = ['hero', 'aceh', 'map', 'tilt', 'dive'];
const SIZES = [
  { suffix: '', width: 1440, height: 900 },
  { suffix: '-phone', width: 390, height: 844 },
];
const MAX_BYTES = 180_000;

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
  for (const { suffix, width, height } of SIZES) {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.goto(url);
    await page.addStyleTag({ content: 'html { scrollbar-width: none } .g-inner { visibility: hidden !important }' });
    await page.locator('main.gempa[data-gempa-state="live"]').waitFor({ timeout: 60_000 });
    for (const id of SCENES) {
      await page.locator(`[data-scene="${id}"]`).evaluate((s) => scrollTo(0, s.offsetTop + s.offsetHeight - innerHeight));
      await page.locator(`main[data-gempa-scene="${id}"]`).waitFor({ timeout: 30_000 });
      // Lets the arrival fade and the first tremor of the title settle.
      await page.waitForTimeout(2500);
      const file = `public/gempa/still-${id}${suffix}.webp`;
      await sharp(await page.screenshot()).webp({ quality: 70 }).toFile(file);
      const { size } = await stat(file);
      console.log(file, size);
      if (size > MAX_BYTES) throw new Error(`${file} is over ${MAX_BYTES} bytes`);
    }
    await page.close();
  }
} finally {
  await browser?.close();
  server.kill();
}
