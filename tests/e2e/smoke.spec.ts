import { test, expect } from '@playwright/test';

test('id home (/) has lang=id, dark theme, hreflang to en', async ({ page }) => {
  await page.goto('/');
  const html = page.locator('html');
  await expect(html).toHaveAttribute('lang', 'id');
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute('href', /\/en\/$/);
});

test('en home (/en/) has lang=en, dark theme, hreflang to id', async ({ page }) => {
  await page.goto('/en/');
  const html = page.locator('html');
  await expect(html).toHaveAttribute('lang', 'en');
  await expect(html).toHaveAttribute('data-theme', 'dark');
  const id = page.locator('link[rel="alternate"][hreflang="id"]');
  await expect(id).toHaveAttribute('href', /\/$/);
  await expect(id).not.toHaveAttribute('href', /\/en\//);
});

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem('intro-seen', '1');
    } catch {}
  });
});

test('language toggle on a project page keeps the same project', async ({ page }) => {
  await page.goto('/en/projects/olist-ecommerce-analytics/');
  await page.locator('[data-lang-toggle="id"]').click();
  await expect(page).toHaveURL(/\/projects\/olist-ecommerce-analytics\/$/);
  await expect(page).not.toHaveURL(/\/en\//);
});

test('SEO head: absolute hreflang incl. x-default, canonical, Open Graph, favicon', async ({ page, request }) => {
  await page.goto('/en/projects/logikaku/');
  const abs = /^https:\/\/[^/]+\//;
  await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute('href', /^https:\/\/.+\/en\/projects\/logikaku\/$/);
  await expect(page.locator('link[rel="alternate"][hreflang="id"]')).toHaveAttribute('href', /^https:\/\/[^/]+\/projects\/logikaku\/$/);
  await expect(page.locator('link[rel="alternate"][hreflang="x-default"]')).toHaveAttribute('href', /^https:\/\/[^/]+\/projects\/logikaku\/$/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', abs);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /.{40,}/);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', abs);
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', /Logikaku|LogikaKu/i);

  await page.goto('/');
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /\/og\.png$/);
  for (const path of ['/favicon.svg', '/og.png', '/robots.txt', '/sitemap-index.xml']) {
    const res = await request.get(path);
    expect(res.status(), path).toBe(200);
  }
  expect(await (await request.get('/robots.txt')).text()).toMatch(/Sitemap: https:\/\/.+\/sitemap-index\.xml/);
});
