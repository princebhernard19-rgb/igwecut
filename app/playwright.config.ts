import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 90_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:3100',
    viewport: { width: 1440, height: 900 },
    launchOptions: { args: ['--autoplay-policy=no-user-gesture-required'] },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  // Runs against the production build in local mode (no Supabase keys), so tests need no accounts.
  webServer: { command: 'npx next start -p 3100', url: 'http://localhost:3100/signin', reuseExistingServer: true, timeout: 60_000 },
});
