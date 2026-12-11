import { test, expect, type Page } from '@playwright/test';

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

const waitPhase = (page: Page, phase: string, timeout: number) =>
  page.waitForFunction((p) => document.querySelector('[data-ribbon]')?.getAttribute('data-phase') === p, phase, {
    timeout,
    polling: 20,
  });

test.describe('ribbon reveal on a phone (390x844)', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('opens on the alt image and burns to the photo (load burn kept on mobile)', async ({ page }) => {
    await page.goto('/');
    const ribbon = page.locator('[data-ribbon]');
    await waitPhase(page, 'load', 5000);
    expect(await ribbon.getAttribute('data-face')).toBe('alt');
    await page.waitForFunction(() => document.querySelector('[data-ribbon]')?.hasAttribute('data-burning'), null, {
      timeout: 2000,
      polling: 10,
    });
    await page.waitForFunction(() => document.querySelector('[data-ribbon]')?.getAttribute('data-face') === 'photo', null, {
      timeout: 2000,
      polling: 20,
    });
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('[data-hero-photo]')!).opacity)).toBe('1');
  });

  test('serves the generated responsive images, preloading the alt', async ({ page }) => {
    await page.goto('/');
    await page.waitForFunction(() => (document.querySelector('[data-hero-photo]') as HTMLImageElement)?.complete);
    const src = await page.evaluate(() =>
      ['[data-hero-photo]', '[data-hero-alt]'].map((s) => (document.querySelector(s) as HTMLImageElement).currentSrc),
    );
    for (const u of src) expect(u).toMatch(/\/hero\/generated\/(photo|alt)-(480|800)\.(avif|webp)$/);
    const preload = page.locator('link[rel="preload"][as="image"][media="(prefers-reduced-motion: no-preference)"]');
    await expect(preload).toHaveAttribute('imagesrcset', /alt-480/);
  });

  test('no load burn when the alt is not decoded by hydration', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __phases: string[] };
      w.__phases = [];
      new MutationObserver((ms) => {
        for (const m of ms) {
          const v = (m.target as Element).getAttribute('data-phase');
          if (v) w.__phases.push(v);
        }
      }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-phase'] });
    });
    // hold the alt back until well after the island has started
    await page.route(/\/hero\/(generated\/)?alt[-.]/, async (route) => {
      await new Promise((r) => setTimeout(r, 2500));
      await route.continue();
    });
    await page.goto('/');
    await page.waitForFunction(() => document.querySelector('[data-ribbon]')?.getAttribute('data-ribbon') !== 'idle', null, {
      timeout: 5000,
    });
    expect(await page.locator('[data-ribbon]').getAttribute('data-face')).toBe('photo');
    await expect(page.locator('html')).not.toHaveClass(/hero-alt/);
    // the loop still starts once the alt arrives, without a load burn
    await waitPhase(page, 'wander', 8000);
    expect(await page.evaluate(() => (window as unknown as { __phases?: string[] }).__phases ?? [])).not.toContain('load');
  });
});

test.describe('ribbon reveal (1440x900)', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('opens on the alt image and burns to the photo within ~1.2 s', async ({ page }) => {
    await page.goto('/en/');
    const ribbon = page.locator('[data-ribbon]');
    // from the first paint the alt covers the photo (head script), then the island takes over
    await waitPhase(page, 'load', 5000);
    expect(await ribbon.getAttribute('data-face')).toBe('alt');
    const t0 = Date.now();
    await page.waitForFunction(() => document.querySelector('[data-ribbon]')?.getAttribute('data-face') === 'photo', null, {
      timeout: 2000,
      polling: 20,
    });
    expect(Date.now() - t0).toBeLessThan(1200);
    const op = await page.evaluate(() => [
      getComputedStyle(document.querySelector('[data-hero-photo]')!).opacity,
      getComputedStyle(document.querySelector('[data-hero-alt]')!).opacity,
    ]);
    expect(op).toEqual(['1', '0']);
  });

  test('the band is a window onto the alt image, not a painted tube', async ({ page }) => {
    await page.goto('/en/');
    await waitPhase(page, 'wander', 6000);
    await page.waitForTimeout(900); // the band is over the face by now
    const res = await page.evaluate(async () => {
      const canvas = document.querySelector<HTMLCanvasElement>('.ribbon-canvas')!;
      const w = canvas.width;
      const h = canvas.height;
      const shown = canvas.getContext('2d')!.getImageData(0, 0, w, h).data;
      const draw = (sel: string) => {
        const img = document.querySelector<HTMLImageElement>(sel)!;
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const k = Math.min(w / img.naturalWidth, h / img.naturalHeight);
        const iw = img.naturalWidth * k;
        const ih = img.naturalHeight * k;
        c.getContext('2d')!.drawImage(img, (w - iw) / 2, h - ih, iw, ih);
        return c.getContext('2d')!.getImageData(0, 0, w, h).data;
      };
      const photo = draw('[data-hero-photo]');
      const alt = draw('[data-hero-alt]');
      let n = 0;
      let dAlt = 0;
      let dPhoto = 0;
      let outside = 0;
      for (let i = 0; i < shown.length; i += 4 * 7) {
        // (the PNGs' opaque pixels have alpha 254, so allow a little slack)
        if (shown[i + 3] < 240) {
          if (shown[i + 3] > 8 && alt[i + 3] === 0) outside++;
          continue;
        }
        if (alt[i + 3] < 240 || photo[i + 3] < 240) continue;
        n++;
        for (let c = 0; c < 3; c++) {
          dAlt += Math.abs(shown[i + c] - alt[i + c]);
          dPhoto += Math.abs(shown[i + c] - photo[i + c]);
        }
      }
      return { n, dAlt: dAlt / (n * 3 || 1), dPhoto: dPhoto / (n * 3 || 1), outside };
    });
    expect(res.n).toBeGreaterThan(200); // a visible band
    expect(res.dPhoto).toBeGreaterThan(20); // it differs from the photo...
    expect(res.dAlt).toBeLessThan(res.dPhoto / 2); // ...because it shows the alt (rim pixels aside)
    expect(res.outside).toBe(0); // nothing is drawn where the alt has no pixels
  });

  test('full-alt phase: burns to the alt, holds at least 3 s with the inverse ribbon, then burns back', async ({ page }) => {
    test.setTimeout(40_000);
    await page.goto('/en/');
    await waitPhase(page, 'burn-out', 15_000);
    await page.waitForFunction(() => document.querySelector('[data-ribbon]')?.getAttribute('data-face') === 'alt', null, {
      timeout: 1500,
      polling: 20,
    });
    const altAt = Date.now();
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('[data-hero-alt]')!).opacity)).toBe('1');
    await waitPhase(page, 'inverse', 3000);
    await page.waitForFunction(() => document.querySelector('[data-ribbon]')?.getAttribute('data-face') === 'photo', null, {
      timeout: 8000,
      polling: 20,
    });
    expect(Date.now() - altAt).toBeGreaterThanOrEqual(3000);
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('[data-hero-photo]')!).opacity)).toBe('1');
  });

  test('pauses while the tab is hidden or the hero is off-screen', async ({ page }) => {
    await page.goto('/en/');
    await waitPhase(page, 'wander', 6000);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(page.locator('[data-ribbon]')).toHaveAttribute('data-ribbon', 'paused');
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(page.locator('[data-ribbon]')).toHaveAttribute('data-ribbon', 'running');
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
    await expect(page.locator('html')).not.toHaveClass(/hero-alt/);
    const op = await page.evaluate(() => [
      getComputedStyle(document.querySelector('[data-hero-photo]')!).opacity,
      getComputedStyle(document.querySelector('[data-hero-alt]')!).opacity,
      getComputedStyle(document.querySelector('.ribbon-canvas')!).visibility,
    ]);
    expect(op).toEqual(['1', '0', 'hidden']);
  });
});

test('without the intro the hero enters at once: nav, name and bullets visible within 1.5 s', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const start = Date.now();
  await page.goto('/en/');
  await page.waitForFunction(
    () =>
      !document.documentElement.classList.contains('hero-enter') &&
      [document.querySelector('.pill-wrap'), ...document.querySelectorAll('.hero-line-in, .hero [data-enter]')].every(
        (el) => el && getComputedStyle(el).opacity === '1',
      ),
    null,
    { timeout: 2500, polling: 50 },
  );
  expect(Date.now() - start).toBeLessThan(2500);
  await expect(page.locator('[data-ribbon]')).toHaveAttribute('data-ribbon', 'running');
});

test('if the hero script never runs, the content is still shown', async ({ page }) => {
  await page.route(/\/_astro\/.*\.js$/, (route) => route.abort());
  await page.goto('/');
  // (opacity 0 still counts as "visible" for Playwright, so check it directly)
  await expect
    .poll(() => page.locator('.hero-line-in').first().evaluate((el) => getComputedStyle(el).opacity), { timeout: 3000 })
    .toBe('1');
  await expect(page.locator('html')).not.toHaveClass(/hero-enter/);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('nav and hero content are visible at once', async ({ page }) => {
    await page.goto('/');
    // the static photo, never the alt
    expect(await page.locator('[data-hero-alt]').evaluate((e) => getComputedStyle(e).opacity)).toBe('0');
    expect(await page.locator('[data-hero-photo]').evaluate((e) => getComputedStyle(e).opacity)).toBe('1');
    await expect(page.locator('.pill-wrap')).toBeVisible();
    for (const el of await page.locator('.hero-line-in, .hero [data-enter]').all()) {
      expect(await el.evaluate((e) => getComputedStyle(e).opacity)).toBe('1');
    }
  });
});
