import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { checkMain, gitDeps, issueBody, main, type Deps } from '../src/main-integrity.js';
import type { PullRef } from '../src/github.js';

let dir: string;
const git = (...a: string[]) => execFileSync('git', a, { cwd: dir, encoding: 'utf8' }).trim();
const commit = (f: string) => {
  writeFileSync(join(dir, f), f);
  git('add', '.');
  git('commit', '-qm', f);
  return git('rev-parse', 'HEAD');
};
const ZERO = '0'.repeat(40);

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'mi-'));
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 't@e.c');
  git('config', 'user.name', 't');
});

const deps = (
  pulls: Record<string, PullRef[]>,
  bootstrap: string[] = [],
): Deps & { slept: number[] } => {
  const slept: number[] = [];
  return {
    ...gitDeps(dir),
    pulls: async (sha) => pulls[sha] ?? [],
    bootstrap: new Set(bootstrap),
    sleep: async (ms) => void slept.push(ms),
    attempts: 3,
    slept,
  };
};
const merged: PullRef[] = [{ number: 1, merged_at: '2026-12-08T00:00:00Z' }];

describe('checkMain', () => {
  it('passes a normal merge: every new commit belongs to a merged pull request', async () => {
    const a = commit('a');
    const b = commit('b');
    expect(await checkMain(a, b, deps({ [b]: merged }))).toEqual([]);
  });
  it('flags a rewrite of main (old tip is not an ancestor of the new tip)', async () => {
    const a = commit('a');
    const b = commit('b');
    git('reset', '-q', '--hard', a);
    const c = commit('c');
    const f = await checkMain(b, c, deps({ [c]: merged }));
    expect(f).toEqual([{ kind: 'non-fast-forward', oldTip: b, newTip: c, commits: [c] }]);
  });
  it('flags a commit with no merged pull request, and waits for GitHub to link pull requests first', async () => {
    const a = commit('a');
    const b = commit('b');
    const d = deps({ [b]: [{ number: 2, merged_at: null }] });
    const f = await checkMain(a, b, d);
    expect(f).toEqual([{ kind: 'no-merged-pr', oldTip: a, newTip: b, commits: [b] }]);
    expect(d.slept).toHaveLength(2); // attempts - 1 waits, then give up
  });
  it('stops waiting as soon as the pull request shows up', async () => {
    const a = commit('a');
    const b = commit('b');
    let calls = 0;
    const d = deps({});
    d.pulls = async () => (++calls < 2 ? [] : merged);
    expect(await checkMain(a, b, d)).toEqual([]);
    expect(d.slept).toHaveLength(1);
  });
  it('exempts the recorded bootstrap commit', async () => {
    const a = commit('a');
    const b = commit('b');
    expect(await checkMain(ZERO, b, deps({}, [a, b]))).toEqual([]);
  });
  it('checks every commit when main is created (old tip is all zeros)', async () => {
    const a = commit('a');
    expect(await checkMain(ZERO, a, deps({}))).toHaveLength(1);
  });
});

describe('issueBody', () => {
  it('names the tips, the pusher and each commit, and what to do', () => {
    const body = issueBody(
      {
        kind: 'non-fast-forward',
        oldTip: 'a'.repeat(40),
        newTip: 'b'.repeat(40),
        commits: ['c'.repeat(40)],
      },
      'cmhac',
    );
    expect(body).toContain('rewritten');
    expect(body).toContain('cmhac');
    expect(body).toContain('c'.repeat(40));
    expect(body).toContain('only Chris closes');
  });
  it('describes a commit that skipped pull requests', () => {
    expect(
      issueBody({ kind: 'no-merged-pr', oldTip: 'a', newTip: 'b', commits: ['b'] }, 'cmhac'),
    ).toContain('not part of any merged pull request');
  });
});

describe('main', () => {
  const run = async (
    args: string[],
    d: Deps,
    env: Record<string, string>,
    issues: unknown[] = [],
  ) => {
    const e = console.error;
    const l = console.log;
    console.error = () => undefined;
    console.log = () => undefined;
    try {
      return await main(args, {
        deps: d,
        env,
        openIssue: async (i) => void issues.push(i),
      });
    } finally {
      console.error = e;
      console.log = l;
    }
  };
  it('exits 0 and opens nothing for a clean push', async () => {
    const a = commit('a');
    const b = commit('b');
    const issues: unknown[] = [];
    expect(
      await run(['--old', a, '--new', b], deps({ [b]: merged }), { GITHUB_ACTOR: 'x' }, issues),
    ).toBe(0);
    expect(issues).toEqual([]);
  });
  it('exits 1 and opens one labelled issue per finding', async () => {
    const a = commit('a');
    const b = commit('b');
    const issues: Array<{ labels: string[]; assignees: string[]; title: string }> = [];
    expect(await run(['--old', a, '--new', b], deps({}), { GITHUB_ACTOR: 'someone' }, issues)).toBe(
      1,
    );
    expect(issues).toHaveLength(1);
    expect(issues[0]?.labels).toEqual(['main-integrity']);
    expect(issues[0]?.assignees).toEqual(['cmhac']);
    expect(issues[0]?.title).toContain(b.slice(0, 8));
  });
  it('titles a rewrite of main as such and names an unknown pusher', async () => {
    const a = commit('a');
    const b = commit('b');
    git('reset', '-q', '--hard', a);
    const c = commit('c');
    const issues: Array<{ title: string; body: string }> = [];
    expect(await run(['--old', b, '--new', c], deps({ [c]: merged }), {}, issues)).toBe(1);
    expect(issues[0]?.title).toContain('main was rewritten');
    expect(issues[0]?.body).toContain('unknown');
  });
  it('exits 2 without the required arguments', async () => {
    expect(await run([], deps({}), {})).toBe(2);
  });
});

describe('tooling/ci/bootstrap-commits.json', () => {
  it('holds exactly the repository root commit, the only one allowed without a pull request', () => {
    const file = resolve(import.meta.dirname, '..', 'ci', 'bootstrap-commits.json');
    const { commits } = JSON.parse(readFileSync(file, 'utf8')) as { commits: string[] };
    const root = execFileSync('git', ['rev-list', '--max-parents=0', 'origin/main'], {
      cwd: resolve(import.meta.dirname, '..', '..'),
      encoding: 'utf8',
    })
      .trim()
      .split('\n');
    expect(commits).toEqual(root);
  });
});
