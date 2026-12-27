import { test, expect, type Page } from '@playwright/test';

/** Islands hydrated and their effects (key handlers) attached. */
async function hydrated(page: Page) {
  await page.waitForFunction(() => !document.querySelector('astro-island[ssr]:not([client="visible"])'));
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}

const overlay = '[data-intro]';

test.describe('intro without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('page content is visible and the overlay never shows', async ({ page }) => {
    await page.goto('/');
    const name = page.locator('main h1');
    await expect(name).toBeVisible();
    await expect(name).toContainText('ALFADIAZ');
    await expect(page.locator('[data-hero-photo]')).toBeVisible();
    await expect(page.locator(overlay)).toBeHidden();
    await expect(page.locator('html')).not.toHaveClass(/intro-pending/);
  });
});

test.describe('intro with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('overlay is gone within 500 ms', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator(overlay)).toBeHidden({ timeout: 500 });
    await expect(page.locator('main h2').first()).toBeVisible();
  });
});

test('overlay plays once, then is gone and not shown again this session', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const start = Date.now();
  await page.goto('/');
  await page.waitForTimeout(Math.max(0, 200 - (Date.now() - start)));
  await expect(page.locator(overlay)).toBeVisible();
  await expect(page.locator('html')).toHaveClass(/intro-pending/);
  // poll often: expect()'s back-off could miss the budget
  await page.waitForFunction(() => !document.documentElement.classList.contains('intro-pending'), null, {
    timeout: 8000 - (Date.now() - start),
    polling: 50,
  });
  await expect(page.locator(overlay)).toBeHidden();
  expect(await page.evaluate(() => sessionStorage.getItem('intro-seen'))).toBe('1');

  await page.goto('/en/');
  await expect(page.locator('html')).not.toHaveClass(/intro-pending/);
  await expect(page.locator(overlay)).toBeHidden();
  expect(errors).toEqual([]);
});

test('skip button removes the overlay immediately', async ({ page }) => {
  await page.goto('/');
  const skip = page.getByRole('button', { name: 'Lewati' });
  await expect(skip).toBeVisible();
  await hydrated(page);
  await skip.click();
  await expect(page.locator(overlay)).toBeHidden({ timeout: 300 });
  await expect(page.locator('html')).not.toHaveClass(/intro-pending/);
});

test('Escape skips the intro', async ({ page }) => {
  await page.goto('/en/');
  await expect(page.getByRole('button', { name: 'Skip' })).toBeVisible();
  await hydrated(page);
  await page.keyboard.press('Escape');
  await expect(page.locator(overlay)).toBeHidden({ timeout: 300 });
});

test('page scroll is locked while the intro shows', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator(overlay)).toBeVisible();
  const overflow = await page.evaluate(() => getComputedStyle(document.documentElement).overflow);
  expect(overflow).toBe('hidden');
});

test('if the intro script never loads, the safety timeout uncovers the page', async ({ page }) => {
  await page.route(/\/_astro\/.*\.js$/, (route) => route.abort());
  await page.goto('/');
  await expect(page.locator('html')).toHaveClass(/intro-pending/);
  await expect(page.locator(overlay)).toBeHidden({ timeout: 4500 });
  await expect(page.locator('main h2').first()).toBeVisible();
});

test('slow script load: the letter shows at once and the page is uncovered without the strip', async ({ page }) => {
  // No island script arrives before 2.8 s after navigation, like a slow phone connection.
  let start = Date.now();
  await page.route(/\/_astro\/.*\.js$/, async (route) => {
    await new Promise((r) => setTimeout(r, Math.max(0, start + 2800 - Date.now())));
    await route.continue();
  });
  start = Date.now();
  await page.goto('/', { waitUntil: 'commit' });
  await expect(page.locator('html')).toHaveClass(/intro-pending/);
  // before any script has run, the CSS opening already shows the full letter
  await expect
    .poll(() => page.locator('.intro-open').evaluate((el) => getComputedStyle(el).clipPath), { timeout: 2500 })
    .toMatch(/^inset\(0(px|%)?( 0px)?\)$/);
  await expect(page.locator('html')).toHaveClass(/intro-pending/);
  await expect(page.locator(overlay)).toBeHidden({ timeout: 6000 });
  await expect(page.locator('.hero-visual')).toHaveCSS('opacity', '1');
});

test('if the pictures never load, the page is uncovered anyway', async ({ page }) => {
  await page.route('**/intro/strip.webp', (route) => route.abort());
  await page.goto('/');
  await expect(page.locator(overlay)).toBeHidden({ timeout: 4000 });
  await expect(page.locator('main h1')).toBeVisible();
  await expect(page.locator('.hero-visual')).toHaveCSS('opacity', '1');
});

test('with storage blocked the theme toggle works and the intro plays only once, without errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const blocked = () => {
      throw new DOMException('The operation is insecure.', 'SecurityError');
    };
    Object.defineProperty(window, 'localStorage', { configurable: true, get: blocked });
    Object.defineProperty(window, 'sessionStorage', { configurable: true, get: blocked });
  });

  await page.goto('/');
  expect(await page.evaluate(() => { try { return typeof sessionStorage; } catch { return 'blocked'; } })).toBe('blocked');
  await expect(page.locator('html')).toHaveClass(/intro-pending/);
  await expect(page.locator(overlay)).toBeHidden({ timeout: 8000 });
  await expect(page.locator('html')).not.toHaveClass(/intro-pending/);
  await hydrated(page);

  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await page.locator('[data-theme-toggle]').click();
  await expect(html).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#f1f1ee');

  await page.goto('/en/');
  await expect(page.locator('html')).not.toHaveClass(/intro-pending/);
  await expect(page.locator(overlay)).toBeHidden();
  await page.goto('/');
  await expect(page.locator('html')).not.toHaveClass(/intro-pending/);
  await hydrated(page);
  expect(errors).toEqual([]);
});

test('project pages never play the intro or load its animation code', async ({ page }) => {
  const scripts: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('/_astro/')) scripts.push(r.url());
  });
  await page.goto('/projects/olist-ecommerce-analytics/');
  await expect(page.locator('html')).not.toHaveClass(/intro-pending/);
  await expect(page.locator(overlay)).toHaveCount(0);
  await page.waitForLoadState('networkidle');
  expect(scripts.filter((u) => /Intro/.test(u))).toEqual([]);
});

test('the animation code is not loaded once the intro was seen', async ({ page }) => {
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem('intro-seen', '1');
    } catch {}
  });
  const scripts: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('/_astro/')) scripts.push(r.url());
  });
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  expect(scripts.some((u) => /IntroGate/.test(u))).toBe(true);
  expect(scripts.filter((u) => /IntroStrip/.test(u))).toEqual([]);
});

test('intro photo is not requested once the intro was seen (project page has no hero)', async ({ page }) => {
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem('intro-seen', '1');
    } catch {}
  });
  const photoRequests: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('/hero/photo.png')) photoRequests.push(r.url());
  });
  await page.goto('/en/projects/olist-ecommerce-analytics/');
  await page.waitForLoadState('networkidle');
  expect(photoRequests).toHaveLength(0);
  await expect(page.locator('.intro-photo')).toHaveCount(0);
});

test.describe('reduced-motion intro is a plain screen', () => {
  test.use({ reducedMotion: 'reduce' });
  test('no photo inside the overlay', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('[data-intro] .intro-photo')).toHaveCount(0);
  });
});

/** Luminance (0–255) of the screenshot pixel at (x, y). */
async function lumaAt(page: Page, x: number, y: number): Promise<number> {
  const png = await page.screenshot();
  return page.evaluate(
    async ({ b64, x, y }) => {
      const img = new Image();
      img.src = `data:image/png;base64,${b64}`;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const g = c.getContext('2d')!;
      g.drawImage(img, 0, 0);
      const [r, gg, b] = g.getImageData(Math.round(x), Math.round(y), 1, 1).data;
      return 0.2126 * r + 0.7152 * gg + 0.0722 * b;
    },
    { b64: png.toString('base64'), x, y },
  );
}

const phase = (page: Page, name: string) =>
  page.waitForFunction((n) => document.querySelector('[data-intro]')?.getAttribute('data-phase') === n, name, {
    timeout: 6000,
    polling: 20,
  });

test.describe('hand-off to the live hero', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('the strip plays on the page background, then the photo lands on the live one', async ({ page }) => {
    await page.goto('/en/');
    await expect(page.locator(overlay)).toBeVisible();
    // the overlay never carries its own copy of the photo
    await expect(page.locator('[data-intro] img')).toHaveCount(0);
    // with the intro the hero opens on the photo itself (not the alt), preloaded by the head script
    await expect(page.locator('html')).not.toHaveClass(/hero-alt/);
    await expect(page.locator('link[rel="preload"][data-intro-photo]')).toHaveCount(1);

    await phase(page, 'strip');
    expect(await lumaAt(page, 8, 892)).toBeLessThan(30); // dark theme: no white flash

    await phase(page, 'leave');
    const visual = page.locator('.hero-visual');
    await page.waitForFunction(() => document.documentElement.classList.contains('intro-reveal'), null, { polling: 20 });
    // the photo is still on its way: the live one stays out of sight, and so does the nav's own mark
    await expect(visual).toHaveCSS('opacity', '0');
    await expect(page.locator('.pill-logo svg g')).toHaveCSS('visibility', 'hidden');

    await expect(page.locator(overlay)).toBeHidden({ timeout: 6000 });
    await expect(visual).toHaveCSS('opacity', '1');
    await expect(page.locator('.pill-logo svg g')).toHaveCSS('visibility', 'visible');
    await expect(page.locator('[data-ribbon]')).toHaveAttribute('data-face', 'photo', { timeout: 2000 });
    const box = (await page.locator('[data-hero-photo]').boundingBox())!;
    const lum = await lumaAt(page, box.x + box.width * 0.48, box.y + box.height * 0.22);
    expect(lum).toBeGreaterThan(60); // a photo pixel (skin), not the page background
    expect(lum).toBeLessThan(235);
  });

  test('skipping while the photo is on its way leaves the live one in place', async ({ page }) => {
    await page.goto('/en/');
    await phase(page, 'leave');
    await page.keyboard.press('Escape');
    await expect(page.locator(overlay)).toBeHidden({ timeout: 300 });
    await expect(page.locator('.hero-visual')).toHaveCSS('opacity', '1');
    await expect(page.locator('.hero-ch').last()).toBeVisible();
    await expect(page.locator('html')).not.toHaveClass(/intro-reveal/);
  });

  test('the light theme plays on its own background', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('theme', 'light'));
    await page.goto('/en/');
    await phase(page, 'strip');
    expect(await lumaAt(page, 8, 892)).toBeGreaterThan(220);
  });

  test('the name rises during the landing; the ribbon waits for the end', async ({ page }) => {
    await page.goto('/en/');
    await expect(page.locator('html')).toHaveClass(/hero-enter/);
    const ribbon = page.locator('[data-ribbon]');
    await expect(ribbon).toHaveAttribute('data-ribbon', 'waiting', { timeout: 3000 });
    expect(await page.locator('.hero-line-in').first().evaluate((el) => getComputedStyle(el).opacity)).toBe('0');

    await page.waitForFunction(() => document.documentElement.classList.contains('hero-letters'), null, {
      timeout: 6000,
      polling: 20,
    });
    await expect(page.locator('html')).toHaveClass(/intro-pending/);

    await page.waitForFunction(() => !document.documentElement.classList.contains('intro-pending'), null, { timeout: 4000 });
    await expect(ribbon).toHaveAttribute('data-ribbon', 'running');
    await page.waitForFunction(
      () =>
        [
          document.querySelector('.pill-wrap')!,
          ...document.querySelectorAll('.hero-line-in, .hero-ch, .hero [data-enter]'),
        ].every((el) => {
          const cs = getComputedStyle(el);
          return cs.opacity === '1' && (cs.transform === 'none' || new DOMMatrix(cs.transform).isIdentity);
        }),
      null,
      { timeout: 1500, polling: 50 },
    );
    await expect(page.locator('main h1')).toBeVisible();
  });
});
