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
