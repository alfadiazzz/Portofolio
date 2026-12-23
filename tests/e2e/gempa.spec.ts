import { test, expect, type Page } from '@playwright/test';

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
      // The copies for screen readers are clipped to a pixel on purpose.
      await page.locator('main .sr-only').evaluateAll((els) => els.forEach((el) => el.remove()));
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
  for (const path of ['/', '/en/', '/projects/olist-ecommerce-analytics/'])
    expect(await (await request.get(path)).text()).not.toMatch(/archivo|g-screen|quakes\.json/i);
});

// ---- scroll story. WebGL runs in software here, so waits are long but bounded.
test.describe('cerita bergerak', () => {
  test.describe.configure({ timeout: 90_000 });
  const slow = { timeout: 30_000 };
  const main = (page: Page) => page.locator('main.gempa');
  const state = (page: Page, value: string) => expect(main(page)).toHaveAttribute('data-gempa-state', value, slow);
  const scene = (page: Page, id: string) => expect(main(page)).toHaveAttribute('data-gempa-scene', id, slow);
  const go = (page: Page, id: string) =>
    page.locator(`[data-scene="${id}"]`).evaluate((e) => scrollTo(0, (e as HTMLElement).offsetTop + 80));
  const opacity = (page: Page, id: string) =>
    page.locator(`[data-scene="${id}"] .g-inner`).evaluate((e) => Number(getComputedStyle(e).opacity));

  test('scroll mengganti adegan, tahun, dan angka kedalaman sampai 642', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/gempa/');
    await state(page, 'live');
    for (const id of ['aceh', 'map', 'tilt', 'dive', 'energy']) {
      await go(page, id);
      await scene(page, id);
      await expect.poll(() => opacity(page, id), slow).toBe(1);
    }
    await expect(page.locator('[data-depth]')).toHaveText('642');
    await expect(page.locator('[data-year]')).toHaveText('1970–2026');
    await expect(page.locator('[data-count]')).toHaveText('215');
    expect(errors).toEqual([]);
  });

  for (const [width, height] of [[1440, 900], [390, 844], [844, 390]] as const) {
    test(`dua judul tidak pernah tampil bersamaan di ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto('/gempa/');
      await state(page, 'live');
      const clashes = await page.evaluate(async () => {
        const out: string[] = [];
        const frame = () => new Promise((r) => requestAnimationFrame(r));
        const end = document.documentElement.scrollHeight - innerHeight;
        for (let y = 0; y <= end; y += innerHeight * 0.12) {
          scrollTo(0, y);
          await frame();
          await frame();
          const shown = [...document.querySelectorAll('[data-scene]')].filter((s) => {
            const inner = s.querySelector('.g-inner')!;
            const box = s.querySelector('h1, h2')!.getBoundingClientRect();
            return Number(getComputedStyle(inner).opacity) > 0.02 && box.bottom > 0 && box.top < innerHeight;
          });
          if (shown.length > 1) out.push(`${Math.round(y)}: ${shown.map((s) => (s as HTMLElement).dataset.scene)}`);
        }
        return out;
      });
      expect(clashes).toEqual([]);
    });
  }

  // A phone with an address bar has a smallest and a largest height. This browser has one, so `svh` becomes pixels.
  const shrinkSmallest = (page: Page, height: number) =>
    page.route(/\/gempa\/$|\.css(\?|$)/, async (route) => {
      const response = await route.fetch();
      const body = (await response.text()).replace(/([\d.]+)svh/g, (_, n: string) => `${(Number(n) * height) / 100}px`);
      await route.fulfill({ response, body });
    });

  // [width, largest height, smallest height]
  for (const [width, large, small] of [
    [390, 664, 664], [360, 612, 612], [393, 656, 656], [412, 783, 783], [390, 745, 664], [430, 834, 751], [360, 640, 560],
  ] as const) {
    test(`titik terdalam dan labelnya di atas teks di ${width}x${large}, terkecil ${small}`, async ({ page }) => {
      await page.setViewportSize({ width, height: large });
      if (small !== large) await shrinkSmallest(page, small);
      await page.goto('/gempa/');
      await state(page, 'live');
      await page.locator('[data-scene="dive"]').evaluate((s, vh) => {
        const { offsetTop, offsetHeight } = s as HTMLElement;
        scrollTo(0, offsetTop + offsetHeight - vh);
      }, small);
      await expect(page.locator('[data-depth]')).toHaveText('642', slow);
      await expect.poll(() => opacity(page, 'dive'), slow).toBe(1);
      const label = page.locator('[data-deepest]');
      await expect(label).toBeVisible();
      await expect(page.locator('.g-scale')).toHaveCSS('opacity', '1');
      const found = await page.evaluate(() => {
        const box = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
        const shown = [...document.querySelectorAll<HTMLElement>('.g-scale span')].filter((s) => getComputedStyle(s).visibility !== 'hidden');
        const boxes = shown.map((s) => s.getBoundingClientRect());
        return {
          gap: box('.g-dive h2').top - box('[data-deepest]').bottom,
          km: shown.map((s) => s.dataset.km).filter(Boolean),
          overlaps: boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom)).length,
        };
      });
      expect(found.gap).toBeGreaterThanOrEqual(20);
      expect(found.km).toEqual(['0', '200', '400', '600']);
      expect(found.overlaps).toBe(0);
    });
  }

  test('penggelapan di HP mencapai tepi bawah kanvas saat bilah alamat bersembunyi', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 745 });
    await shrinkSmallest(page, 664);
    await page.goto('/gempa/');
    await state(page, 'live');
    for (const id of ['map', 'tilt', 'dive'])
      expect(await page.locator(`[data-scene="${id}"] .g-inner`).evaluate((e) => parseFloat(getComputedStyle(e, '::before').height)), id).toBeCloseTo(745, 0);
  });

  for (const [gap, density] of [[2, 1.5], [40, 1]] as const)
    test(`HP rapat dengan jarak bingkai ${gap} ms menggambar pada kerapatan ${density}`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
      const page = await ctx.newPage();
      await page.addInitScript((ms) => {
        const real = requestAnimationFrame.bind(window);
        let now = 0;
        let queued = 0;
        window.requestAnimationFrame = (callback) =>
          real((stamp) => {
            // Everything that runs in one real frame shares its made-up time.
            if (stamp !== queued) now += ms;
            queued = stamp;
            callback(now);
          });
      }, gap);
      await page.goto('/gempa/');
      await state(page, 'live');
      const drawn = () => page.locator('[data-gempa-canvas]').evaluate((c) => (c as HTMLCanvasElement).width / c.clientWidth);
      if (density === 1) await expect.poll(drawn, slow).toBe(1);
      else {
        await page.waitForTimeout(4000);
        expect(await drawn()).toBeCloseTo(1.5, 1);
      }
      await ctx.close();
    });

  test('peramban tanpa svh atau cqw mendapat gambar diam, juga setelah setelan gerak berubah', async ({ page }) => {
    await page.addInitScript(() => {
      const real = CSS.supports.bind(CSS) as (...args: string[]) => boolean;
      CSS.supports = ((...args: string[]) => !args.join().includes('cqw') && real(...args)) as typeof CSS.supports;
    });
    await page.goto('/gempa/');
    await expect(main(page)).toHaveAttribute('data-gempa-ready', '', slow);
    await expect(main(page)).toHaveAttribute('data-gempa-state', 'still');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.waitForTimeout(500);
    await expect(main(page)).toHaveAttribute('data-gempa-state', 'still');
  });

  test('data dan peta diminta lebih awal, masing-masing satu kali', async ({ page }) => {
    const urls: string[] = [];
    const warnings: string[] = [];
    page.on('request', (r) => urls.push(new URL(r.url()).pathname));
    page.on('console', (m) => /preload/i.test(m.text()) && warnings.push(m.text()));
    await page.goto('/gempa/');
    await state(page, 'live');
    // The browser complains about an unused preload a few seconds after loading.
    await page.waitForTimeout(5000);


    for (const file of ['/gempa/quakes.json', '/gempa/land.webp']) {
      expect(urls.filter((u) => u === file), file).toHaveLength(1);
      await expect(page.locator(`link[rel="preload"][href="${file}"]`)).toHaveCount(1);
    }
    expect(warnings).toEqual([]);
  });

  test('layar 2004 tidak bergerak, juga tepat setelah tombol guncang ditekan', async ({ page }) => {
    await page.goto('/gempa/');
    await state(page, 'live');
    await page.locator('[data-shake]').click();
    await go(page, 'aceh');
    await scene(page, 'aceh');
    await expect.poll(() => opacity(page, 'aceh'), slow).toBe(1);
    const first = await page.screenshot();
    await page.waitForTimeout(1200);
    expect((await page.screenshot()).equals(first)).toBe(true);
  });

  test('muat ulang, tombol kembali, dan ubah ukuran tetap di adegannya', async ({ page }) => {
    await page.goto('/gempa/');
    await state(page, 'live');
    await go(page, 'tilt');
    await scene(page, 'tilt');
    await page.reload();
    await state(page, 'live');
    await scene(page, 'tilt');
    await page.setViewportSize({ width: 844, height: 390 });
    const ratio = () => page.locator('[data-gempa-canvas]').evaluate((c) => (c as HTMLCanvasElement).width / (c as HTMLCanvasElement).height);
    await expect.poll(ratio, slow).toBeCloseTo(844 / 390, 1);
    await scene(page, 'tilt');
    await expect.poll(() => opacity(page, 'tilt'), slow).toBe(1);
    await page.goto('/projects/olist-ecommerce-analytics/');
    await page.goBack();
    await scene(page, 'tilt');
  });

  test('loncat dari awal ke akhir langsung benar', async ({ page }) => {
    await page.goto('/gempa/');
    await state(page, 'live');
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    await expect.poll(() => opacity(page, 'method'), slow).toBe(1);
    for (const id of ['hero', 'aceh', 'map', 'tilt', 'dive', 'energy']) expect(await opacity(page, id)).toBe(0);
    await expect(page.locator('[data-depth]')).toHaveText('642');
  });

  test('data gagal: gambar diam, teks tetap ada', async ({ page }) => {
    await page.route('**/gempa/quakes.json', (r) => r.abort());
    await page.goto('/gempa/');
    await state(page, 'still');
    await expect(page.locator('[data-scene="dive"] h2')).toContainText('642');
    await expect(page.locator('[data-scene="dive"] h2')).toBeVisible();
    expect(await opacity(page, 'dive')).toBe(1);
  });

  test('modul tidak pernah datang: gambar diam', async ({ page }) => {
    await page.route('**/_astro/Gempa*.js', (r) => r.abort());
    await page.goto('/gempa/');
    await state(page, 'still');
    expect(await opacity(page, 'map')).toBe(1);
  });

  test('konteks WebGL hilang: kembali ke gambar diam di layar yang sama', async ({ page }) => {
    await page.goto('/gempa/');
    await state(page, 'live');
    await go(page, 'dive');
    await scene(page, 'dive');
    await page.locator('[data-gempa-canvas]').evaluate((c) =>
      (c as HTMLCanvasElement).getContext('webgl')!.getExtension('WEBGL_lose_context')!.loseContext());
    await state(page, 'still');
    await expect(page.locator('[data-scene="dive"] h2')).toBeInViewport();
    await expect(page.locator('[data-depth]')).toHaveText('642');
    await expect(page.locator('[data-shake]')).toBeHidden();
  });

  test('gerak dikurangi: gambar diam, tanpa tombol guncang', async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    const data: string[] = [];
    page.on('request', (r) => /quakes\.json|land\.webp/.test(r.url()) && data.push(r.url()));
    await page.goto('/gempa/');
    await state(page, 'still');
    await expect(page.locator('[data-shake]')).toBeHidden();
    await expect(page.locator('.g-live')).toBeHidden();
    expect(data).toEqual([]);
    await ctx.close();
  });

  test('gambar diam hanya diunduh saat dipakai', async ({ page, browser }) => {
    const stills: string[] = [];
    page.on('request', (r) => r.url().includes('/still-') && stills.push(r.url()));
    await page.goto('/gempa/');
    await state(page, 'live');
    await go(page, 'dive');
    await scene(page, 'dive');
    expect(stills).toEqual([]);

    const ctx = await browser.newContext({ javaScriptEnabled: false });
    const plain = await ctx.newPage();
    const seen: string[] = [];
    plain.on('response', (r) => r.url().includes('/still-') && r.ok() && seen.push(r.url()));
    await plain.goto('/gempa/', { waitUntil: 'networkidle' });
    expect(new Set(seen).size).toBe(5);
    await ctx.close();
  });

  // The browser's back/forward cache keeps the page as it was left; these events are what it sends.
  const leave = (page: Page) => page.evaluate(() => dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })));
  const comeBack = (page: Page) => page.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
  const loseContext = (page: Page) =>
    page.locator('[data-gempa-canvas]').evaluate((c) =>
      (c as HTMLCanvasElement).getContext('webgl')!.getExtension('WEBGL_lose_context')!.loseContext());
  const wholeStory = async (page: Page) => {
    for (const id of ['hero', 'aceh', 'map', 'tilt', 'dive', 'energy', 'method']) expect(await opacity(page, id), id).toBe(1);
    await expect(page.locator('[data-depth]')).toHaveText('642');
    await expect(page.locator('[data-year]')).toHaveText('1970–2026');
    await expect(page.locator('[data-count]')).toHaveText('215');
    await expect(page.locator('[data-shake]')).toBeHidden();
    await expect.poll(() => page.evaluate(() => document.documentElement.style.scrollBehavior)).toBe('');
    await page.waitForTimeout(100);
    expect(await page.evaluate(() => document.documentElement.style.scrollBehavior)).toBe('');
  };

  test('kembali lewat cache peramban: cerita hidup lagi di tempatnya, dan tetap benar kalau lalu gagal', async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto('/gempa/');
    await state(page, 'live');
    await go(page, 'tilt');
    await expect.poll(() => opacity(page, 'tilt'), slow).toBe(1);
    await page.waitForTimeout(500);
    const y = await page.evaluate(() => scrollY);
    await leave(page);
    await comeBack(page);
    await state(page, 'live');
    await scene(page, 'tilt');
    await expect.poll(() => opacity(page, 'tilt'), slow).toBe(1);
    expect(Math.abs((await page.evaluate(() => scrollY)) - y)).toBeLessThanOrEqual(2);
    await loseContext(page);
    await state(page, 'still');
    await wholeStory(page);
    await expect(page.locator('[data-scene="tilt"] h2')).toBeInViewport();
  });

  for (const cause of ['konteks hilang', 'gerak dikurangi'])
    test(`${cause} selagi halaman di cache: semua teks terbaca`, async ({ page }) => {
      await page.goto('/gempa/');
      await state(page, 'live');
      await go(page, 'aceh');
      await expect.poll(() => opacity(page, 'aceh'), slow).toBe(1);
      await leave(page);
      if (cause === 'konteks hilang') await loseContext(page);
      else await page.emulateMedia({ reducedMotion: 'reduce' });
      await comeBack(page);
      await state(page, 'still');
      await wholeStory(page);
      await expect(page.locator('[data-scene="aceh"] h2')).toBeInViewport();
    });

  test('pergi selagi memuat lalu kembali: cerita tetap jadi hidup', async ({ page }) => {
    let requests = 0;
    await page.route('**/gempa/quakes.json', (r) => (++requests === 1 ? undefined : r.continue()));
    await page.goto('/gempa/');
    await expect(main(page)).toHaveAttribute('data-gempa-ready', '', slow);
    await expect.poll(() => requests).toBe(1);
    await leave(page);
    await page.waitForTimeout(300);
    await expect(main(page)).toHaveAttribute('data-gempa-state', 'loading');
    await comeBack(page);
    await state(page, 'live');
  });

  test('pembaca layar mendapat angka akhir sejak puncak halaman', async ({ page }) => {
    await page.goto('/gempa/');
    await state(page, 'live');
    await expect(page.locator('[data-depth]')).toHaveText('0');
    await expect(page.getByRole('heading', { name: '642 km', exact: true })).toHaveCount(1);
    const map = await page.locator('[data-scene="map"]').ariaSnapshot();
    expect(map).toContain('1970–2026');
    expect(map).toContain('215 gempa');
    expect(map).not.toMatch(/\b0 gempa/);
  });

  test('gerak dikurangi selagi halaman terbuka, lalu dinyalakan lagi', async ({ page }) => {
    await page.goto('/gempa/');
    await state(page, 'live');
    await go(page, 'map');
    await expect.poll(() => opacity(page, 'map'), slow).toBe(1);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await state(page, 'still');
    await wholeStory(page);
    await expect(page.locator('[data-scene="map"] h2')).toBeInViewport();
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await state(page, 'live');
    await scene(page, 'map');
  });

  test('data macet: gambar diam setelah batas waktu', async ({ page }) => {
    await page.clock.install();
    await page.route('**/gempa/quakes.json', () => {});
    await page.goto('/gempa/');
    await expect(main(page)).toHaveAttribute('data-gempa-ready', '', slow);
    await expect(main(page)).toHaveAttribute('data-gempa-state', 'loading');
    await page.clock.fastForward(13_000);
    await state(page, 'still');
    await wholeStory(page);
  });

  test('penyiapan gagal: gambar diam', async ({ page }) => {
    await page.addInitScript(() => {
      window.ResizeObserver = class {
        constructor() {
          throw new Error('blocked');
        }
      } as unknown as typeof ResizeObserver;
    });
    await page.goto('/gempa/');
    // Well before the 6 second safety net.
    await expect(main(page)).toHaveAttribute('data-gempa-state', 'still', { timeout: 4000 });
    await wholeStory(page);
  });

  test('muat ulang di tengah cerita pada HP mendatar', async ({ page }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto('/gempa/');
    await state(page, 'live');
    await go(page, 'dive');
    await expect.poll(() => opacity(page, 'dive'), slow).toBe(1);
    await page.waitForTimeout(500);
    const y = await page.evaluate(() => scrollY);
    await page.reload();
    await state(page, 'live');
    await scene(page, 'dive');
    expect(Math.abs((await page.evaluate(() => scrollY)) - y)).toBeLessThanOrEqual(2);
  });

  test('Tab mencapai semua tautan dan tombol, terlihat dan dengan garis fokus', async ({ page }) => {
    await page.goto('/gempa/');
    await state(page, 'live');
    const total = await page.locator('main.gempa :is(a, button):visible').count();
    await page.keyboard.press('Tab'); // the skip link
    for (let i = 0; i < total; i++) {
      await page.keyboard.press('Tab');
      const focused = page.locator('main.gempa :is(a, button):focus');
      await expect(focused).toHaveCount(1);
      await expect(focused).toBeInViewport({ ratio: 1 });
      await expect(focused).toHaveCSS('outline-style', 'solid');
      const id = await focused.evaluate((el) => el.closest<HTMLElement>('[data-scene]')!.dataset.scene!);
      await expect.poll(() => opacity(page, id), slow).toBe(1);
    }
    await expect(page.locator('[data-lang-toggle="en"]')).toBeFocused();
  });

  test('fokus keyboard ke tautan yang teksnya pudar menampilkan layarnya', async ({ page }) => {
    await page.goto('/gempa/');
    await state(page, 'live');
    for (const id of ['method', 'hero']) {
      await page.locator(`[data-scene="${id}"] a`).last().evaluate((a) => (a as HTMLElement).focus());
      await expect.poll(() => opacity(page, id), slow).toBe(1);
      await expect(page.locator(`[data-scene="${id}"] a`).last()).toBeInViewport();
    }
  });
});
