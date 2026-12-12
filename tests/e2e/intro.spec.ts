import { test, expect, type Page } from '@playwright/test';

/** Islands hydrated and their effects (key handlers) attached. */
async function hydrated(page: Page) {
  await page.waitForFunction(() => !document.querySelector('astro-island[ssr]:not([client="visible"])'));
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}

const overlay = '[data-intro]';

test.describe('intro without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('page content is visible and the overlay never shows', async ({ page }) => {
    await page.goto('/');
    const name = page.locator('main h1');
    await expect(name).toBeVisible();
    await expect(name).toContainText('ALFADIAZ');
    await expect(page.locator('[data-hero-photo]')).toBeVisible();
    await expect(page.locator(overlay)).toBeHidden();
    await expect(page.locator('html')).not.toHaveClass(/intro-pending/);
  });
});

test.describe('intro with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('overlay is gone within 500 ms', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator(overlay)).toBeHidden({ timeout: 500 });
    await expect(page.locator('main h2').first()).toBeVisible();
  });
});

test('overlay plays once, then is gone and not shown again this session', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const start = Date.now();
  await page.goto('/');
  await page.waitForTimeout(Math.max(0, 200 - (Date.now() - start)));
  await expect(page.locator(overlay)).toBeVisible();
  await expect(page.locator('html')).toHaveClass(/intro-pending/);
  // poll often: expect()'s back-off would only look again after the 4 s budget
  await page.waitForFunction(() => !document.documentElement.classList.contains('intro-pending'), null, {
    timeout: 4000 - (Date.now() - start),
    polling: 50,
  });
  await expect(page.locator(overlay)).toBeHidden();
  expect(await page.evaluate(() => sessionStorage.getItem('intro-seen'))).toBe('1');

  await page.goto('/en/');
  await expect(page.locator('html')).not.toHaveClass(/intro-pending/);
  await expect(page.locator(overlay)).toBeHidden();
  expect(errors).toEqual([]);
});

test('skip button removes the overlay immediately', async ({ page }) => {
  await page.goto('/');
  const skip = page.getByRole('button', { name: 'Lewati' });
  await expect(skip).toBeVisible();
  await hydrated(page);
  await skip.click();
  await expect(page.locator(overlay)).toBeHidden({ timeout: 300 });
  await expect(page.locator('html')).not.toHaveClass(/intro-pending/);
});

test('Escape skips the intro', async ({ page }) => {
  await page.goto('/en/');
  await expect(page.getByRole('button', { name: 'Skip' })).toBeVisible();
  await hydrated(page);
  await page.keyboard.press('Escape');
  await expect(page.locator(overlay)).toBeHidden({ timeout: 300 });
});

test('page scroll is locked while the intro shows', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator(overlay)).toBeVisible();
  const overflow = await page.evaluate(() => getComputedStyle(document.documentElement).overflow);
  expect(overflow).toBe('hidden');
});

test('if the intro script never loads, the safety timeout uncovers the page', async ({ page }) => {
  await page.route(/\/_astro\/.*\.js$/, (route) => route.abort());
  await page.goto('/');
  await expect(page.locator('html')).toHaveClass(/intro-pending/);
  await expect(page.locator(overlay)).toBeHidden({ timeout: 4500 });
  await expect(page.locator('main h2').first()).toBeVisible();
});

test('slow script load: the first frame shows at once and the page is uncovered within 4 s', async ({ page }) => {
  // No island script arrives before 1.5 s after navigation, like a slow phone connection.
  let start = Date.now();
  await page.route(/\/_astro\/.*\.js$/, async (route) => {
    await new Promise((r) => setTimeout(r, Math.max(0, start + 1500 - Date.now())));
    await route.continue();
  });
  // Page-side clock: when the overlay stops covering the page (intro-pending removed).
  await page.addInitScript(() => {
    const w = window as unknown as { __uncoveredAt?: number };
    // documentElement does not exist yet when init scripts run: watch the whole document.
    new MutationObserver(() => {
      const html = document.documentElement;
      if (w.__uncoveredAt === undefined && html.classList.contains('js') && !html.classList.contains('intro-pending'))
        w.__uncoveredAt = performance.now();
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ['class'] });
  });
  start = Date.now();
  await page.goto('/', { waitUntil: 'commit' });
  await expect(page.locator('html')).toHaveClass(/intro-pending/);
  // before any script has run, the CSS letter build already shows the slab (not a blank white page)
  await expect
    .poll(() => page.locator('.intro-cover-top').evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).d), {
      timeout: 1400,
    })
    .toBeLessThan(0.9);
  // Measured on the page's own clock (from navigation start), so test-runner latency under a
  // parallel run does not count against the 4 s budget.
  await expect(page.locator(overlay)).toBeHidden({ timeout: 6000 });
  await expect(page.locator('html')).not.toHaveClass(/intro-pending/);
  const at = await page.evaluate(() => (window as unknown as { __uncoveredAt?: number }).__uncoveredAt ?? Infinity);
  expect(at).toBeLessThan(4000);
});

test('with storage blocked the theme toggle works and the intro plays only once, without errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const blocked = () => {
      throw new DOMException('The operation is insecure.', 'SecurityError');
    };
    Object.defineProperty(window, 'localStorage', { configurable: true, get: blocked });
    Object.defineProperty(window, 'sessionStorage', { configurable: true, get: blocked });
  });

  await page.goto('/');
  expect(await page.evaluate(() => { try { return typeof sessionStorage; } catch { return 'blocked'; } })).toBe('blocked');
  await expect(page.locator('html')).toHaveClass(/intro-pending/);
  await expect(page.locator(overlay)).toBeHidden({ timeout: 4000 });
  await expect(page.locator('html')).not.toHaveClass(/intro-pending/);
  await hydrated(page);

  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await page.locator('[data-theme-toggle]').click();
  await expect(html).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#f1f1ee');

  await page.goto('/en/');
  await expect(page.locator('html')).not.toHaveClass(/intro-pending/);
  await expect(page.locator(overlay)).toBeHidden();
  await page.goto('/');
  await expect(page.locator('html')).not.toHaveClass(/intro-pending/);
  await hydrated(page);
  expect(errors).toEqual([]);
});

test('project pages never play the intro or load its animation code', async ({ page }) => {
  const scripts: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('/_astro/')) scripts.push(r.url());
  });
  await page.goto('/projects/olist-ecommerce-analytics/');
  await expect(page.locator('html')).not.toHaveClass(/intro-pending/);
  await expect(page.locator(overlay)).toHaveCount(0);
  await page.waitForLoadState('networkidle');
  expect(scripts.filter((u) => /Intro/.test(u))).toEqual([]);
});

test('the animation code is not loaded once the intro was seen', async ({ page }) => {
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem('intro-seen', '1');
    } catch {}
  });
  const scripts: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('/_astro/')) scripts.push(r.url());
  });
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  expect(scripts.some((u) => /IntroGate/.test(u))).toBe(true);
  expect(scripts.filter((u) => /IntroA/.test(u))).toEqual([]);
});

test('intro photo is not requested once the intro was seen (project page has no hero)', async ({ page }) => {
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem('intro-seen', '1');
    } catch {}
  });
  const photoRequests: string[] = [];
  page.on('request', (r) => {
    if (r.url().includes('/hero/photo.png')) photoRequests.push(r.url());
  });
  await page.goto('/en/projects/olist-ecommerce-analytics/');
  await page.waitForLoadState('networkidle');
  expect(photoRequests).toHaveLength(0);
  await expect(page.locator('.intro-photo')).toHaveCount(0);
});

test.describe('reduced-motion intro is plain white', () => {
  test.use({ reducedMotion: 'reduce' });
  test('no photo inside the overlay', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('[data-intro] .intro-photo')).toHaveCount(0);
  });
});

/** Luminance (0–255) of the screenshot pixel at (x, y). */
async function lumaAt(page: Page, x: number, y: number): Promise<number> {
  const png = await page.screenshot();
  return page.evaluate(
    async ({ b64, x, y }) => {
      const img = new Image();
      img.src = `data:image/png;base64,${b64}`;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      const g = c.getContext('2d')!;
      g.drawImage(img, 0, 0);
      const [r, gg, b] = g.getImageData(Math.round(x), Math.round(y), 1, 1).data;
      return 0.2126 * r + 0.7152 * gg + 0.0722 * b;
    },
    { b64: png.toString('base64'), x, y },
  );
}

test.describe('hand-off to the live hero', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('the A starts blank, then its legs open onto the real hero, whose photo rises into place', async ({ page }) => {
    await page.goto('/en/');
    await expect(page.locator(overlay)).toBeVisible();
    // the overlay never carries its own copy of the photo
    await expect(page.locator('[data-intro] img')).toHaveCount(0);
    // with the intro the hero opens on the photo itself (not the alt), preloaded by the head script
    await expect(page.locator('html')).not.toHaveClass(/hero-alt/);
    await expect(page.locator('link[rel="preload"][data-intro-photo]')).toHaveCount(1);

    const photo = page.locator('[data-hero-photo]');
    const visual = page.locator('.hero-visual');
    // while the letter is still small, the corners are the overlay's white
    await page.waitForFunction(() => document.querySelector('[data-intro]')?.getAttribute('data-phase') === 'zoom', null, {
      timeout: 4000,
      polling: 20,
    });
    expect(await lumaAt(page, 8, 892)).toBeGreaterThan(200);
    expect(await lumaAt(page, 1400, 892)).toBeGreaterThan(200);

    // fully zoomed (overlay not yet faded): the page shows through the letter, the photo still a
    // little low and blurred
    await page.waitForFunction(() => document.querySelector('[data-intro]')?.getAttribute('data-phase') === 'reveal', null, {
      timeout: 4000,
      polling: 20,
    });
    await expect(page.locator('html')).toHaveClass(/intro-pending/);
    const during = (await photo.boundingBox())!;
    expect(await page.locator('[data-ribbon]').getAttribute('data-face')).not.toBe('alt');
    expect(await visual.evaluate((el) => getComputedStyle(el).filter)).toMatch(/blur/);
    expect(await lumaAt(page, 8, 892)).toBeLessThan(200); // the corner is the page now, not white

    await expect(page.locator(overlay)).toBeHidden({ timeout: 2000 });
    const after = (await photo.boundingBox())!;
    // it rose into its own place and sharpened; nothing is left on the element
    expect(during.y).toBeGreaterThan(after.y + 4);
    expect(await visual.evaluate((el) => [getComputedStyle(el).transform, getComputedStyle(el).filter])).toEqual([
      'none',
      'none',
    ]);
    await expect(page.locator('[data-ribbon]')).toHaveAttribute('data-face', 'photo', { timeout: 2000 });
    const face = { x: after.x + after.width * 0.48, y: after.y + after.height * 0.22 };
    const lum = await lumaAt(page, face.x, face.y);
    expect(lum).toBeGreaterThan(60); // a photo pixel (skin), not the page background...
    expect(lum).toBeLessThan(235); // ...nor white
  });

  test('skipping mid-zoom leaves the photo in place and sharp', async ({ page }) => {
    await page.goto('/en/');
    await page.waitForFunction(() => document.querySelector('[data-intro]')?.getAttribute('data-phase') === 'zoom', null, {
      timeout: 4000,
      polling: 20,
    });
    await page.keyboard.press('Escape');
    await expect(page.locator(overlay)).toBeHidden({ timeout: 300 });
    expect(
      await page.locator('.hero-visual').evaluate((el) => [getComputedStyle(el).transform, getComputedStyle(el).filter]),
    ).toEqual(['none', 'none']);
  });

  test('the ribbon waits for the intro, then the hero enters within 1.5 s of the intro ending', async ({ page }) => {
    await page.goto('/en/');
    await expect(page.locator('html')).toHaveClass(/intro-pending/);
    await expect(page.locator('html')).toHaveClass(/hero-enter/);
    const ribbon = page.locator('[data-ribbon]');
    // hydrated during the intro, but holding its first sweep back
    await expect(ribbon).toHaveAttribute('data-ribbon', 'waiting', { timeout: 3000 });
    // the name and the nav are hidden under the overlay
    expect(await page.locator('.hero-line-in').first().evaluate((el) => getComputedStyle(el).opacity)).toBe('0');

    await page.waitForFunction(() => !document.documentElement.classList.contains('intro-pending'), null, { timeout: 4000 });
    const ended = Date.now();
    await expect(ribbon).toHaveAttribute('data-ribbon', 'running');
    await page.waitForFunction(
      () => {
        const els = [
          document.querySelector('.pill-wrap'),
          ...document.querySelectorAll('.hero-line-in, .hero [data-enter]'),
        ] as Element[];
        return els.every((el) => {
          const cs = getComputedStyle(el);
          return cs.opacity === '1' && (cs.transform === 'none' || new DOMMatrix(cs.transform).isIdentity);
        });
      },
      null,
      { timeout: 1500, polling: 50 },
    );
    expect(Date.now() - ended).toBeLessThanOrEqual(1500);
    await expect(page.locator('main h1')).toBeVisible();
  });
});
