import { defineConfig, devices } from '@playwright/test';

const PORT = 5173;
const SUPABASE_URL = 'http://127.0.0.1:54321';

export default defineConfig({
  testDir: './tests',
  testMatch: ['ui/**/*.spec.ts', 'e2e/**/*.spec.ts'],
  fullyParallel: true,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'off',
    // Set PW_CHROMIUM_PATH where the browser is preinstalled at a different build (cloud threads).
    launchOptions: { executablePath: process.env.PW_CHROMIUM_PATH || undefined },
  },
  webServer: {
    command: 'pnpm dev:web',
    cwd: '../..',
    url: `http://localhost:${PORT}`,
    reuseExistingServer: true,
    timeout: 60_000,
    // Public test values: the browser is pointed at a stubbed Supabase, never a real one.
    env: {
      VITE_SUPABASE_URL: SUPABASE_URL,
      VITE_SUPABASE_PUBLISHABLE_KEY: 'test-publishable-key',
    },
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
});
