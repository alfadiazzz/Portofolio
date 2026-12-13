import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem('intro-seen', '1');
    } catch {}
  });
});

/** Every page listed in the sitemap, as a site path ("/", "/en/projects/x/", ...). */
async function sitemapPaths(request: import('@playwright/test').APIRequestContext) {
  const index = await (await request.get('/sitemap-index.xml')).text();
  const paths: string[] = [];
  for (const [, loc] of index.matchAll(/<loc>([^<]+)<\/loc>/g)) {
    const xml = await (await request.get(new URL(loc).pathname)).text();
    for (const [, url] of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) paths.push(new URL(url).pathname);
  }
  return paths;
}

test('every page (ID and EN) has title, description and absolute Open Graph tags', async ({ request }) => {
  const paths = await sitemapPaths(request);
  expect(paths).toContain('/');
  expect(paths).toContain('/en/');
  expect(paths.some((p) => p.startsWith('/en/projects/'))).toBe(true);
  expect(paths.some((p) => p.includes('404'))).toBe(false);

  const images = new Set<string>();
  for (const path of paths) {
    const html = await (await request.get(path)).text();
    const meta = (attr: string, name: string) =>
      new RegExp(`<meta ${attr}="${name}" content="([^"]*)"`).exec(html)?.[1] ?? '';
    const title = /<title>([^<]*)<\/title>/.exec(html)?.[1] ?? '';
    expect(title.length, `${path} <title>`).toBeGreaterThan(10);
    expect(meta('name', 'description').length, `${path} description`).toBeGreaterThan(40);
    expect(meta('property', 'og:title'), `${path} og:title`).toBe(title);
    expect(meta('property', 'og:description'), `${path} og:description`).toBe(meta('name', 'description'));
    expect(meta('property', 'og:url'), `${path} og:url`).toMatch(/^https:\/\/[^/]+\//);
    const img = meta('property', 'og:image');
    expect(img, `${path} og:image`).toMatch(/^https:\/\/[^/]+\/.+\.(png|jpe?g|webp)$/);
    expect(meta('name', 'twitter:card'), `${path} twitter:card`).toBe('summary_large_image');
    images.add(new URL(img).pathname);
  }
  for (const img of images) expect((await request.get(img)).status(), img).toBe(200);
});

test('home pages use the 1200x630 title card as og:image', async ({ page }) => {
  for (const path of ['/', '/en/']) {
    await page.goto(path);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /^https:\/\/.+\/og\.png$/);
    await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute('content', '1200');
    await expect(page.locator('meta[property="og:image:height"]')).toHaveAttribute('content', '630');
  }
});

test('unknown address returns the custom 404 page (ID) with a way home', async ({ page }) => {
  const res = await page.goto('/halaman-yang-tidak-ada/');
  expect(res?.status()).toBe(404);
  await expect(page.locator('html')).toHaveAttribute('lang', 'id');
  await expect(page).toHaveTitle(/Halaman tidak ditemukan/);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Baris ini kosong.');
  await expect(page.locator('[data-not-found="id"] [data-nf-path]')).toHaveText('/halaman-yang-tidak-ada/');

  const home = page.getByRole('link', { name: 'Kembali ke beranda' });
  await expect(home).toBeVisible();
  await home.click();
  await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'id');
});

test('unknown address under /en/ shows the English 404 copy and links to /en/', async ({ page }) => {
  const res = await page.goto('/en/missing-page/');
  expect(res?.status()).toBe(404);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page).toHaveTitle(/Page not found/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('This row is empty.');
  await expect(page.locator('[data-not-found="id"]')).toBeHidden();
  const home = page.getByRole('link', { name: 'Back to home' });
  await expect(home).toHaveAttribute('href', '/en/');
  await home.click();
  await expect(page).toHaveURL(/\/en\/$/);
});

test('404 language toggle points at the home pages', async ({ page }) => {
  await page.goto('/tidak-ada/');
  await expect(page.locator('[data-lang-toggle="en"]')).toHaveAttribute('href', '/en/');
  await expect(page.locator('[data-lang-toggle="id"]')).toHaveAttribute('href', '/');
});
