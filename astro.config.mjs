import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const fixtures = process.env.CONTENT_FIXTURES === '1';

// Fixture content (tests only) must never reach a deploy: fail the build loudly instead.
if (fixtures && process.env.VERCEL) {
  throw new Error(
    'CONTENT_FIXTURES=1 is set in a Vercel build. Remove CONTENT_FIXTURES from the Vercel project environment variables.',
  );
}

// Absolute site URL (canonical, hreflang, Open Graph, sitemap). Override with SITE_URL (e.g. a custom domain);
// on Vercel the production domain is used automatically.
const site =
  process.env.SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : 'https://alfadiaz.vercel.app');

// `draft: true` is only a review marker: drafted text is published as-is. On a Vercel production
// build, list the files still marked so they are not forgotten (a warning, never a failure).
function draftWarning() {
  return {
    name: 'draft-warning',
    hooks: {
      'astro:build:start': ({ logger }) => {
        if (process.env.VERCEL_ENV !== 'production') return;
        const drafts = [];
        const walk = (dir) => {
          for (const e of readdirSync(dir, { withFileTypes: true })) {
            const p = join(dir, e.name);
            if (e.isDirectory()) walk(p);
            else if (/\.(md|json)$/.test(e.name) && /^\s*"?draft"?\s*:\s*true\b/m.test(readFileSync(p, 'utf8'))) drafts.push(p);
          }
        };
        walk('./src/content');
        if (drafts.length)
          logger.warn(
            `${drafts.length} content file(s) still marked draft: true (published as written; review them, then set draft: false):\n  ${drafts.join('\n  ')}`,
          );
      },
    },
  };
}

// CONTENT_FIXTURES=1 builds against tests/fixtures/content into a separate dir (see src/content.config.ts).
export default defineConfig({
  site,
  outDir: fixtures ? './dist-fixtures' : './dist',
  // separate content-layer cache so a fixtures build can never leak into the real build (or vice versa)
  ...(fixtures ? { cacheDir: './node_modules/.astro-fixtures' } : {}),
  integrations: [
    react(),
    draftWarning(),
    sitemap({
      i18n: { defaultLocale: 'id', locales: { id: 'id-ID', en: 'en-US' } },
    }),
  ],
  trailingSlash: 'always',
  // Stylesheets under the inline limit below go into the page (no render-blocking request).
  build: { format: 'directory', inlineStylesheets: 'auto' },
  vite: {
    build: {
      // CSS up to 40 KB is inlined (the whole site's CSS is ~50 KB raw, ~11 KB gzipped, split
      // into a few chunks); fonts are never
      // inlined (small subsets the page does not use would ride along in every page's HTML); other
      // assets keep Vite's default 4 KB limit.
      assetsInlineLimit: (file, content) => (file.endsWith('.css') ? content.length <= 40_000 : /\.woff2?$/.test(file) ? false : undefined),
    },
  },
  i18n: {
    defaultLocale: 'id',
    locales: ['id', 'en'],
    routing: { prefixDefaultLocale: false },
  },
});
