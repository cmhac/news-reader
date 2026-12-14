import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  changedAgainstBase,
  changedSince,
  mergeBase,
  pushedFiles,
  stagedFiles,
  stagedFilesOwnChange,
} from '../src/changed-files.js';

let dir: string;
const git = (...args: string[]) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' }).trim();
const write = (p: string, c = 'x') => {
  mkdirSync(join(dir, p, '..'), { recursive: true });
  writeFileSync(join(dir, p), c);
};

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'cf-'));
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 't@example.com');
  git('config', 'user.name', 't');
  write('a.txt');
  git('add', '.');
  git('commit', '-qm', 'init');
});

describe('changed files', () => {
  it('lists staged files', () => {
    write('apps/client/x.ts');
    git('add', '.');
    write('unstaged.ts');
    expect(stagedFiles(dir)).toEqual(['apps/client/x.ts']);
  });

  describe('stagedFilesOwnChange', () => {
    const startMerge = () => {
      git('checkout', '-q', '-b', 'other');
      write('packages/contracts/schema.json', 'from main');
      git('add', '.');
      git('commit', '-qm', 'contract on other');
      git('checkout', '-q', 'main');
      git('checkout', '-q', '-b', 'feature');
      write('own.txt', 'feature change');
      git('add', '.');
      git('commit', '-qm', 'feature');
    };

    it('equals the staged files outside a merge', () => {
      write('x.ts');
      git('add', '.');
      expect(stagedFilesOwnChange(dir)).toEqual(['x.ts']);
    });

    it('leaves out files that arrive from the merged-in parent', () => {
      startMerge();
      git('merge', '--no-commit', '--no-ff', 'other');
      expect(stagedFiles(dir)).toContain('packages/contracts/schema.json');
      expect(stagedFilesOwnChange(dir)).toEqual([]);
    });

    it('keeps a file the branch edits on top of the merge', () => {
      startMerge();
      git('merge', '--no-commit', '--no-ff', 'other');
      write('packages/contracts/schema.json', 'edited by the branch');
      write('supabase/migrations/new.sql', 'mine');
      git('add', '.');
      expect(stagedFilesOwnChange(dir).sort()).toEqual([
        'packages/contracts/schema.json',
        'supabase/migrations/new.sql',
      ]);
    });
  });

  it('finds the merge base with main', () => {
    git('checkout', '-q', '-b', 'feature');
    expect(mergeBase(dir)).toBe(git('rev-parse', 'main'));
  });

  it('falls back to HEAD~ root when there is no main', () => {
    git('branch', '-m', 'trunk');
    expect(mergeBase(dir)).toBe(git('rev-list', '--max-parents=0', 'HEAD'));
  });

  it('lists committed, uncommitted and untracked changes against the base', () => {
    git('checkout', '-q', '-b', 'feature');
    write('committed.ts');
    git('add', '.');
    git('commit', '-qm', 'c');
    write('a.txt', 'changed');
    write('untracked.ts');
    expect(changedAgainstBase(dir).sort()).toEqual(['a.txt', 'committed.ts', 'untracked.ts']);
  });

  it('lists pushed files for a branch with no upstream using the merge base', () => {
    git('checkout', '-q', '-b', 'feature');
    write('p.ts');
    git('add', '.');
    git('commit', '-qm', 'p');
    expect(pushedFiles(dir)).toEqual(['p.ts']);
  });

  it('lists pushed files since the upstream when one exists', () => {
    const remote = mkdtempSync(join(tmpdir(), 'remote-'));
    execFileSync('git', ['init', '-q', '--bare', '-b', 'main'], { cwd: remote });
    git('remote', 'add', 'origin', remote);
    git('push', '-q', '-u', 'origin', 'main');
    git('checkout', '-q', '-b', 'feature');
    write('one.ts');
    git('add', '.');
    git('commit', '-qm', 'one');
    git('push', '-q', '-u', 'origin', 'feature');
    write('two.ts');
    git('add', '.');
    git('commit', '-qm', 'two');
    expect(pushedFiles(dir)).toEqual(['two.ts']);
  });
});

describe('pushedFiles after merging main in (spec 065)', () => {
  it('leaves out files that only arrived from main', () => {
    git('checkout', '-qb', 'feature');
    write('mine.ts');
    git('add', '.');
    git('commit', '-qm', 'mine');
    git('checkout', '-q', 'main');
    write('supabase/from-main.sql');
    git('add', '.');
    git('commit', '-qm', 'main moves on');
    git('checkout', '-q', 'feature');
    git('merge', '-q', '--no-edit', 'main');
    expect(pushedFiles(dir)).toEqual(['mine.ts']);
  });
});

describe('pushedFiles on the merge base itself (spec 065)', () => {
  it('returns the plain pushed list when HEAD is the merge base', () => {
    git('checkout', '-qb', 'feature');
    expect(pushedFiles(dir)).toEqual([]);
  });
});

describe('outside a git repository', () => {
  it('throws instead of returning an empty list', () => {
    expect(() => stagedFiles(mkdtempSync(join(tmpdir(), 'nogit-')))).toThrow();
  });

  it('lists files committed since the merge base with a given ref (CI: pull request diff)', () => {
    git('checkout', '-qb', 'feature');
    write('specs/s.md');
    git('add', '.');
    git('commit', '-qm', 'spec');
    git('checkout', '-q', 'main');
    write('main-only.txt');
    git('add', '.');
    git('commit', '-qm', 'main moves on');
    git('checkout', '-q', 'feature');
    expect(changedSince('main', dir)).toEqual(['specs/s.md']);
  });
  it('returns nothing when the ref is the head', () => {
    expect(changedSince('HEAD', dir)).toEqual([]);
  });
});
