import { test, expect, type Page } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem('intro-seen', '1');
    } catch {}
  });
});

async function lanyardReady(page: Page) {
  await page.locator('#about').scrollIntoViewIfNeeded();
  await page.waitForSelector('[data-lanyard][data-ready="true"]');
}

test('about: heading has italic em and body text renders', async ({ page }) => {
  await page.goto('/en/');
  const em = page.locator('#about h2 em');
  await expect(em).toHaveText('findings');
  expect(await em.evaluate((e) => getComputedStyle(e).fontStyle)).toBe('italic');
  await expect(page.locator('#about')).toContainText('Universitas Brawijaya');
  await expect(page.locator('#about [data-lanyard-card]')).toContainText('Muhammad Syahrial Alfadiaz');
});

test('about: SSR card is front-facing before hydration', async ({ request }) => {
  const html = await (await request.get('/')).text();
  expect(html).toMatch(/data-lanyard-card[^>]*data-side="front"/);
});

test('about: card flips on click and keyboard', async ({ page }) => {
  await page.goto('/en/');
  await lanyardReady(page);
  const card = page.locator('#about [data-lanyard-card]');
  await expect(card).toHaveAttribute('data-side', 'front');
  await card.click();
  await expect(card).toHaveAttribute('data-side', 'back');
  await card.focus();
  await page.keyboard.press('Enter');
  await expect(card).toHaveAttribute('data-side', 'front');
  await page.keyboard.press('Space');
  await expect(card).toHaveAttribute('data-side', 'back');
});

test('about: dragging swings the card and does not flip it', async ({ page }) => {
  await page.goto('/en/');
  await lanyardReady(page);
  const card = page.locator('#about [data-lanyard-card]');
  await expect(page.locator('[data-lanyard]')).toHaveAttribute('data-physics', 'on');
  const before = await card.boundingBox();
  const cx = before!.x + before!.width / 2;
  const cy = before!.y + before!.height / 2;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + 120, cy - 20, { steps: 8 });
  const dragged = await card.boundingBox();
  expect(Math.abs(dragged!.x - before!.x)).toBeGreaterThan(40);
  await page.mouse.up();
  await expect(card).toHaveAttribute('data-side', 'front');
});

test('about: viewport 1280 -> 360 -> 1280 toggles physics and the card still flips', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/en/');
  await lanyardReady(page);
  const lanyard = page.locator('[data-lanyard]');
  const card = page.locator('#about [data-lanyard-card]');
  const flipAndBack = async () => {
    const before = await card.getAttribute('data-side');
    await card.click();
    await expect(card).not.toHaveAttribute('data-side', before!);
  };
  await expect(lanyard).toHaveAttribute('data-physics', 'on');
  await flipAndBack();
  await page.setViewportSize({ width: 360, height: 740 });
  await expect(lanyard).toHaveAttribute('data-physics', 'off');
  await card.scrollIntoViewIfNeeded();
  await flipAndBack();
  // static pose stays centred in the stage
  const box = await card.boundingBox();
  const stage = await lanyard.boundingBox();
  expect(Math.abs(box!.x + box!.width / 2 - (stage!.x + stage!.width / 2))).toBeLessThan(60);
  await page.setViewportSize({ width: 1280, height: 900 });
  await expect(lanyard).toHaveAttribute('data-physics', 'on');
  await card.scrollIntoViewIfNeeded();
  await flipAndBack();
});

test.describe('mobile', () => {
  test.use({ viewport: { width: 360, height: 740 } });
  test('about: static card, still flips, no overflow', async ({ page }) => {
    await page.goto('/en/');
    await lanyardReady(page);
    await expect(page.locator('[data-lanyard]')).toHaveAttribute('data-physics', 'off');
    await page.locator('#about [data-lanyard-card]').click();
    await expect(page.locator('#about [data-lanyard-card]')).toHaveAttribute('data-side', 'back');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('about: no physics under reduced motion, flip still works', async ({ page }) => {
    await page.goto('/en/');
    await lanyardReady(page);
    await expect(page.locator('[data-lanyard]')).toHaveAttribute('data-physics', 'off');
    await page.locator('#about [data-lanyard-card]').click();
    await expect(page.locator('#about [data-lanyard-card]')).toHaveAttribute('data-side', 'back');
  });
});
