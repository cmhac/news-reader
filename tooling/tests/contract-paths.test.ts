import { describe, expect, it } from 'vitest';
import { CONTRACT_PATHS, contractFiles } from '../src/contract-paths.js';

describe('contractFiles', () => {
  const contract = [
    'packages/contracts/schemas/item.schema.json',
    'packages/contracts-py/src/news_reader_contracts/generated/x.py',
    'supabase/migrations/20261208150000_a.sql',
    'supabase/tests/database/a.test.sql',
    'supabase/seed/seed.sql',
    'packages/worker-core/src/news_reader_worker_core/interfaces.py',
  ];

  it('matches every contract path', () => {
    expect(CONTRACT_PATHS).toHaveLength(6);
    expect(contractFiles(contract)).toEqual(contract);
  });

  it('ignores files outside the contract, including look-alikes', () => {
    expect(
      contractFiles([
        'packages/contracts-extra/a.ts',
        'supabase/config.jsonc',
        'packages/worker-core/src/news_reader_worker_core/runner.py',
        'tooling/src/gate.ts',
        'apps/client/packages/contracts/x.ts',
      ]),
    ).toEqual([]);
  });

  it('keeps input order and drops duplicates', () => {
    expect(
      contractFiles([
        'supabase/seed/seed.sql',
        'README.md',
        'packages/contracts/VERSION',
        'supabase/seed/seed.sql',
      ]),
    ).toEqual(['supabase/seed/seed.sql', 'packages/contracts/VERSION']);
  });
});
