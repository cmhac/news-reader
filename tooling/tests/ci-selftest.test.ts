import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CI_EXAMPLES } from '../src/ci-selftest.js';
import { runExamples } from '../src/selftest.js';

describe('the broken changes CI must stop', () => {
  it('covers each CI rule', () => {
    expect(CI_EXAMPLES.map((e) => e.name)).toEqual([
      'unformatted file committed without hooks (CI)',
      'hand-edited path filters (CI)',
      'lowered coverage floor (CI)',
      'cancelled job (CI summary)',
      'rewritten main',
      'merge with a red CI summary',
    ]);
  });
  it('are all stopped by the intended CI check (6 of 6)', async () => {
    const results = await runExamples(CI_EXAMPLES, mkdtempSync(join(tmpdir(), 'cst-')));
    const missed = results.filter((r) => !r.rejected).map((r) => `${r.name}: ${r.message}`);
    expect(missed).toEqual([]);
  }, 120_000);
});
