import { gzipSync } from 'node:zlib';
import { test, expect } from '@playwright/test';

test('JavaScript halaman gempa paling banyak 90 KB gzip', async ({ page }) => {
  const js: Promise<Buffer>[] = [];
  page.on('response', (r) => {
    if (/\.js(\?|$)/.test(r.url())) js.push(r.body());
  });
  await page.goto('/gempa/');
  await page.waitForLoadState('networkidle');
  const size = (await Promise.all(js)).reduce((sum, b) => sum + gzipSync(b).length, 0);
  // Zero would mean the listener missed the files, not that the page is light.
  expect(size).toBeGreaterThan(0);
  expect(size).toBeLessThanOrEqual(90_000);
});

for (const path of ['/', '/en/', '/projects/olist-ecommerce-analytics/'])
  test(`${path} tidak memuat apa pun dari gempa`, async ({ page }) => {
    const urls: string[] = [];
    page.on('request', (r) => urls.push(r.url()));
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    expect(urls.length).toBeGreaterThan(1);
    expect(urls.filter((u) => /\/gempa\/|_astro\/gempa|archivo/i.test(u))).toEqual([]);
  });
