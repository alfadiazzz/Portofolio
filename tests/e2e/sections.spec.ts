import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem('intro-seen', '1');
    } catch {}
  });
});

test('stack: all cards in HTML; web pill filters and announces count', async ({ page }) => {
  await page.goto('/en/');
  const cards = page.locator('#stack [data-tech-card]');
  const total = await cards.count();
  expect(total).toBe(23);
  await expect(page.locator('#stack [data-tech-card]:has-text("Python")').first()).toBeVisible();
  const pill = page.locator('#stack [data-filter="web"]');
  await pill.scrollIntoViewIfNeeded();
  await expect(async () => {
    await pill.click();
    await expect(pill).toHaveAttribute('aria-pressed', 'true');
  }).toPass();
  const visible = page.locator('#stack [data-tech-card]:visible');
  expect(await visible.count()).toBeLessThan(total);
  for (const c of await visible.all()) await expect(c).toHaveAttribute('data-category', 'web');
  await expect(page.locator('#stack [data-filter-status]')).toHaveText(/^\d+ of 23 technologies$/);
  await page.locator('#stack [data-filter="all"]').click();
  await expect(page.locator('#stack [data-tech-card]:visible')).toHaveCount(total);
});

test('stack icons: svg for known slugs, monogram fallback otherwise', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#stack [data-tech-card]:has-text("Python") svg')).toHaveCount(1);
  await expect(page.locator('#stack [data-tech-card]:has-text("Power BI") .tech-icon--mono')).toHaveText('Po');
});

test('expertise: first item open, second toggles, project link is locale-correct', async ({ page }) => {
  await page.goto('/en/');
  const items = page.locator('#expertise [data-expertise-item]');
  await expect(items.first()).toHaveAttribute('open', '');
  await expect(items.first().locator('.exp-num')).toHaveText('01');
  const second = items.nth(1);
  await expect(second).not.toHaveAttribute('open', '');
  await second.locator('summary').click();
  await expect(second).toHaveAttribute('open', '');
  await expect(second.locator('.exp-body')).toBeVisible();
  await second.locator('summary').click();
  await expect(second).not.toHaveAttribute('open', '');
  const hrefs = await page.locator('#expertise .exp-projects a').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
  expect(hrefs.length).toBeGreaterThan(0);
  for (const h of hrefs) expect(h).toMatch(/^\/en\/projects\//);
});

test('highlights: computed numbers are in the HTML without JS', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto('/en/');
  const val = (k: string) => page.locator(`#highlights [data-highlight="${k}"] dd`);
  await expect(val('projects')).toHaveText('07');
  await expect(val('dataProjects')).toHaveText('02');
  await expect(val('dashboards')).toHaveText('02');
  const year = new Date().getFullYear() - 2025 + (new Date().getMonth() >= 7 ? 1 : 0);
  await expect(val('year')).toHaveText(String(year).padStart(2, '0'));
  await expect(page.locator('#highlights [data-highlight="certificates"]')).toHaveCount(0);
  await ctx.close();
});

test('highlights: final value is present with JS after scrolling into view', async ({ page }) => {
  await page.goto('/');
  await page.locator('#highlights').scrollIntoViewIfNeeded();
  await expect(page.locator('#highlights [data-highlight="projects"] dd')).toHaveText('07');
});

test('no horizontal overflow at 360px', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});
