import { test, expect, type Page } from '@playwright/test';

const fixtures = process.env.CONTENT_FIXTURES === '1';
const section = '#contact[data-hand-section]';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem('intro-seen', '1');
    } catch {}
  });
});

const toContact = (page: Page) => page.locator('#contact').evaluate((el) => el.scrollIntoView({ block: 'start' }));
const toTop = (page: Page) => page.evaluate(() => window.scrollTo(0, 0));

test('hand opens when scrolled to #contact and closes when scrolled back up', async ({ page }) => {
  await page.goto('/en/');
  await expect(page.locator(section)).toHaveAttribute('data-state', 'closed');
  await toContact(page);
  await expect(page.locator(section)).toHaveAttribute('data-state', 'open');
  await toTop(page);
  await expect(page.locator(section)).toHaveAttribute('data-state', 'closed');
});

test('layers move at different speeds while the section enters', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/en/');
  const y = (layer: string) =>
    page.locator(`${section} [data-hand-layer="${layer}"]`).evaluate((el) => parseFloat(el.style.translate.split(' ')[1] || '0'));
  await page.locator('#contact').evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + scrollY - innerHeight * 0.75));
  await expect.poll(() => y('front')).toBeGreaterThan(0);
  await page.waitForTimeout(800);
  const [b, a, f] = [await y('back'), await y('arm'), await y('front')];
  expect(b).toBeLessThan(a);
  expect(a).toBeLessThan(f);
});

test('the mail logo spins in 3D only while open', async ({ page }) => {
  await page.goto('/en/');
  await toContact(page);
  await expect(page.locator(section)).toHaveAttribute('data-state', 'open');
  const img = page.locator(`${section} [data-mail-logo] img`);
  await expect.poll(() => img.evaluate((el) => el.style.transform)).toContain('rotateY');
});

test('Enter on the mail logo glides to the contact fallback (real build) or form', async ({ page }) => {
  await page.goto('/en/');
  await toContact(page);
  await page.locator(`${section} [data-mail-logo]`).focus();
  await page.keyboard.press('Enter');
  const focused = await page.evaluate(() => document.activeElement?.closest('#contact') !== null && document.activeElement !== document.querySelector('[data-mail-logo]'));
  expect(focused).toBe(true);
});

test.describe('form build', () => {
  test.skip(!fixtures, 'fixtures build only (form needs a key)');
  test('clicking the mail logo focuses the name input', async ({ page }) => {
    await page.goto('/en/');
    await toContact(page);
    await expect(page.locator(section)).toHaveAttribute('data-state', 'open');
    await page.locator(`${section} [data-mail-logo]`).click();
    await expect(page.locator('#contact [data-contact-form-slot] input[name=name]')).toBeFocused();
  });
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('hand is open without scrolling, logo still, no parallax', async ({ page }) => {
    await page.goto('/en/');
    await expect(page.locator(section)).toHaveAttribute('data-state', 'open');
    expect(await page.evaluate(() => scrollY)).toBe(0);
    expect(await page.locator(`${section} [data-hand-layer="front"]`).evaluate((el) => el.style.translate)).toBe('');
    expect(await page.locator(`${section} [data-mail-logo] img`).evaluate((el) => el.style.transform)).toBe('');
  });
});

test.describe('phone', () => {
  test.use({ viewport: { width: 360, height: 740 } });
  test('no horizontal scroll at 360px; only the arm layer moves', async ({ page }) => {
    await page.goto('/en/');
    await page.locator('#contact').evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + scrollY - innerHeight * 0.6));
    await page.waitForTimeout(600);
    await toContact(page);
    await expect(page.locator(section)).toHaveAttribute('data-state', 'open');
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    expect(await page.locator(`${section} [data-hand-layer="front"]`).evaluate((el) => el.style.translate)).toBe('');
  });
});
