import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/db-match.test.ts', 'tests/claim-concurrency.test.ts'],
    testTimeout: 60000,
  },
});
