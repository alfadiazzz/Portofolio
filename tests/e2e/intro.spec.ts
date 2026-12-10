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
  await expect(page.locator(overlay)).toBeHidden({ timeout: 4000 - (Date.now() - start) });
  await expect(page.locator('html')).not.toHaveClass(/intro-pending/);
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

test('slow script load: the first frame shows at once and the page is uncovered within 4 s', async ({ page }) => {
  // No island script arrives before 1.5 s after navigation, like a slow phone connection.
  let start = Date.now();
  await page.route(/\/_astro\/.*\.js$/, async (route) => {
    await new Promise((r) => setTimeout(r, Math.max(0, start + 1500 - Date.now())));
    await route.continue();
  });
  start = Date.now();
  await page.goto('/', { waitUntil: 'commit' });
  await expect(page.locator('html')).toHaveClass(/intro-pending/);
  // before any script has run, the CSS first frame already shows the shards (not a blank white page)
  await expect
    .poll(() => page.locator('[data-shard]').first().evaluate((el) => Number(getComputedStyle(el).opacity)), {
      timeout: 1200,
    })
    .toBeGreaterThan(0.9);
  await expect(page.locator(overlay)).toBeHidden({ timeout: 4000 - (Date.now() - start) });
  await expect(page.locator('html')).not.toHaveClass(/intro-pending/);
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
  await expect(page.locator(overlay)).toBeHidden({ timeout: 4000 });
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
  expect(scripts.filter((u) => /IntroA/.test(u))).toEqual([]);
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

test.describe('reduced-motion intro is plain white', () => {
  test.use({ reducedMotion: 'reduce' });
  test('no photo inside the overlay', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('[data-intro] .intro-photo')).toHaveCount(0);
  });
});
