import { describe, expect, it } from 'vitest';
import { type CacheEntry, type CacheIo, githubIo, main, planBudget } from '../src/cache-budget.js';
import type { GitHub } from '../src/github.js';

const GB = 1e9;
let nextId = 1;
const entry = (ref: string, gb: number, accessed: string, key = 'k'): CacheEntry => ({
  id: nextId++,
  key,
  ref,
  size_in_bytes: gb * GB,
  last_accessed_at: accessed,
});
const MAIN = 'refs/heads/main';
const pr = (n: number) => `refs/pull/${n}/merge`;

describe('planBudget (spec 032 data-model "Budget plan")', () => {
  it('does nothing when under budget and no pull request closed', () => {
    const caches = [entry(MAIN, 2, '2026-12-10T00:00:00Z')];
    expect(planBudget(caches, { maxBytes: 7 * GB })).toEqual({
      before: 2 * GB,
      after: 2 * GB,
      deletions: [],
    });
  });
  it('handles an empty list', () => {
    expect(planBudget([], { maxBytes: 7 * GB, closedPr: 3 })).toEqual({
      before: 0,
      after: 0,
      deletions: [],
    });
  });
  it('deletes every cache of the closed pull request first, even under budget', () => {
    const a = entry(pr(45), 1, '2026-12-10T05:00:00Z');
    const b = entry(pr(45), 1, '2026-12-10T06:00:00Z');
    const other = entry(pr(46), 1, '2026-12-01T00:00:00Z');
    const plan = planBudget([a, other, b], { maxBytes: 7 * GB, closedPr: 45 });
    expect(plan.deletions).toEqual([
      { entry: a, reason: 'closed-pr' },
      { entry: b, reason: 'closed-pr' },
    ]);
    expect(plan.after).toBe(1 * GB);
  });
  it('then deletes least recently used caches of other refs before any of main, until at or under budget', () => {
    const mainOld = entry(MAIN, 3, '2026-11-01T00:00:00Z');
    const mainNew = entry(MAIN, 3, '2026-12-10T00:00:00Z');
    const prOld = entry(pr(7), 1, '2026-12-05T00:00:00Z');
    const prNew = entry(pr(8), 1, '2026-12-09T00:00:00Z');
    const closed = entry(pr(9), 0.5, '2026-12-10T00:00:00Z');
    const plan = planBudget([mainNew, prNew, mainOld, closed, prOld], {
      maxBytes: 5 * GB,
      closedPr: 9,
    });
    expect(plan.before).toBe(8.5 * GB);
    expect(plan.deletions.map((d) => [d.entry.id, d.reason])).toEqual([
      [closed.id, 'closed-pr'],
      [prOld.id, 'over-budget'],
      [prNew.id, 'over-budget'],
      [mainOld.id, 'over-budget'],
    ]);
    expect(plan.after).toBe(3 * GB);
  });
  it('stops as soon as the total is exactly at the budget', () => {
    const a = entry(pr(1), 1, '2026-12-01T00:00:00Z');
    const b = entry(pr(2), 1, '2026-12-02T00:00:00Z');
    const plan = planBudget([a, b], { maxBytes: 1 * GB });
    expect(plan.deletions.map((d) => d.entry.id)).toEqual([a.id]);
    expect(plan.after).toBe(1 * GB);
  });
});

const fakeIo = (caches: CacheEntry[], opts: { failRemove?: boolean } = {}) => {
  const removed: number[] = [];
  const lines: string[] = [];
  const io: CacheIo = {
    hasToken: true,
    list: async () => caches,
    remove: async (id) => {
      if (opts.failRemove) throw new Error('GitHub 500 for DELETE');
      removed.push(id);
    },
    log: (l) => lines.push(l),
  };
  return { io, removed, lines };
};

describe('cache-budget CLI (spec 032 contracts/cache-budget-cli.md)', () => {
  it('prints totals and each deletion, and deletes them', async () => {
    const a = entry(pr(12), 2, '2026-12-01T00:00:00Z', 'gradle-Linux-abc');
    const b = entry(MAIN, 6, '2026-12-10T00:00:00Z', 'avd-Linux-35');
    const { io, removed, lines } = fakeIo([a, b]);
    expect(await main(['--max-gb', '7', '--closed-pr', '12'], io)).toBe(0);
    expect(removed).toEqual([a.id]);
    expect(lines[0]).toBe('Cache use before: 8.00 GB (2 caches)');
    expect(lines[1]).toBe(`deleted gradle-Linux-abc (${pr(12)}, 2.00 GB, closed-pr)`);
    expect(lines.at(-1)).toBe('Cache use after: 6.00 GB (budget 7 GB)');
  });
  it('deletes nothing with --dry-run', async () => {
    const a = entry(pr(1), 8, '2026-12-01T00:00:00Z', 'x');
    const { io, removed, lines } = fakeIo([a]);
    expect(await main(['--max-gb', '7', '--dry-run'], io)).toBe(0);
    expect(removed).toEqual([]);
    expect(lines[1]).toBe(`would delete x (${pr(1)}, 8.00 GB, over-budget)`);
    expect(lines.at(-1)).toBe('Cache use after: 0.00 GB (budget 7 GB) (dry run)');
  });
  it('accepts an empty --closed-pr (scheduled runs pass none)', async () => {
    const { io } = fakeIo([]);
    expect(await main(['--max-gb', '7', '--closed-pr', ''], io)).toBe(0);
  });
  it('returns 2 for a missing or bad budget or pull request number', async () => {
    const errs: string[] = [];
    const { io } = fakeIo([]);
    io.log = (l) => errs.push(l);
    expect(await main([], io)).toBe(2);
    expect(await main(['--max-gb', 'lots'], io)).toBe(2);
    expect(await main(['--max-gb', '0'], io)).toBe(2);
    expect(await main(['--max-gb', '7', '--closed-pr', 'x'], io)).toBe(2);
    expect(await main(['--max-gb'], io)).toBe(2);
    expect(errs[0]).toContain('Usage: pnpm gate cache-budget --max-gb');
  });
  it('returns 2 without a token', async () => {
    const { io } = fakeIo([]);
    io.hasToken = false;
    expect(await main(['--max-gb', '7'], io)).toBe(2);
  });
  it('lets an API error escape so the gate reports "could not run" (exit 2)', async () => {
    const { io } = fakeIo([entry(pr(1), 9, '2026-12-01T00:00:00Z')], { failRemove: true });
    await expect(main(['--max-gb', '7'], io)).rejects.toThrow(/500/);
  });
});

describe('githubIo', () => {
  it('lists every page of caches and deletes by id, ignoring caches already gone', async () => {
    const pages: Record<string, { data: unknown; next: string | null }> = {
      '/repos/o/r/actions/caches?per_page=100': {
        data: { total_count: 2, actions_caches: [{ id: 1 }] },
        next: 'https://api.github.com/next',
      },
      'https://api.github.com/next': {
        data: { total_count: 2, actions_caches: [{ id: 2 }] },
        next: null,
      },
    };
    const deleted: Array<[string, unknown]> = [];
    const gh = {
      repo: 'o/r',
      getRaw: async (p: string) => pages[p],
      del: async (p: string, o: unknown) => {
        deleted.push([p, o]);
      },
    } as unknown as GitHub;
    const io = githubIo(gh, 'tok', () => undefined);
    expect(io.hasToken).toBe(true);
    expect((await io.list()).map((c) => c.id)).toEqual([1, 2]);
    await io.remove(9);
    expect(deleted).toEqual([['/repos/o/r/actions/caches/9', { ignoreNotFound: true }]]);
    expect(githubIo(gh, '', () => undefined).hasToken).toBe(false);
  });
});
