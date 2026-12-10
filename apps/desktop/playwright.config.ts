import { defineConfig } from '@playwright/test';

// The desktop shell's smoke test (spec 027). It drives Electron, not a browser, so no projects.
export default defineConfig({
  testDir: './tests',
  testMatch: ['**/*.spec.ts'],
  reporter: [['list']],
  timeout: 60_000,
  use: { trace: 'off' },
});
