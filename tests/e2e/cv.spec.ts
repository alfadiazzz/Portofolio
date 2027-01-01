import { test, expect } from '@playwright/test';

for (const { path, label, file } of [
  { path: '/', label: 'Unduh CV', file: 'CV-Muhammad-Syahrial-Alfadiaz-ID.pdf' },
  { path: '/en/', label: 'Download CV', file: 'CV-Muhammad-Syahrial-Alfadiaz-EN.pdf' },
]) {
  test(`cv: ${path} downloads the CV in the page language`, async ({ page }) => {
    await page.addInitScript(() => sessionStorage.setItem('intro-seen', '1'));
    await page.goto(path);
    await expect(page.locator('a[data-cv]')).toHaveCount(2);
    for (const section of ['#home', '#about']) {
      const link = page.locator(`${section} a[data-cv]`);
      await expect(link).toHaveText(label);
      const [download] = await Promise.all([page.waitForEvent('download'), link.click()]);
      expect(download.suggestedFilename()).toBe(file);
    }
    const res = await page.request.get(`/cv/${file}`);
    expect(res.headers()['content-type']).toContain('application/pdf');
  });
}
