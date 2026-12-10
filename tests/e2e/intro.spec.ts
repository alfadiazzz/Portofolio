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
  const start = Date.now();
  await page.goto('/');
  await page.waitForTimeout(Math.max(0, 200 - (Date.now() - start)));
  await expect(page.locator(overlay)).toBeVisible();
  await expect(page.locator('html')).toHaveClass(/intro-pending/);
  await expect(page.locator(overlay)).toBeHidden({ timeout: 4500 - (Date.now() - start) });
  await expect(page.locator('html')).not.toHaveClass(/intro-pending/);
  expect(await page.evaluate(() => sessionStorage.getItem('intro-seen'))).toBe('1');

  await page.goto('/en/');
  await expect(page.locator('html')).not.toHaveClass(/intro-pending/);
  await expect(page.locator(overlay)).toBeHidden();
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
  await expect(page.locator(overlay)).toBeHidden({ timeout: 6000 });
  await expect(page.locator('main h2').first()).toBeVisible();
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
