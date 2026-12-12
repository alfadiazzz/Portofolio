import { test, expect, type Page } from '@playwright/test';

const fixtures = process.env.CONTENT_FIXTURES === '1';
const ENDPOINT = 'https://api.web3forms.com/submit';

/** Opens the letter (the form) from the "Send message" button under the hand. */
async function openLetter(page: Page) {
  const send = page.locator('#contact [data-send-message]');
  await send.scrollIntoViewIfNeeded();
  await send.click();
  await expect(page.locator('#contact [data-envelope]')).toHaveAttribute('data-envelope-state', 'letter-out');
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem('intro-seen', '1');
    } catch {}
  });
});

test.describe('real build (no key, owner email)', () => {
  test.skip(fixtures, 'real build only');
  for (const path of ['/', '/en/']) {
    test(`no form, mailto and social links, marquee and footer at ${path}`, async ({ page }) => {
      await page.goto(path);
      await expect(page.locator('#contact form')).toHaveCount(0);
      await expect(page.locator('#contact a[href="https://github.com/alfadiazzz"]')).toHaveCount(1);
      await expect(page.locator('#contact a[href="mailto:alfadiazzz27@gmail.com"]')).toHaveCount(1);
      await expect(page.locator('#contact a[href="https://www.linkedin.com/in/syahrialalfadiaz/"]')).toContainText('Syahrial Alfadiaz');
      await expect(page.locator('#contact a[href="https://www.instagram.com/alfadiass/"]')).toContainText('alfadiass');
      await expect(page.locator('.marquee')).toHaveCount(1);
      await expect(page.locator('footer a[href="#top"]')).toHaveCount(1);
    });
  }

  test('marquee duplicate is hidden from assistive tech; paused under reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/en/');
    await expect(page.locator('.marquee [aria-hidden="true"]').first()).toBeAttached();
    const state = await page.locator('.marquee-track').evaluate((el) => getComputedStyle(el).animationPlayState);
    expect(state).toBe('paused');
  });

  test('project page has the footer too', async ({ page }) => {
    await page.goto('/en/');
    const href = await page.locator('a[href*="/projects/"]').first().getAttribute('href');
    await page.goto(href!);
    await expect(page.locator('footer')).toHaveCount(1);
  });
});

test.describe('fixtures build (key set)', () => {
  test.skip(!fixtures, 'fixtures build only');

  test('empty submit shows errors and makes no request', async ({ page }) => {
    let requests = 0;
    await page.route(ENDPOINT, (r) => {
      requests++;
      return r.fulfill({ status: 200, json: { success: true } });
    });
    await page.goto('/en/');
    await openLetter(page);
    const form = page.locator('#contact form');
    await expect(form).toHaveAttribute('data-hydrated', 'true');
    await form.getByRole('button', { name: 'Send message' }).click();
    await expect(form.locator('[data-error]')).toHaveCount(3);
    await expect(form.locator('input[name=name]')).toHaveAttribute('aria-invalid', 'true');
    expect(requests).toBe(0);
  });

  test('invalid email shows a format error', async ({ page }) => {
    await page.goto('/en/');
    await openLetter(page);
    const form = page.locator('#contact form');
    await expect(form).toHaveAttribute('data-hydrated', 'true');
    await form.locator('input[name=name]').fill('Ada');
    await form.locator('input[name=email]').fill('nope');
    await form.locator('textarea[name=message]').fill('Hello');
    await form.getByRole('button', { name: 'Send message' }).click();
    await expect(form.locator('[data-error]')).toHaveCount(1);
    await expect(form.locator('input[name=email]')).toHaveAttribute('aria-invalid', 'true');
  });

  test('valid submit posts JSON and shows success', async ({ page }) => {
    let body: any = null;
    await page.route(ENDPOINT, async (r) => {
      body = r.request().postDataJSON();
      await r.fulfill({ status: 200, json: { success: true } });
    });
    await page.goto('/en/');
    await openLetter(page);
    const form = page.locator('#contact form');
    await expect(form).toHaveAttribute('data-hydrated', 'true');
    await form.locator('input[name=name]').fill('Ada');
    await form.locator('input[name=email]').fill('ada@example.com');
    await form.locator('textarea[name=message]').fill('Hello there');
    await form.getByRole('button', { name: 'Send message' }).click();
    await expect(page.locator('#contact [role=status]')).toContainText('Thanks');
    expect(body).toMatchObject({ access_key: 'test-key', name: 'Ada', email: 'ada@example.com', message: 'Hello there' });
    // the form is cleared after a successful send
    await expect(form.locator('input[name=name]')).toHaveValue('');
    await expect(form.locator('textarea[name=message]')).toHaveValue('');
  });

  test('no-JS redirect field points back to this page once hydrated', async ({ page }) => {
    await page.goto('/en/');
    await openLetter(page);
    const form = page.locator('#contact form');
    await expect(form).toHaveAttribute('data-hydrated', 'true');
    await expect(form.locator('input[name=redirect]')).toHaveValue('http://127.0.0.1:4322/en/#contact');
  });

  test('typing in a field clears its error', async ({ page }) => {
    await page.goto('/en/');
    await openLetter(page);
    const form = page.locator('#contact form');
    await expect(form).toHaveAttribute('data-hydrated', 'true');
    await form.getByRole('button', { name: 'Send message' }).click();
    await expect(form.locator('[data-error]')).toHaveCount(3);
    await form.locator('input[name=name]').fill('Ada');
    await expect(form.locator('[data-error]')).toHaveCount(2);
    await expect(form.locator('input[name=name]')).not.toHaveAttribute('aria-invalid', 'true');
  });

  for (const [what, handler] of [
    ['network error', (r: any) => r.abort()],
    ['non-JSON response', (r: any) => r.fulfill({ status: 502, contentType: 'text/html', body: '<h1>Bad gateway</h1>' })],
  ] as const) {
    test(`${what} shows the failure message`, async ({ page }) => {
      await page.route(ENDPOINT, handler);
      await page.goto('/en/');
      await openLetter(page);
      const form = page.locator('#contact form');
      await expect(form).toHaveAttribute('data-hydrated', 'true');
      await form.locator('input[name=name]').fill('Ada');
      await form.locator('input[name=email]').fill('ada@example.com');
      await form.locator('textarea[name=message]').fill('Hello');
      await form.getByRole('button', { name: 'Send message' }).click();
      await expect(page.locator('#contact [role=status]')).toContainText(/fail|could not|couldn/i);
      await expect(form.locator('input[name=name]')).toHaveValue('Ada');
    });
  }

  test('failed request shows failure message (id)', async ({ page }) => {
    await page.route(ENDPOINT, (r) => r.fulfill({ status: 500, json: { success: false } }));
    await page.goto('/');
    await openLetter(page);
    const form = page.locator('#contact form');
    await expect(form).toHaveAttribute('data-hydrated', 'true');
    await form.locator('input[name=name]').fill('Ada');
    await form.locator('input[name=email]').fill('ada@example.com');
    await form.locator('textarea[name=message]').fill('Halo');
    await form.getByRole('button', { name: 'Kirim pesan' }).click();
    await expect(page.locator('#contact [role=status]')).toContainText('Gagal');
  });
});
