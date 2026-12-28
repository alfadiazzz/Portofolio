import { test, expect, type Page } from '@playwright/test';

const fixtures = process.env.CONTENT_FIXTURES === '1';
const ENDPOINT = 'https://api.web3forms.com/submit';
const section = '#contact[data-hand-section]';
const envelope = `${section} [data-envelope]`;
const send = `${section} [data-send-message]`;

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

test('the envelope spins in 3D while the hand is open', async ({ page }) => {
  await page.goto('/en/');
  await toContact(page);
  await expect(page.locator(section)).toHaveAttribute('data-state', 'open');
  const cell = page.locator(`${envelope} .spin-cell`).first();
  await expect.poll(() => cell.evaluate((el) => el.style.transform)).toMatch(/^matrix3d/);
  const row = () => cell.evaluate((el) => el.style.getPropertyValue('--row'));
  const before = await row();
  await expect.poll(row).not.toBe(before);
});

test('Send message opens the hand first, then the letter; Escape puts it back and refocuses the button', async ({ page }) => {
  await page.goto('/en/');
  const btn = page.locator(send);
  await expect(btn).toHaveAttribute('aria-expanded', 'false');
  // scroll just enough to see the button while the grip is still closed
  await btn.evaluate((el) => el.scrollIntoView({ block: 'end' }));
  await btn.click();
  await expect(page.locator(envelope)).toHaveAttribute('data-envelope-state', 'letter-out');
  await expect(page.locator(section)).toHaveAttribute('data-state', 'open');
  const letter = page.locator('#contact-letter');
  await expect(letter).toHaveAttribute('role', 'dialog');
  await expect(letter).toHaveAttribute('aria-modal', 'true');
  await expect(letter).toHaveAttribute('aria-labelledby', /.+/);
  await expect(btn).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator(':focus')).toBeAttached();
  expect(await page.evaluate(() => !!document.activeElement?.closest('#contact-letter'))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(page.locator(envelope)).toHaveAttribute('data-envelope-state', 'closed');
  await expect(btn).toBeFocused();
  await expect(btn).toHaveAttribute('aria-expanded', 'false');
});

test('the letter grows straight to the centre: no off-centre frame, no jump', async ({ page }) => {
  await page.setViewportSize({ width: 1512, height: 860 });
  await page.goto('/en/');
  await toContact(page);
  await expect(page.locator(section)).toHaveAttribute('data-state', 'open');
  await page.waitForTimeout(600);
  // sample every frame from the click until the letter has settled
  const samples = page.evaluate(
    () =>
      new Promise<{ dx: number; out: boolean }[]>((done) => {
        const l = document.querySelector<HTMLElement>('[data-letter]')!;
        const env = document.querySelector<HTMLElement>('[data-envelope]')!;
        const mid = document.documentElement.clientWidth / 2;
        const got: { dx: number; out: boolean }[] = [];
        const t0 = performance.now();
        const tick = () => {
          const r = l.getBoundingClientRect();
          got.push({ dx: r.left + r.width / 2 - mid, out: env.dataset.envelopeState === 'letter-out' });
          if (performance.now() - t0 < 3500) requestAnimationFrame(tick);
          else done(got);
        };
        requestAnimationFrame(tick);
      }),
  );
  await page.locator(send).click();
  const got = await samples;
  const out = got.filter((g) => g.out);
  expect(out.length).toBeGreaterThan(10);
  for (const g of out) expect(Math.abs(g.dx)).toBeLessThan(24);
  // (a few px of slack: the viewport may or may not count a classic scrollbar)
  expect(Math.abs(out[out.length - 1].dx)).toBeLessThan(10);
  const box = await page.locator('#contact-letter').boundingBox();
  const vh = await page.evaluate(() => innerHeight);
  expect(Math.abs(box!.y + box!.height / 2 - vh / 2)).toBeLessThan(10);
});

test('the close button and the dimmed backdrop both close the letter', async ({ page }) => {
  await page.goto('/en/');
  await toContact(page);
  await page.locator(send).click();
  await expect(page.locator(envelope)).toHaveAttribute('data-envelope-state', 'letter-out');
  await page.locator('[data-letter-close]').click();
  await expect(page.locator(envelope)).toHaveAttribute('data-envelope-state', 'closed');
  await expect(page.locator(send)).toBeFocused();
  await page.locator(send).click();
  await expect(page.locator(envelope)).toHaveAttribute('data-envelope-state', 'letter-out');
  await page.waitForTimeout(800);
  await page.mouse.click(5, 5);
  await expect(page.locator(envelope)).toHaveAttribute('data-envelope-state', 'closed');
});

test('Enter on the envelope opens the letter', async ({ page }) => {
  await page.goto('/en/');
  await toContact(page);
  await expect(page.locator(section)).toHaveAttribute('data-state', 'open');
  await page.locator(envelope).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator(envelope)).toHaveAttribute('data-envelope-state', 'letter-out');
});

test.describe('form build', () => {
  test.skip(!fixtures, 'fixtures build only (form needs a key)');

  test('Send message → letter-out and the Name input is focused; Tab stays inside', async ({ page }) => {
    await page.goto('/en/');
    await toContact(page);
    await page.locator(send).click();
    await expect(page.locator(envelope)).toHaveAttribute('data-envelope-state', 'letter-out');
    const name = page.locator('#contact-letter input[name=name]');
    await expect(name).toBeFocused();
    for (let i = 0; i < 8; i++) await page.keyboard.press('Tab');
    expect(await page.evaluate(() => !!document.activeElement?.closest('#contact-letter'))).toBe(true);
  });

  test('Escape keeps what was typed for the next open', async ({ page }) => {
    await page.goto('/en/');
    await toContact(page);
    await page.locator(send).click();
    const name = page.locator('#contact-letter input[name=name]');
    await expect(name).toBeFocused();
    await name.fill('Ada');
    await page.keyboard.press('Escape');
    await expect(page.locator(envelope)).toHaveAttribute('data-envelope-state', 'closed');
    await page.locator(send).click();
    await expect(page.locator(envelope)).toHaveAttribute('data-envelope-state', 'letter-out');
    await expect(name).toHaveValue('Ada');
  });

  test('a successful send shows the sent text, puts the letter back and clears the form', async ({ page }) => {
    await page.route(ENDPOINT, (r) => r.fulfill({ status: 200, json: { success: true } }));
    await page.goto('/en/');
    await toContact(page);
    await page.locator(send).click();
    const form = page.locator('#contact-letter form');
    await expect(form).toHaveAttribute('data-hydrated', 'true');
    await form.locator('input[name=name]').fill('Ada');
    await form.locator('input[name=email]').fill('ada@example.com');
    await form.locator('textarea[name=message]').fill('Hello');
    await form.getByRole('button', { name: 'Send message' }).click();
    await expect(page.locator('#contact-letter [role=status]')).toContainText('Thanks');
    await expect(page.locator(envelope)).toHaveAttribute('data-envelope-state', 'closed', { timeout: 6000 });
    await expect(form.locator('input[name=name]')).toHaveValue('');
    await expect(page.locator(send)).toBeFocused();
  });

  test('a failed send keeps the letter open with the error', async ({ page }) => {
    await page.route(ENDPOINT, (r) => r.fulfill({ status: 500, json: { success: false } }));
    await page.goto('/en/');
    await toContact(page);
    await page.locator(send).click();
    const form = page.locator('#contact-letter form');
    await expect(form).toHaveAttribute('data-hydrated', 'true');
    await form.locator('input[name=name]').fill('Ada');
    await form.locator('input[name=email]').fill('ada@example.com');
    await form.locator('textarea[name=message]').fill('Hello');
    await form.getByRole('button', { name: 'Send message' }).click();
    await expect(page.locator('#contact-letter [role=status]')).toContainText(/could not/i);
    await page.waitForTimeout(2000);
    await expect(page.locator(envelope)).toHaveAttribute('data-envelope-state', 'letter-out');
  });
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('hand is open without scrolling; Send message shows the letter at once; nothing spins', async ({ page }) => {
    await page.goto('/en/');
    await expect(page.locator(section)).toHaveAttribute('data-state', 'open');
    expect(await page.evaluate(() => scrollY)).toBe(0);
    expect(await page.locator(`${section} [data-hand-layer="front"]`).evaluate((el) => el.style.translate)).toBe('');
    expect(await page.locator(`${envelope} .spin-cell`).first().evaluate((el) => el.style.transform)).toBe('');
    await page.locator(send).click();
    await expect(page.locator(envelope)).toHaveAttribute('data-envelope-state', 'letter-out', { timeout: 500 });
    await expect(page.locator('#contact-letter .letter-body')).toBeVisible();
  });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('the letter content sits visible under Send message', async ({ page }) => {
    await page.goto('/en/');
    const body = page.locator('#contact-letter .letter-body');
    await expect(body).toBeVisible();
    const [b, l] = [await page.locator(send).boundingBox(), await page.locator('#contact-letter').boundingBox()];
    expect(l!.y).toBeGreaterThan(b!.y);
    if (fixtures) await expect(page.locator('#contact-letter input[name=name]')).toBeVisible();
  });
});

test.describe('phone', () => {
  test.use({ viewport: { width: 360, height: 740 } });
  test('no horizontal scroll at 360px, letter open or not; only the arm layer moves', async ({ page }) => {
    await page.goto('/en/');
    await toContact(page);
    await expect(page.locator(section)).toHaveAttribute('data-state', 'open');
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(await overflow()).toBeLessThanOrEqual(0);
    expect(await page.locator(`${section} [data-hand-layer="front"]`).evaluate((el) => el.style.translate)).toBe('');
    await page.locator(send).click();
    await expect(page.locator(envelope)).toHaveAttribute('data-envelope-state', 'letter-out');
    expect(await overflow()).toBeLessThanOrEqual(0);
  });
});
