// Photographs the built page: each scene into public/gempa/still-*.webp, for visitors who see no animation,
// and the covers into public/projects/, one per language: gempa.png for the case study and link previews, and a
// light gempa-card.webp for the project card (`-en` for English). A cover is the tilted map over a giant title.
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
];
const COVERS = [
  { title: 'GEMPA', suffix: '' },
  { title: 'QUAKE', suffix: '-en' },
];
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
  const open = async (width, height) => {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.goto(url);
    await page.addStyleTag({ content: 'html { scrollbar-width: none } .g-inner { visibility: hidden !important }' });
    await page.locator('main.gempa[data-gempa-state="live"]').waitFor({ timeout: 60_000 });
    return page;
  };
  const show = async (page, id) => {
    await page.locator(`[data-scene="${id}"]`).evaluate((s) => scrollTo(0, s.offsetTop + s.offsetHeight - innerHeight));
    await page.locator(`main[data-gempa-scene="${id}"]`).waitFor({ timeout: 30_000 });
    // Lets the arrival fade and the first tremor of the title settle.
    await page.waitForTimeout(2500);
  };

  for (const { width, height, scenes, file: fileOf } of SIZES) {
    const page = await open(width, height);
    for (const id of scenes) {
      await show(page, id);
      const file = fileOf(id);
      await sharp(await page.screenshot()).webp({ quality: 70 }).toFile(file);
      await check(file, MAX_BYTES.webp);
    }
    await page.close();
  }

  const page = await open(1600, 1000);
  await show(page, 'tilt');
  // `screen` adds the title's light to the picture, so the quakes stay bright in front of the letters.
  await page.addStyleTag({
    content: `
      .cover { position: fixed; inset: 0; z-index: 9; mix-blend-mode: screen; filter: url(#g-rough) }
      .cover span { position: absolute; left: 0; bottom: 42px; font: 400 600px/0.86 Anton; white-space: nowrap;
        transform-origin: 0 100%; color: transparent; background: linear-gradient(#ff4422, #d3240e 45%, #5a0d05) text }`,
  });
  for (const { title, suffix } of COVERS) {
    await page.evaluate(async (word) => {
      document.querySelector('.cover')?.remove();
      const cover = document.createElement('div');
      cover.className = 'cover';
      const span = cover.appendChild(document.createElement('span'));
      span.textContent = word;
      document.body.append(cover);
      await document.fonts.load('400 600px Anton');
      // Every word fills the same width and height.
      const margin = 44;
      span.style.transform = `translateX(${margin}px) scaleX(${(innerWidth - 2 * margin) / span.offsetWidth})`;
    }, title);
    const picture = await page.screenshot();
    const png = `public/projects/gempa${suffix}.png`;
    const card = `public/projects/gempa-card${suffix}.webp`;
    await sharp(picture).png({ palette: true, colours: 96, effort: 10 }).toFile(png);
    await check(png, MAX_BYTES.png);
    // The card is drawn at up to half this width, so it stays full size for dense screens.
    await sharp(picture).webp({ quality: 60 }).toFile(card);
    await check(card, MAX_BYTES.card);
  }
} finally {
  await browser?.close();
  server.kill();
}
