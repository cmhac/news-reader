import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/db-match.test.ts', 'tests/remove-feed-pipeline.test.ts'],
    // The rehearsal alters tables inside a transaction; run the files one after another.
    fileParallelism: false,
    testTimeout: 60000,
  },
});
