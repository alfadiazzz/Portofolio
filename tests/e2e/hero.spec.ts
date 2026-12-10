import { test, expect } from '@playwright/test';

// The intro overlay would cover the hero; mark it as already seen.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem('intro-seen', '1');
    } catch {}
  });
});

for (const path of ['/', '/en/']) {
  test.describe(`hero at 360x740 on ${path}`, () => {
    test.use({ viewport: { width: 360, height: 740 } });

    test('no horizontal overflow, name and both images load', async ({ page }) => {
      await page.goto(path);
      const h1 = page.locator('main h1');
      await expect(h1).toHaveCount(1);
      await expect(h1).toContainText('ALFADIAZ');
      await expect(h1).toBeVisible();

      const photo = page.locator('[data-hero-photo]');
      const alt = page.locator('[data-hero-alt]');
      await expect(photo).toHaveCount(1);
      await expect(alt).toHaveCount(1);
      await page.waitForFunction(() =>
        ['[data-hero-photo]', '[data-hero-alt]'].every((s) => {
          const img = document.querySelector<HTMLImageElement>(s);
          return !!img && img.complete && img.naturalWidth > 0;
        }),
      );

      // let fonts and the ribbon island settle, then measure
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(300);
      const sw = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(sw).toBeLessThanOrEqual(360);

      // h1 itself stays within the viewport
      const box = await h1.boundingBox();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(360);

      // each name line's glyphs fit inside its box and the viewport (catches clipped text, not just page overflow)
      const lines = await page.locator('.hero-line').evaluateAll((els) =>
        els.map((el) => {
          const r = document.createRange();
          r.selectNodeContents(el);
          const text = r.getBoundingClientRect();
          return { sw: el.scrollWidth, cw: el.clientWidth, left: text.left, right: text.right };
        }),
      );
      expect(lines).toHaveLength(2);
      for (const l of lines) {
        expect(l.sw).toBeLessThanOrEqual(l.cw);
        expect(l.left).toBeGreaterThanOrEqual(0);
        expect(l.right).toBeLessThanOrEqual(360);
      }
      await expect(h1).toHaveAccessibleName('Syahrial Alfadiaz');
    });
  });
}

test('hero shows full name, three bullets and a CTA to #work (id and en)', async ({ page }) => {
  await page.goto('/');
  const hero = page.locator('#home');
  await expect(hero).toContainText('Muhammad Syahrial Alfadiaz');
  await expect(hero.locator('[data-hero-bullets] li')).toHaveCount(3);
  await expect(hero.getByRole('link', { name: 'Lihat karya' })).toHaveAttribute('href', '#work');

  await page.goto('/en/');
  await expect(page.locator('#home').getByRole('link', { name: 'See work' })).toHaveAttribute('href', '#work');
  await expect(page.locator('#home')).toContainText('IT Education, Filkom UB');
});

test('ribbon animates when motion is allowed', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/en/');
  await page.waitForFunction(() => document.querySelector('[data-ribbon]')?.getAttribute('data-ribbon') === 'running', null, {
    timeout: 5000,
  });
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('ribbon stays static, photo visible', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('[data-hero-photo]')).toBeVisible();
    await page.waitForFunction(() => !document.querySelector('astro-island[ssr]:not([client="visible"])'));
    await page.waitForTimeout(500);
    await expect(page.locator('[data-ribbon]')).toHaveAttribute('data-ribbon', 'static');
  });
});
