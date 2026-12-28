import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem('intro-seen', '1');
    } catch {}
  });
});

test('first card is Olist (featured) and group projects are badged', async ({ page }) => {
  await page.goto('/');
  const cards = page.locator('#work [data-project-card]');
  await expect(cards.first()).toContainText('Olist');
  await expect(cards.first()).toHaveAttribute('data-featured', 'true');
  expect(await cards.count()).toBeGreaterThanOrEqual(5);
  await expect(page.locator('#work [data-group-badge]').first()).toContainText('Proyek kelompok');
});

test('all cards are visible without JavaScript', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('/en/');
  const cards = page.locator('#work [data-project-card]');
  expect(await cards.count()).toBeGreaterThanOrEqual(5);
  for (const c of await cards.all()) await expect(c).toBeVisible();
  await ctx.close();
});

test('web pill hides the data cards; all restores', async ({ page }) => {
  await page.goto('/');
  const data = page.locator('#work [data-project-card][data-kind="data"]');
  expect(await data.count()).toBe(5);
  const pill = page.locator('#work [data-filter="web"]');
  await pill.scrollIntoViewIfNeeded(); // client:visible hydrates on scroll
  await expect(async () => {
    await pill.click();
    await expect(pill).toHaveAttribute('aria-pressed', 'true');
  }).toPass();
  await expect(data.first()).toBeHidden();
  await expect(data.nth(1)).toBeHidden();
  await expect(data.nth(2)).toBeHidden();
  await expect(data.nth(3)).toBeHidden();
  await expect(page.locator('#work [data-project-card][data-kind="web"]').first()).toBeVisible();
  await page.locator('#work [data-filter="all"]').click();
  await expect(data.first()).toBeVisible();
});

test('project page shows findings and live link (id)', async ({ page }) => {
  await page.goto('/projects/olist-ecommerce-analytics/');
  await expect(page.locator('h1')).toContainText('Olist');
  await expect(page.locator('[data-findings]')).toContainText('3,0%');
  const live = page.locator('a[data-link="live"]');
  await expect(live).toHaveAttribute('href', /streamlit\.app/);
  await expect(live).toHaveAttribute('target', '_blank');
  await expect(live).toHaveAttribute('rel', /noopener/);
  await expect(live).toContainText('↗');
  await expect(page.locator('a[data-back]')).toHaveAttribute('href', '/#work');
});

test('project page (en) uses en strings and back link', async ({ page }) => {
  await page.goto('/en/projects/olist-ecommerce-analytics/');
  await expect(page.locator('[data-findings]')).toContainText('3.0%');
  await expect(page.locator('a[data-back]')).toHaveAttribute('href', '/en/#work');
});

for (const [prefix, title, label] of [['', 'Gempa', 'Buka ceritanya'], ['/en', 'Quake', 'Open the story']] as const) {
  test(`second card is the quake story and its live link opens it in the page language (${prefix || '/'})`, async ({ page }) => {
    await page.goto(`${prefix}/`);
    await expect(page.locator('#work [data-project-card]').nth(1)).toContainText(title);
    await expect(page.locator('#work [data-project-card] img').nth(1)).toHaveAttribute('src', `/projects/gempa-card${prefix && '-en'}.webp`);
    await expect(page.locator('#work [data-project-card] img').first()).toHaveAttribute('src', /\.png$/);
    await page.goto(`${prefix}/projects/gempa/`);
    const live = page.locator('a[data-link="live"]');
    await expect(live).toHaveAttribute('href', new RegExp(`${prefix}/gempa/$`));
    // Same tab, and without the arrow that marks links leaving the site.
    await expect(live).toHaveText(label);
    await expect(live).not.toHaveAttribute('target');
    expect((await page.request.get((await live.getAttribute('href'))!)).status()).toBe(200);
    // The story links back to this page.
    await page.goto(`${prefix}/gempa/`);
    await expect(page.locator('.g-method-end .g-button')).toHaveAttribute('href', `${prefix}/projects/gempa/`);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', new RegExp(`/projects/gempa${prefix && '-en'}\\.png$`));
  });
}

test('no horizontal overflow at 360px on home work and project page', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  for (const url of ['/', '/projects/olist-ecommerce-analytics/', '/projects/gempa/', '/en/projects/gempa/', '/projects/tani-99/', '/en/projects/sillo/']) {
    await page.goto(url);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(over, url).toBeLessThanOrEqual(0);
  }
});

test('other pill shows only Kantor AI and announces the count', async ({ page }) => {
  await page.goto('/');
  const pill = page.locator('#work [data-filter="other"]');
  await pill.scrollIntoViewIfNeeded();
  await expect(async () => {
    await pill.click();
    await expect(pill).toHaveAttribute('aria-pressed', 'true');
  }).toPass();
  const visible = page.locator('#work [data-project-card]:visible');
  await expect(visible).toHaveCount(1);
  await expect(visible.first()).toContainText('Kantor AI');
  await expect(page.locator('#work [data-project-card][data-kind="data"]').first()).toBeHidden();
  await expect(page.locator('#work [data-project-card][data-kind="web"]').first()).toBeHidden();
  await expect(page.locator('#work [data-filter-status]')).toHaveText(/^1 dari \d+ proyek$/);
});

test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });

  test('cards load a WebP copy, not the full screenshot', async ({ page }) => {
    await page.goto('/#work');
    const imgs = page.locator('#work [data-project-card] img');
    for (let i = 0; i < (await imgs.count()); i++) {
      await imgs.nth(i).scrollIntoViewIfNeeded();
      await expect
        .poll(() => imgs.nth(i).evaluate((el: HTMLImageElement) => (el.complete && el.naturalWidth > 0 ? el.currentSrc : '')))
        .toMatch(/\.webp$/);
    }
  });
});
