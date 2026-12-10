import { describe, expect, it, vi } from 'vitest';
import {
  featureSlug,
  GUARDED,
  ONE_OFF_EXCEPTIONS,
  main,
  mayEditContract,
  parseArgs,
  violations,
  type GuardDeps,
} from '../src/contract-guard.js';

describe('featureSlug', () => {
  it('reads NNN-slug with or without a namespace', () => {
    expect(featureSlug('007-data-contract')).toBe('data-contract');
    expect(featureSlug('claude/012-contract-change-add-field')).toBe('contract-change-add-field');
    expect(featureSlug('main')).toBeNull();
    expect(featureSlug('claude/project-thread-abc123')).toBeNull();
  });
});

describe('mayEditContract', () => {
  it('allows data-contract and contract-change features only', () => {
    expect(mayEditContract('007-data-contract')).toBe(true);
    expect(mayEditContract('claude/007-data-contract')).toBe(true);
    expect(mayEditContract('012-contract-change')).toBe(true);
    expect(mayEditContract('claude/012-contract-change-bluesky')).toBe(true);
    expect(mayEditContract('013-ingest-contract-update')).toBe(true);
    expect(mayEditContract('claude/013-ingest-contract-update')).toBe(true);
    expect(mayEditContract('014-contract-update-notes')).toBe(false);
    expect(mayEditContract('008-worker-core')).toBe(false);
    expect(mayEditContract('main')).toBe(false);
  });
});

describe('one-off exceptions', () => {
  it('holds only the branches Chris allowed (Dec 9 and Dec 10, 2026)', () => {
    expect(ONE_OFF_EXCEPTIONS).toEqual(['018-bluesky-news-ingest', '020-sender-address-tagging']);
  });
  it('lets 020-sender-address-tagging edit the contract', () => {
    expect(mayEditContract('020-sender-address-tagging')).toBe(true);
    expect(violations('020-sender-address-tagging', ['supabase/migrations/x.sql'])).toEqual([]);
    expect(mayEditContract('020-sender-address-tagging-2')).toBe(false);
  });
  it('lets that branch edit the contract, with or without a namespace', () => {
    expect(mayEditContract('018-bluesky-news-ingest')).toBe(true);
    expect(mayEditContract('claude/018-bluesky-news-ingest')).toBe(true);
    expect(violations('018-bluesky-news-ingest', ['supabase/migrations/x.sql'])).toEqual([]);
  });
  it('does not widen to similar names', () => {
    expect(mayEditContract('018-bluesky-news-ingest-2')).toBe(false);
    expect(mayEditContract('019-bluesky-news-ingest')).toBe(false);
    expect(mayEditContract('018-other')).toBe(false);
    expect(mayEditContract('bluesky-news-ingest')).toBe(false);
  });
});

describe('violations', () => {
  const touched = [
    'packages/contracts/schemas/item.schema.json',
    'packages/contracts-py/src/news_reader_contracts/generated/x.py',
    'supabase/migrations/20261208150000_a.sql',
    'supabase/tests/database/a.test.sql',
    'supabase/seed/seed.sql',
    'packages/worker-core/src/news_reader_worker_core/interfaces.py',
  ];
  it('names every guarded file from another feature', () => {
    expect(violations('008-worker-core', touched)).toEqual(touched);
  });
  it('passes other files and contract features', () => {
    expect(
      violations('008-worker-core', [
        'apps/client/a.ts',
        'packages/worker-core/src/news_reader_worker_core/convert.py',
      ]),
    ).toEqual([]);
    expect(violations('007-data-contract', touched)).toEqual([]);
  });
  it('lists the six guarded patterns', () => {
    expect(GUARDED).toHaveLength(6);
  });
});

describe('parseArgs', () => {
  it('parses flags', () => {
    expect(parseArgs([])).toEqual({ staged: false, base: null });
    expect(parseArgs(['--all'])).toEqual({ staged: false, base: null });
    expect(parseArgs(['--staged'])).toEqual({ staged: true, base: null });
    expect(parseArgs(['--base', 'origin/main'])).toEqual({ staged: false, base: 'origin/main' });
    expect(parseArgs(['--base'])).toBeNull();
    expect(parseArgs(['--what'])).toBeNull();
  });
});

describe('main', () => {
  const deps = (branch: string, files: string[]): GuardDeps => ({
    branch: () => branch,
    files: () => files,
  });
  it('passes when nothing guarded changed', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    expect(await main([], deps('008-x', ['apps/a.ts']))).toBe(0);
    log.mockRestore();
  });
  it('fails with the four-part message naming files and the skill', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(
      await main(['--base', 'origin/main'], deps('008-x', ['supabase/migrations/a.sql'])),
    ).toBe(1);
    const text = String(err.mock.calls[0]?.[0]);
    expect(text).toContain('supabase/migrations/a.sql');
    expect(text).toContain('contract-change skill');
    expect(text).toContain('stop and ask Chris');
    err.mockRestore();
  });
  it('rejects bad arguments', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await main(['--nope'], deps('x', []))).toBe(2);
    err.mockRestore();
  });
});
