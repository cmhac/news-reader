import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { checkPush, main } from '../src/push-guard.js';

const ZERO = '0'.repeat(40);
let dir: string;
const git = (...a: string[]) => execFileSync('git', a, { cwd: dir, encoding: 'utf8' }).trim();
const commit = (f: string) => {
  writeFileSync(join(dir, f), f);
  git('add', '.');
  git('commit', '-qm', f);
  return git('rev-parse', 'HEAD');
};

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'pg-'));
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 't@example.com');
  git('config', 'user.name', 't');
});

describe('checkPush', () => {
  it('allows a fast-forward of main', () => {
    const a = commit('a');
    const b = commit('b');
    expect(checkPush([`refs/heads/main ${b} refs/heads/main ${a}`], dir)).toEqual([]);
  });
  it('allows creating main', () => {
    const a = commit('a');
    expect(checkPush([`refs/heads/main ${a} refs/heads/main ${ZERO}`], dir)).toEqual([]);
  });
  it('rejects a rewrite of main', () => {
    const a = commit('a');
    const b = commit('b');
    git('reset', '-q', '--hard', a);
    const c = commit('c');
    expect(checkPush([`refs/heads/main ${c} refs/heads/main ${b}`], dir)).toHaveLength(1);
  });
  it('rejects deleting main', () => {
    const a = commit('a');
    expect(checkPush([`(delete) ${ZERO} refs/heads/main ${a}`], dir)).toHaveLength(1);
  });
  it('rejects when the remote commit is unknown locally', () => {
    commit('a');
    expect(
      checkPush(
        [`refs/heads/main ${git('rev-parse', 'HEAD')} refs/heads/main ${'1'.repeat(40)}`],
        dir,
      ),
    ).toHaveLength(1);
  });
  it('ignores other branches, even force pushes', () => {
    const a = commit('a');
    const b = commit('b');
    git('reset', '-q', '--hard', a);
    const c = commit('c');
    expect(checkPush([`refs/heads/x ${c} refs/heads/x ${b}`], dir)).toEqual([]);
  });
  it('ignores blank and malformed lines', () => {
    expect(checkPush(['', 'garbage'], dir)).toEqual([]);
  });
});

describe('main', () => {
  it('passes on empty input', async () => {
    expect(await main([], { stdin: '', cwd: dir })).toBe(0);
  });
  it('fails with a four-part message on a rewrite of main', async () => {
    const a = commit('a');
    const b = commit('b');
    git('reset', '-q', '--hard', a);
    const c = commit('c');
    const err: string[] = [];
    const orig = console.error;
    console.error = (m: string) => err.push(m);
    const code = await main([], { stdin: `refs/heads/main ${c} refs/heads/main ${b}\n`, cwd: dir });
    console.error = orig;
    expect(code).toBe(1);
    expect(err.join('\n')).toContain('stop and ask Chris');
  });
});
