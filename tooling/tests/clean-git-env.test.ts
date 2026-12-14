import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import config from '../vitest.config.js';
import { GIT_REDIRECT_VARS, cleanGitEnv, scrubGitEnv } from '../src/clean-git-env.js';

const run = (cwd: string, ...a: string[]) =>
  execFileSync('git', a, { cwd, encoding: 'utf8', env: process.env }).trim();

function repo(prefix: string): string {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  run(dir, 'init', '-q', '-b', 'main');
  run(dir, 'config', 'user.email', 'real@example.com');
  run(dir, 'config', 'user.name', 'Real');
  writeFileSync(join(dir, 'f'), 'x');
  run(dir, 'add', '.');
  run(dir, 'commit', '-qm', 'real');
  return dir;
}

/** What a stray test would change: branches, heads, bare flag, author. */
const snapshot = (dir: string) =>
  [
    run(dir, 'for-each-ref', '--format=%(refname) %(objectname)'),
    run(dir, 'config', 'core.bare'),
    run(dir, 'config', 'user.name'),
    run(dir, 'config', 'user.email'),
  ].join('\n');

/** The kind of throwaway repo scenario the tooling tests build. */
function tempRepoScenario(): void {
  const tmp = mkdtempSync(join(tmpdir(), 'scenario-'));
  run(tmp, 'init', '-q', '-b', 'main');
  run(tmp, 'config', 'user.email', 't@example.com');
  run(tmp, 'config', 'user.name', 't');
  writeFileSync(join(tmp, 'a'), 'a');
  run(tmp, 'add', '.');
  run(tmp, 'commit', '-qm', 'init');
  run(tmp, 'checkout', '-q', '-b', 'feature');
}

const saved = { ...process.env };
afterEach(() => {
  for (const k of GIT_REDIRECT_VARS) delete process.env[k];
  Object.assign(process.env, saved);
  vi.resetModules();
});

describe('clean git environment', () => {
  it('lists the variables that redirect git', () => {
    expect([...GIT_REDIRECT_VARS].sort()).toEqual([
      'GIT_COMMON_DIR',
      'GIT_DIR',
      'GIT_INDEX_FILE',
      'GIT_OBJECT_DIRECTORY',
      'GIT_PREFIX',
      'GIT_WORK_TREE',
    ]);
  });

  it('cleanGitEnv returns a copy without them and leaves the rest', () => {
    const input = { PATH: '/bin', GIT_DIR: '/x', GIT_PREFIX: 'a/', HOME: '/h' };
    expect(cleanGitEnv(input)).toEqual({ PATH: '/bin', HOME: '/h' });
    expect(input.GIT_DIR).toBe('/x');
  });

  it('scrubGitEnv removes them from process.env', () => {
    for (const k of GIT_REDIRECT_VARS) process.env[k] = '/x';
    scrubGitEnv();
    for (const k of GIT_REDIRECT_VARS) expect(process.env[k]).toBeUndefined();
  });

  it('the test-run setup file scrubs the environment', async () => {
    process.env.GIT_DIR = '/x';
    await import('./setup-clean-git-env.js');
    expect(process.env.GIT_DIR).toBeUndefined();
  });

  it('the test runner is configured to apply the setup file to every test file', () => {
    expect(config.test?.setupFiles).toContain('tests/setup-clean-git-env.ts');
  });

  it('control: with GIT_DIR pointing at another repo, git writes into it', () => {
    const other = repo('other-');
    const before = snapshot(other);
    process.env.GIT_DIR = join(other, '.git');
    tempRepoScenario();
    delete process.env.GIT_DIR;
    expect(snapshot(other)).not.toBe(before);
  });

  it('a temp-repo scenario leaves another repo untouched once scrubbed', () => {
    const other = repo('other-');
    const before = snapshot(other);
    process.env.GIT_DIR = join(other, '.git');
    scrubGitEnv();
    tempRepoScenario();
    expect(snapshot(other)).toBe(before);
  });

  it('hook-style variables from a linked worktree leave the shared repo untouched', () => {
    const shared = repo('shared-');
    const wt = join(mkdtempSync(join(tmpdir(), 'wt-')), 'tree');
    run(shared, 'worktree', 'add', '-q', '-b', 'scratch', wt);
    const before = snapshot(shared);
    process.env.GIT_DIR = run(wt, 'rev-parse', '--absolute-git-dir');
    process.env.GIT_WORK_TREE = wt;
    process.env.GIT_INDEX_FILE = join(process.env.GIT_DIR, 'index');
    process.env.GIT_COMMON_DIR = join(shared, '.git');
    process.env.GIT_PREFIX = '';
    scrubGitEnv();
    tempRepoScenario();
    expect(snapshot(shared)).toBe(before);
  });
});
