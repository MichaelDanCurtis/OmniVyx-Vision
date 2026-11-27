import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/studio',
  use: {
    baseURL: 'http://127.0.0.1:5197',
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    viewport: { width: 1440, height: 900 },
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'npm run dev -- --port 5197 --strictPort',
    url: 'http://127.0.0.1:5197',
    reuseExistingServer: !process.env.CI,
  },
});
