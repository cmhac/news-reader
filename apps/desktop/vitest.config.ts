import { defineConfig } from 'vitest/config';

export default defineConfig({
  // The preload is CommonJS TypeScript (.cts), which Vite does not transform by default.
  oxc: { include: /\.(m?ts|cts|[jt]sx)$/ },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts', 'src/**/*.cts'],
      exclude: ['src/**/*.test.ts'],
      reporter: ['text-summary', 'json-summary', 'lcov'],
      thresholds: { lines: 100, branches: 100, functions: 100 },
    },
  },
});
