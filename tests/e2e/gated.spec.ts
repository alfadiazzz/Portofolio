import { test, expect } from '@playwright/test';

const fixtures = process.env.CONTENT_FIXTURES === '1';
const IDS = ['experience', 'events', 'certificates', 'testimonials'] as const;

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem('intro-seen', '1');
    } catch {}
  });
});

const EMPTY_IN_REAL = IDS.filter((id) => id !== 'certificates');

test.describe('real build', () => {
  test.skip(fixtures, 'real build only');
  for (const path of ['/', '/en/']) {
    test(`empty gated sections absent from DOM and nav at ${path}`, async ({ page }) => {
      await page.goto(path);
      for (const id of EMPTY_IN_REAL) {
        await expect(page.locator(`#${id}`)).toHaveCount(0);
        await expect(page.locator(`nav a[href="#${id}"]`)).toHaveCount(0);
      }
    });
  }

  test('certificates: real entries, featured data & AI first, scans linked', async ({ page }) => {
    await page.goto('/en/');
    const cards = page.locator('#certificates [data-cert-card]');
    await expect(cards).toHaveCount(8);
    await expect(page.locator('nav a[href="#certificates"]').first()).toHaveCount(1);
    await expect(cards.first()).toHaveAttribute('data-category', 'Data & AI');
    await expect(cards.first()).toContainText('Dicoding Academy');
    await expect(page.locator('#certificates a[href="https://www.dicoding.com/certificates/GRX5J6VGKX0M"]')).toHaveCount(1);
    await expect(page.locator('#certificates a.cert-thumb')).toHaveCount(8);
    const res = await page.request.get('/certificates/dicoding-dasar-data-science.webp');
    expect(res.ok()).toBe(true);
    await page.goto('/');
    await expect(page.locator('#certificates [data-filter="Karier"]')).toHaveCount(1);
  });
});

test.describe('fixtures build', () => {
  test.skip(!fixtures, 'fixtures build only');

  test('all four sections render and are in the nav (en)', async ({ page }) => {
    await page.goto('/en/');
    for (const id of IDS) {
      await expect(page.locator(`#${id}`)).toHaveCount(1);
      await expect(page.locator(`nav a[href="#${id}"]`).first()).toHaveCount(1);
    }
  });

  test('localized strings (id)', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#experience [role=tab]').first()).toHaveText('Pendidikan');
    await expect(page.locator('#experience')).toContainText('Agu 2023 – sekarang');
    await page.goto('/en/');
    await expect(page.locator('#experience')).toContainText('Aug 2023 – present');
  });

  test('experience tabs: only types present, arrow keys switch panel', async ({ page }) => {
    await page.goto('/en/');
    const tabs = page.locator('#experience [role=tab]');
    await expect(tabs).toHaveCount(3);
    await expect(tabs.first()).toHaveAttribute('aria-selected', 'true');
    await tabs.first().scrollIntoViewIfNeeded();
    // inactive panels get `hidden` only once the island has hydrated
    await expect(page.locator('#experience [role=tabpanel][hidden]')).toHaveCount(2);
    await tabs.first().focus();
    await page.keyboard.press('ArrowRight');
    await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true');
    await expect(tabs.nth(1)).toBeFocused();
    const panel = page.locator('#experience [role=tabpanel]:visible');
    await expect(panel).toHaveCount(1);
    await expect(panel).toContainText('Fixture Org');
    await page.keyboard.press('End');
    await expect(tabs.nth(2)).toHaveAttribute('aria-selected', 'true');
    await expect(panel).toContainText('Fixture Club');
  });

  test('certificates: filter by category, link only when url', async ({ page }) => {
    await page.goto('/en/');
    const cards = page.locator('#certificates [data-cert-card]');
    await expect(cards).toHaveCount(2);
    await expect(page.locator('#certificates a[href="https://example.com/fixture-cert"]')).toHaveCount(1);
    const pill = page.locator('#certificates [data-filter="web"]');
    await pill.scrollIntoViewIfNeeded();
    await expect(async () => {
      await pill.click();
      await expect(pill).toHaveAttribute('aria-pressed', 'true');
    }).toPass();
    await expect(page.locator('#certificates [data-cert-card]:visible')).toHaveCount(1);
    await expect(page.locator('#certificates [data-filter-status]')).toHaveText('1 of 2 certificates');
  });

  test('testimonials render quotes', async ({ page }) => {
    await page.goto('/en/');
    await expect(page.locator('#testimonials blockquote')).toHaveCount(1);
    await expect(page.locator('#testimonials')).toContainText('Fixture Person');
  });

  test('events: 3D stage on desktop, flat grid on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/en/');
    await page.locator('#events').scrollIntoViewIfNeeded();
    await expect(page.locator('#events [data-events-stage].events--3d')).toHaveCount(1);
    await expect(page.locator('#events [data-event-card]')).toHaveCount(3);
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto('/en/');
    await page.locator('#events').scrollIntoViewIfNeeded();
    await expect(page.locator('#events [data-event-card]')).toHaveCount(3);
    await expect(page.locator('#events [data-events-stage].events--3d')).toHaveCount(0);
  });

  test('events: no 3D under reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/en/');
    await page.locator('#events').scrollIntoViewIfNeeded();
    await expect(page.locator('#events [data-event-card]')).toHaveCount(3);
    await expect(page.locator('#events [data-events-stage].events--3d')).toHaveCount(0);
  });
});
