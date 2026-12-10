import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

const sandboxChromium = '/opt/pw-browsers/chromium';
const chromiumPath =
  process.env.PW_CHROMIUM_PATH ?? (existsSync(sandboxChromium) ? sandboxChromium : undefined);

export default defineConfig({
  testDir: 'tests/e2e',
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4321',
    ...(chromiumPath ? { launchOptions: { executablePath: chromiumPath } } : {}),
  },
  webServer: {
    command: 'npm run preview',
    url: 'http://127.0.0.1:4321/',
    reuseExistingServer: false, // never test against a stale server left over from an older build
  },
});
