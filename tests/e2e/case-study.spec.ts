import { test, expect } from '@playwright/test';

const pages = [
  { slug: 'olist-ecommerce-analytics', charts: 4 },
  { slug: 'eda-ipm-kemiskinan-ump', charts: 3 },
  { slug: 'deteksi-judol', charts: 3 },
];

for (const { slug, charts } of pages) {
  for (const prefix of ['', '/en']) {
    test(`${prefix}/${slug}: every chart is described, fits a phone and lists its numbers`, async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 780 });
      await page.goto(`${prefix}/projects/${slug}/`);
      const figures = page.locator('figure.chart');
      await expect(figures).toHaveCount(charts);
      for (const figure of await figures.all()) {
        await expect(figure.locator('[role="img"]')).toHaveAttribute('aria-label', /.{40,}/);
        // No label or mark may stick out of its card.
        const outside = await figure.evaluate((el) => {
          const card = el.getBoundingClientRect();
          return [...el.querySelectorAll('.chart-draw *')]
            .filter((n) => {
              const r = n.getBoundingClientRect();
              return r.width > 0 && (r.left < card.left || r.right > card.right);
            })
            .map((n) => n.textContent || n.className);
        });
        expect(outside).toEqual([]);
        const overlapping = await figure.evaluate((el) => {
          const labels = [...el.querySelectorAll('.chart-label, .chart-axis-x, .chart-grid-y b')].map((n) => ({ text: n.textContent, r: n.getBoundingClientRect() }));
          return labels.flatMap((a, i) =>
            labels
              .slice(i + 1)
              .filter((b) => a.r.left < b.r.right && b.r.left < a.r.right && a.r.top < b.r.bottom && b.r.top < a.r.bottom)
              .map((b) => `${a.text} / ${b.text}`),
          );
        });
        expect(overlapping).toEqual([]);
        await figure.locator('summary').click();
        await expect(figure.locator('table')).toBeVisible();
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    });
  }
}

test('pointing at a chart names the nearest mark, and leaving hides it', async ({ page }) => {
  await page.goto('/projects/olist-ecommerce-analytics/');
  const chart = page.locator('[data-chart="olist-monthly"]');
  const tip = chart.locator('.chart-tip');
  await expect(tip).toBeHidden();
  await chart.locator('.chart-column.is-hot').hover();
  await expect(tip).toContainText('November 2017');
  await expect(tip).toContainText('R$ 988 ribu');
  await page.locator('h1').hover();
  await expect(tip).toBeHidden();
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('charts and their numbers are still there', async ({ page }) => {
    await page.goto('/en/projects/eda-ipm-kemiskinan-ump/');
    await expect(page.locator('figure.chart')).toHaveCount(3);
    await expect(page.locator('[data-chart="ipm-trend"] .chart-label').first()).toHaveText('4.7×');
  });
});
