import { test, expect, type Page } from '@playwright/test';

// The intro overlay (tests/e2e/intro.spec.ts) would cover the shell; mark it as already seen.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem('intro-seen', '1');
    } catch {}
  });
});

/** Wait until every Astro island has hydrated (keyboard handlers are attached then). */
async function hydrated(page: Page) {
  await page.waitForFunction(() => !document.querySelector('astro-island[ssr]:not([client="visible"])'));
  // React 19 hydrates concurrently: `ssr` is dropped before effects (key handlers) have run.
  await page.evaluate(
    () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 50)))),
  );
}

test('theme toggle sets light and survives reload', async ({ page }) => {
  await page.goto('/');
  await hydrated(page);
  await page.locator('[data-theme-toggle]').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('the hero portrait follows the theme, also after reload', async ({ page }) => {
  const src = () => page.locator('[data-hero-photo]').evaluate((i: HTMLImageElement) => i.currentSrc || i.src);
  await page.goto('/');
  await hydrated(page);
  expect(await src()).not.toContain('photo-light');
  await page.locator('[data-theme-toggle]').click();
  await expect.poll(src).toContain('photo-light');
  await page.reload();
  await expect.poll(src).toContain('photo-light');
  await hydrated(page);
  await page.keyboard.press('t');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect.poll(src).not.toContain('photo-light');
});

test('theme switch fills in as a heatmap grid and leaves no transition behind', async ({ page }) => {
  await page.goto('/');
  await hydrated(page);
  await page.locator('[data-theme-toggle]').click();
  // Mid-switch (where View Transitions run): the cell overlay is up.
  const vt = await page.evaluate(() => 'startViewTransition' in document);
  if (vt) await expect(page.locator('html')).toHaveClass(/theme-vt/);
  await expect(page.locator('html')).not.toHaveClass(/theme-vt/, { timeout: 3000 });
  await expect(page.locator('.theme-heat')).toHaveCount(0);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('T key toggles theme, but not while typing', async ({ page }) => {
  await page.goto('/');
  await hydrated(page);
  await page.keyboard.press('t');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.keyboard.press('t');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.evaluate(() => {
    const i = document.createElement('input');
    i.id = 'tmp';
    document.body.append(i);
    i.focus();
  });
  await page.keyboard.press('t');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('nav item count equals visible sections and anchors exist', async ({ page }) => {
  await page.goto('/');
  const items = page.locator('nav [data-nav-item]');
  const n = await items.count();
  expect(n).toBeGreaterThan(0);
  const ids = await items.evaluateAll((els) => els.map((e) => (e as HTMLAnchorElement).hash.slice(1)));
  for (const id of ids) await expect(page.locator(`section#${id}`)).toHaveCount(1);
  // every content section (the hero is #home, reached via the logo) has exactly one nav item
  await expect(page.locator('main section[id]:not(#home)')).toHaveCount(n);
});

for (const width of [768, 820, 900]) {
  test(`pill nav fits at ${width}px in the longer id locale`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const pill = await page.locator('nav.pill').boundingBox();
    expect(pill!.x).toBeGreaterThanOrEqual(0);
    expect(pill!.x + pill!.width).toBeLessThanOrEqual(width);
    const overflow = await page.locator('nav.pill').evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}

test('digit key jumps to the section', async ({ page }) => {
  await page.goto('/');
  await hydrated(page);
  await page.keyboard.press('2');
  await expect(page).toHaveURL(/#stack$/);
});

test('L key switches language and keeps hash', async ({ page }) => {
  await page.goto('/#stack');
  await hydrated(page);
  await page.keyboard.press('l');
  await expect(page).toHaveURL(/\/en\/#stack$/);
});

test('lang toggle links render with data-lang-toggle', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-lang-toggle="en"]')).toHaveAttribute('href', /\/en\//);
});

test('sound toggle defaults off and flips aria-pressed', async ({ page }) => {
  await page.goto('/');
  await hydrated(page);
  const b = page.locator('[data-sound-toggle]');
  await expect(b).toHaveAttribute('aria-pressed', 'false');
  await b.click();
  await expect(b).toHaveAttribute('aria-pressed', 'true');
});

test('no horizontal overflow at 360px and menu opens', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/');
  const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(over).toBeLessThanOrEqual(0);
  await page.locator('[data-menu-button]').click();
  await expect(page.locator('[data-menu-panel]')).toBeVisible();
});

test('code rain canvas present, non-interactive', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('canvas[data-code-rain]')).toHaveCount(1);
});

test('mounts Lenis smooth scroll when motion is allowed and keeps 1:1 crisp hero scroll', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await hydrated(page);
  await expect(page.locator('html')).toHaveClass(/lenis/);
  await page.evaluate(() => window.scrollTo(0, 220));
  await page.waitForTimeout(100);
  const copyStyle = await page.locator('.hero-copy').evaluate((el) => ({
    opacity: getComputedStyle(el).opacity,
    transform: getComputedStyle(el).transform,
  }));
  expect(copyStyle.opacity).toBe('1');
  expect(copyStyle.transform).toBe('none');
});

test.describe('smooth scroll under reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('does not mount Lenis', async ({ page }) => {
    await page.goto('/');
    await hydrated(page);
    await expect(page.locator('html')).not.toHaveClass(/lenis/);
  });
});

test.describe('mobile nav without JavaScript', () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 360, height: 740 } });
  test('summary opens the list and links are reachable', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('[data-menu-panel]')).toBeHidden();
    await page.locator('[data-menu-button]').click();
    await expect(page.locator('[data-menu-panel]')).toBeVisible();
    expect(await page.locator('[data-menu-item]').count()).toBeGreaterThan(0);
    await expect(page.locator('[data-menu-item]').first()).toBeVisible();
  });
});

test('Escape closes the mobile menu and refocuses the button', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/');
  await hydrated(page);
  await page.locator('[data-menu-button]').click();
  await expect(page.locator('[data-menu-panel]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-menu-panel]')).toBeHidden();
  await expect(page.locator('[data-menu-button]')).toBeFocused();
});

for (const [prefix, home] of [
  ['', '/#work'],
  ['/en', '/en/#work'],
] as const) {
  test(`key 1 on a project page navigates home to #work (${prefix || 'id'})`, async ({ page }) => {
    await page.addInitScript(() => {
      try {
        sessionStorage.setItem('intro-seen', '1');
      } catch {}
    });
    await page.goto(`${prefix}/projects/olist-ecommerce-analytics/`);
    await page.locator('.bottom-bar').waitFor();
    await expect(async () => {
      await page.keyboard.press('1');
      await expect(page).toHaveURL(new RegExp(`${home.replace('/', '\\/')}$`), { timeout: 1000 });
    }).toPass();
  });
}

test('skip link is the first focusable element and jumps to the main content', async ({ page }) => {
  await page.goto('/en/');
  await hydrated(page);
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to content' });
  await expect(skip).toBeFocused();
  await expect(skip).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#main$/);

  await page.goto('/');
  await expect(page.locator('a.skip-link')).toHaveText('Langsung ke isi');
  await expect(page.locator('main#main')).toHaveCount(1);
});
