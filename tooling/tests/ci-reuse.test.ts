import { describe, expect, it, vi } from 'vitest';
import { decide, main, type Deps } from '../src/ci-reuse.js';
import type { GitHub } from '../src/github.js';

const READY = {
  GITHUB_EVENT_NAME: 'pull_request',
  GITHUB_EVENT_ACTION: 'ready_for_review',
  HEAD_SHA: 'abc123',
  GITHUB_TOKEN: 't',
  GITHUB_REPOSITORY: 'o/r',
};
const ok = { check_runs: [{ name: 'CI summary', conclusion: 'success' }] };

describe('decide (spec 094 FR-001, FR-002)', () => {
  it('reuses only for a ready_for_review pull request with a green CI summary', () => {
    expect(decide('pull_request', 'ready_for_review', ok.check_runs)).toBe(true);
  });
  it.each(['opened', 'synchronize', 'reopened'])('runs everything on %s', (action) => {
    expect(decide('pull_request', action, ok.check_runs)).toBe(false);
  });
  it('runs everything on a push to main', () => {
    expect(decide('push', undefined, ok.check_runs)).toBe(false);
  });
  it.each([
    [[]],
    [[{ name: 'CI summary', conclusion: 'failure' }]],
    [[{ name: 'CI summary', conclusion: null }]],
    [[{ name: 'Frontend gates', conclusion: 'success' }]],
  ])('runs everything without a successful CI summary: %j', (runs) => {
    expect(decide('pull_request', 'ready_for_review', runs)).toBe(false);
  });
});

const make = (env: Record<string, string>, get: () => Promise<unknown>) => {
  const out: string[] = [];
  const log = vi.fn();
  const gh = { repo: 'o/r', get: vi.fn(get) } as unknown as GitHub;
  const deps: Deps = {
    env,
    github: () => gh,
    write: (l) => out.push(l),
    log,
  };
  return { deps, out, log, gh };
};

describe('main', () => {
  it('writes reuse=true and asks for the check runs of the head commit', async () => {
    const m = make(READY, async () => ok);
    expect(await main([], m.deps)).toBe(0);
    expect(m.out).toEqual(['reuse=true']);
    expect(m.gh.get).toHaveBeenCalledWith('/repos/o/r/commits/abc123/check-runs?per_page=100');
  });
  it('writes reuse=false and does not call the API for other events', async () => {
    const m = make({ ...READY, GITHUB_EVENT_ACTION: 'synchronize' }, async () => ok);
    expect(await main([], m.deps)).toBe(0);
    expect(m.out).toEqual(['reuse=false']);
    expect(m.gh.get).not.toHaveBeenCalled();
  });
  it('writes reuse=false when the token, repository or commit is missing', async () => {
    for (const k of ['GITHUB_TOKEN', 'GITHUB_REPOSITORY', 'HEAD_SHA']) {
      const env: Record<string, string> = { ...READY };
      delete env[k];
      const m = make(env, async () => ok);
      expect(await main([], m.deps)).toBe(0);
      expect(m.out, k).toEqual(['reuse=false']);
    }
  });
  it('writes reuse=false when the API fails, so everything runs', async () => {
    const m = make(READY, async () => {
      throw new Error('GitHub 503');
    });
    expect(await main([], m.deps)).toBe(0);
    expect(m.out).toEqual(['reuse=false']);
    expect(m.log).toHaveBeenCalledWith(expect.stringContaining('GitHub 503'));
  });
  it('writes reuse=false when the answer has no check runs list', async () => {
    const m = make(READY, async () => ({}));
    expect(await main([], m.deps)).toBe(0);
    expect(m.out).toEqual(['reuse=false']);
  });
});
