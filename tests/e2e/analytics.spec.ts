import { test, expect, type Page } from '@playwright/test';

const SCRIPT = '**/_vercel/insights/script.js';

/** Page views queued for Vercel's script, which only exists on a Vercel deployment. */
const views = (page: Page) =>
  page.evaluate(() =>
    ((window as unknown as { vaq?: [string, { path?: string }][] }).vaq ?? [])
      .filter(([kind]) => kind === 'pageview')
      .map(([, data]) => data.path),
  );

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('intro-seen', '1'));
  await page.route(SCRIPT, (route) => route.fulfill({ contentType: 'text/javascript', body: '' }));
});

for (const path of ['/', '/en/', '/projects/olist-ecommerce-analytics/', '/en/projects/olist-ecommerce-analytics/', '/gempa/']) {
  test(`one visit to ${path} counts as one page view of that address`, async ({ page }) => {
    const script = page.waitForRequest(SCRIPT);
    await page.goto(path);
    await script;
    expect(await views(page)).toEqual([path]);
  });
}

test('the page still works when the statistics script is blocked', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route(SCRIPT, (route) => route.abort());
  await page.goto('/projects/olist-ecommerce-analytics/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(errors).toEqual([]);
});
