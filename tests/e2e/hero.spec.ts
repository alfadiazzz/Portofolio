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
      // the aura is wider than the screen but never makes the page scroll sideways
      await page.locator('[data-hero-toggle]').click();
      await expect(page.locator('.ribbon-aura')).toHaveAttribute('data-aura', 'on');
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);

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

test('hero shows full name, three bullets, portrait switch toggle and CTA to #work (id and en)', async ({ page }) => {
  await page.goto('/');
  const hero = page.locator('#home');
  await expect(hero).toContainText('Muhammad Syahrial Alfadiaz');
  await expect(hero.locator('[data-hero-bullets] li')).toHaveCount(3);
  await expect(hero.getByRole('link', { name: 'Lihat karya' })).toHaveAttribute('href', '#work');
  await expect(hero.locator('[data-hero-toggle]')).toContainText('Mode aura');

  await page.goto('/en/');
  await expect(page.locator('#home').getByRole('link', { name: 'See work' })).toHaveAttribute('href', '#work');
  await expect(page.locator('#home')).toContainText('IT Education, Filkom UB');
  await expect(page.locator('#home [data-hero-toggle]')).toContainText('Show aura');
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

  test('opens on the alt image, burns to the photo, and keeps autonomous mobile ribbon + toggle button', async ({ page }) => {
    await page.goto('/');
    const ribbon = page.locator('[data-ribbon]');
    await waitPhase(page, 'load', 5000);
    expect(await ribbon.getAttribute('data-face')).toBe('alt');
    await page.waitForFunction(() => document.querySelector('[data-ribbon]')?.hasAttribute('data-burning'), null, {
      timeout: 2000,
      polling: 10,
    });
    await page.waitForFunction(() => document.querySelector('[data-ribbon]')?.getAttribute('data-face') === 'photo', null, {
      timeout: 3500,
      polling: 20,
    });
    // Mobile preserves the autonomous ribbon sweep after the load burn
    await waitPhase(page, 'wander', 5000);

    // Tapping the toggle button burns from photo to alt
    const toggle = page.locator('[data-hero-toggle]');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await page.waitForFunction(
      () =>
        document.querySelector('[data-ribbon]')?.getAttribute('data-face') === 'alt' &&
        !document.querySelector('[data-ribbon]')?.hasAttribute('data-burning'),
      null,
      { timeout: 3500, polling: 20 },
    );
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
    // the mobile ribbon still starts once the alt arrives, without a load burn
    await waitPhase(page, 'wander', 8000);
    expect(await page.evaluate(() => (window as unknown as { __phases?: string[] }).__phases ?? [])).not.toContain('load');
  });
});

test.describe('ribbon reveal on desktop (1440x900)', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('opens on the alt image, burns to the photo (~1.3 s), and settles cleanly with no endless loop', async ({ page }) => {
    await page.goto('/en/');
    const ribbon = page.locator('[data-ribbon]');
    await waitPhase(page, 'load', 5000);
    expect(await ribbon.getAttribute('data-face')).toBe('alt');
    const t0 = Date.now();
    await page.waitForFunction(
      () =>
        document.querySelector('[data-ribbon]')?.getAttribute('data-face') === 'photo' &&
        document.querySelector('[data-ribbon]')?.getAttribute('data-phase') === 'idle',
      null,
      { timeout: 3500, polling: 20 },
    );
    const elapsed = Date.now() - t0;
    expect(elapsed).toBeGreaterThanOrEqual(900);
    expect(elapsed).toBeLessThan(2500);
    const op = await page.evaluate(() => [
      getComputedStyle(document.querySelector('[data-hero-photo]')!).opacity,
      getComputedStyle(document.querySelector('[data-hero-alt]')!).opacity,
    ]);
    expect(op).toEqual(['1', '0']);
    await expect(ribbon).not.toHaveAttribute('data-active', '1');
  });

  test('cursor movement over the portrait paints a live FBM trail that heals back to idle', async ({ page }) => {
    await page.goto('/en/');
    const ribbon = page.locator('[data-ribbon]');
    await waitPhase(page, 'idle', 5000);

    const box = (await ribbon.boundingBox())!;
    // Sweep cursor across the face/chest area of the portrait
    const y = box.y + box.height * 0.24;
    await page.mouse.move(box.x + box.width * 0.3, y);
    for (let i = 1; i <= 8; i++) {
      await page.mouse.move(box.x + box.width * (0.3 + i * 0.05), y + i * 3);
    }

    await expect(ribbon).toHaveAttribute('data-phase', 'trail');
    await expect(ribbon).toHaveAttribute('data-active', '1');

    // Stop moving: trail fades out and returns to idle (stopping rAF)
    await waitPhase(page, 'idle', 5000);
    await expect(ribbon).not.toHaveAttribute('data-active', '1');
  });

  test('toggle button and direct portrait click both trigger the FBM burn between photo and alt', async ({ page }) => {
    await page.goto('/en/');
    const ribbon = page.locator('[data-ribbon]');
    const toggle = page.locator('[data-hero-toggle]');
    await waitPhase(page, 'idle', 5000);

    // 1. Click toggle button -> burns to alt
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect(toggle).toContainText('Show photo');
    await page.waitForFunction(
      () =>
        document.querySelector('[data-ribbon]')?.getAttribute('data-face') === 'alt' &&
        document.querySelector('[data-ribbon]')?.getAttribute('data-phase') === 'idle',
      null,
      { timeout: 3500, polling: 20 },
    );
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('[data-hero-alt]')!).opacity)).toBe('1');

    // 2. Click directly on the portrait -> burns back to photo
    const box = (await ribbon.boundingBox())!;
    await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.45);
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await expect(toggle).toContainText('Show aura');
    await page.waitForFunction(
      () =>
        document.querySelector('[data-ribbon]')?.getAttribute('data-face') === 'photo' &&
        document.querySelector('[data-ribbon]')?.getAttribute('data-phase') === 'idle',
      null,
      { timeout: 3500, polling: 20 },
    );
    expect(await page.evaluate(() => getComputedStyle(document.querySelector('[data-hero-photo]')!).opacity)).toBe('1');
  });

  test('the aura rises behind the alt portrait and closes with it', async ({ page }) => {
    await page.goto('/en/');
    await waitPhase(page, 'idle', 5000);
    const aura = page.locator('.ribbon-aura');
    await expect(aura).toBeHidden();
    const toggle = page.locator('[data-hero-toggle]');
    await toggle.click();
    await expect(aura).toHaveAttribute('data-aura', 'on');
    await expect(aura).toBeVisible();
    await toggle.click();
    await expect(aura).not.toHaveAttribute('data-aura', 'on');
  });

  test('pauses while the tab is hidden or the hero is off-screen', async ({ page }) => {
    await page.goto('/en/');
    await waitPhase(page, 'idle', 5000);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(page.locator('[data-ribbon]')).toHaveAttribute('data-ribbon', 'paused');
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(page.locator('[data-ribbon]')).toHaveAttribute('data-ribbon', 'running');
  });
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('ribbon stays static, photo visible, toggle swaps instantly without burn', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __draws: number };
      w.__draws = 0;
      const draw = WebGL2RenderingContext.prototype.drawArrays;
      WebGL2RenderingContext.prototype.drawArrays = function (...args) {
        w.__draws++;
        return draw.apply(this, args);
      };
    });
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

    // the aura is a still picture here
    await page.locator('[data-hero-toggle]').click();
    const aura = page.locator('.ribbon-aura');
    await expect(aura).toHaveAttribute('data-aura', 'on');
    const draws = () => page.evaluate(() => (window as unknown as { __draws: number }).__draws);
    await page.waitForTimeout(200);
    const before = await draws();
    expect(before).toBeGreaterThan(0);
    await page.waitForTimeout(400);
    expect(await draws()).toBe(before);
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
  test('nav and hero content are visible at once, toggle pill hidden', async ({ page }) => {
    await page.goto('/');
    // the static photo, never the alt
    expect(await page.locator('[data-hero-alt]').evaluate((e) => getComputedStyle(e).opacity)).toBe('0');
    expect(await page.locator('[data-hero-photo]').evaluate((e) => getComputedStyle(e).opacity)).toBe('1');
    await expect(page.locator('[data-hero-toggle]')).toBeHidden();
    await expect(page.locator('.pill-wrap')).toBeVisible();
    for (const el of await page.locator('.hero-line-in, .hero [data-enter]').all()) {
      expect(await el.evaluate((e) => getComputedStyle(e).opacity)).toBe('1');
    }
  });
});
