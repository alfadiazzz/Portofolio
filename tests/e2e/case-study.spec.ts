import { test, expect, type Page } from '@playwright/test';

/** The explorer answers clicks only once its island has loaded. */
async function openExplorer(page: Page) {
  const explorer = page.locator('[data-explorer]');
  await explorer.scrollIntoViewIfNeeded();
  await expect(page.locator('astro-island[ssr]:has([data-explorer])')).toHaveCount(0);
  return explorer;
}

const pages = [
  // 4 in the text and 3 in the explorer.
  { slug: 'olist-ecommerce-analytics', charts: 7 },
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

test('the Olist explorer follows its filters', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/en/projects/olist-ecommerce-analytics/');
  const explorer = await openExplorer(page);
  const kpis = explorer.locator('.explorer-kpis');
  const plot = explorer.locator('[data-chart="explorer-monthly"] .chart-plot');
  const columns = plot.locator('.chart-column');
  const first = explorer.locator('[data-chart="explorer-breakdown"] .chart-bar-row').first();
  await expect(kpis).toContainText('R$ 13.18M');
  await expect(columns).toHaveCount(20);
  await expect(first).toContainText('Health & beauty');

  await explorer.getByRole('button', { name: '2017', exact: true }).click();
  await expect(kpis).toContainText('R$ 5.96M');
  await expect(kpis).toContainText('43,428');
  await expect(columns).toHaveCount(12);
  await expect(first).toContainText('Bed, bath & table');
  await expect(explorer.locator('[data-chart="explorer-ratings"] .chart-bar-row').first()).toContainText('4.28');

  await explorer.getByRole('button', { name: 'Orders', exact: true }).click();
  await explorer.getByRole('button', { name: 'State', exact: true }).click();
  await expect(first).toContainText('São Paulo');
  await expect(first).toContainText('17,071');

  await columns.nth(10).hover();
  await expect(plot.locator('.chart-tip')).toContainText('November 2017');
  await page.mouse.move(0, 0);
  await expect(plot.locator('.chart-tip')).toHaveCount(0);
  await plot.focus();
  await page.keyboard.press('End');
  await expect(plot.locator('.chart-tip')).toContainText('December 2017');
  expect(errors).toEqual([]);
});

for (const prefix of ['', '/en']) {
  test(`${prefix || '/id'}: every explorer view fits a phone`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto(`${prefix}/projects/olist-ecommerce-analytics/`);
    const explorer = await openExplorer(page);
    for (const year of ['All', '2017', '2018'])
      for (const metric of ['revenue', 'orders'])
        for (const group of ['category', 'state']) {
          for (const [name, value] of Object.entries({ year, metric, group })) await explorer.locator(`[data-control="${name}"] [data-value="${value}"]`).click();
          const problems = await explorer.evaluate((el) => {
            const found: string[] = [];
            for (const card of el.querySelectorAll('.chart')) {
              const c = card.getBoundingClientRect();
              for (const n of card.querySelectorAll('.chart-draw *')) {
                const r = n.getBoundingClientRect();
                if (r.width > 1 && (r.left < c.left || r.right > c.right)) found.push(`outside: ${n.textContent || n.className}`);
              }
              const labels = [...card.querySelectorAll('.chart-axis-x, .chart-grid-y b')].map((n) => ({ text: n.textContent, r: n.getBoundingClientRect() }));
              labels.forEach((a, i) =>
                labels.slice(i + 1).forEach((b) => {
                  if (a.r.left < b.r.right && b.r.left < a.r.right && a.r.top < b.r.bottom && b.r.top < a.r.bottom) found.push(`overlap: ${a.text} / ${b.text}`);
                }),
              );
            }
            if (document.documentElement.scrollWidth > window.innerWidth) found.push('page scrolls sideways');
            return found;
          });
          expect(problems, `${year} ${metric} ${group}`).toEqual([]);
        }
  });
}

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('charts and their numbers are still there', async ({ page }) => {
    await page.goto('/en/projects/eda-ipm-kemiskinan-ump/');
    await expect(page.locator('figure.chart')).toHaveCount(3);
    await expect(page.locator('[data-chart="ipm-trend"] .chart-label').first()).toHaveText('4.7×');
  });
});
