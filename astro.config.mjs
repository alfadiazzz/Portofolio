import { defineConfig } from 'astro/config';
import react from '@astrojs/react';

// CONTENT_FIXTURES=1 builds against tests/fixtures/content into a separate dir (see src/content.config.ts).
export default defineConfig({
  outDir: process.env.CONTENT_FIXTURES === '1' ? './dist-fixtures' : './dist',
  // separate content-layer cache so a fixtures build can never leak into the real build (or vice versa)
  ...(process.env.CONTENT_FIXTURES === '1' ? { cacheDir: './node_modules/.astro-fixtures' } : {}),
  integrations: [react()],
  trailingSlash: 'always',
  build: { format: 'directory' },
  i18n: {
    defaultLocale: 'id',
    locales: ['id', 'en'],
    routing: { prefixDefaultLocale: false },
  },
});
