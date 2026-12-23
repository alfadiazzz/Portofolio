import { test, expect } from '@playwright/test';

for (const path of ['/gempa/', '/en/gempa/']) {
  test(`${path} utuh tanpa JavaScript`, async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto(path);
    await expect(page.locator('[data-scene]')).toHaveCount(7);
    await expect(page.locator('h1')).toHaveCount(1);
    for (const s of await page.locator('[data-scene] :is(h1,h2,p)').all()) await expect(s).toBeVisible();
    await expect(page.locator('[data-shake]')).toBeHidden();
    await ctx.close();
  });
  test(`${path} tidak menggulir ke samping di 360px`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
  for (const [width, height] of [[360, 640], [390, 844], [768, 1024], [844, 390], [1024, 600], [1440, 900], [1920, 1080]] as const) {
    test(`${path} teks tidak terpotong di ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      // Measured from the glyph boxes, since `overflow: clip` hides a cut title from scrollWidth.
      const out = await page.locator('[data-scene] :is(h1,h2,p,dt,dd,li,a)').evaluateAll((els) =>
        els.flatMap((el) => {
          const range = document.createRange();
          range.selectNodeContents(el);
          const r = range.getBoundingClientRect();
          const s = el.closest('[data-scene]')!.getBoundingClientRect();
          const bad = r.width > 0 && (r.left < s.left - 1 || r.right > s.right + 1);
          return bad ? [el.textContent!.trim().slice(0, 40)] : [];
        }),
      );
      expect(out).toEqual([]);
      // The energy text has to stay on the pale area, whose size is the finding itself.
      const spill = await page.locator('[data-scene="energy"]').evaluate((s) => {
        const text = s.querySelector('[data-energy-text]')!.getBoundingClientRect();
        const pale = [...s.querySelectorAll('[data-energy-top]')].map((e) => e.getBoundingClientRect()).find((r) => r.width > 0)!;
        return { x: text.right - pale.right, y: text.bottom - pale.bottom };
      });
      expect(spill.x).toBeLessThanOrEqual(1);
      expect(spill.y).toBeLessThanOrEqual(1);
    });
  }
}
test('tetap gelap saat tema terang tersimpan, tanpa menu portofolio', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('theme', 'light');
    sessionStorage.setItem('intro-seen', '1');
  });
  const chrome = page.locator('.pill-wrap, [data-code-rain], .bottom-bar, footer.site-footer');
  await page.goto('/');
  await expect(chrome).toHaveCount(4);
  await page.goto('/gempa/');
  await expect(page.locator('main.gempa')).toHaveCSS('background-color', 'rgb(18, 3, 2)');
  await expect(page.locator('html')).toHaveCSS('background-color', 'rgb(18, 3, 2)');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#120302');
  await expect(chrome).toHaveCount(0);
});
test('perbesaran kedalaman mengikuti lebar layar', async ({ page }) => {
  for (const [width, ex] of [[767, '3'], [768, '2']] as const) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/gempa/');
    expect(await page.locator('[data-exaggeration]').innerText()).toBe(ex);
  }
});
test('tombol bahasa berpindah ke halaman pasangannya', async ({ page }) => {
  await page.goto('/gempa/');
  await page.locator('[data-lang-toggle="en"]').click();
  await expect(page).toHaveURL(/\/en\/gempa\/$/);
});
test('halaman lain tidak memuat apa pun dari halaman gempa', async ({ request }) => {
  for (const path of ['/', '/en/']) expect(await (await request.get(path)).text()).not.toMatch(/archivo|g-screen|quakes\.json/i);
});
