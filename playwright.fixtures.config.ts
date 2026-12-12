import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

// Runs gated.spec.ts and contact.spec.ts against a build made with CONTENT_FIXTURES=1 (dist-fixtures, port 4322; also built with a dummy PUBLIC_WEB3FORMS_KEY so the contact form renders).
process.env.CONTENT_FIXTURES = '1';

const sandboxChromium = '/opt/pw-browsers/chromium';
const chromiumPath =
  process.env.PW_CHROMIUM_PATH ?? (existsSync(sandboxChromium) ? sandboxChromium : undefined);

export default defineConfig({
  testDir: 'tests/e2e',
  testMatch: ['gated.spec.ts', 'contact.spec.ts', 'hand.spec.ts'],
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4322',
    ...(chromiumPath ? { launchOptions: { executablePath: chromiumPath } } : {}),
  },
  webServer: {
    command: 'npm run build:fixtures && npm run preview:fixtures',
    url: 'http://127.0.0.1:4322/',
    reuseExistingServer: false, // never test against a stale server left over from an older build
    timeout: 180_000,
  },
});
