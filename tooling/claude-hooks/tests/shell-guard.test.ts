import { describe, expect, it } from 'vitest';
import { findViolation, splitSegments } from '../src/shell-guard.js';

describe('splitSegments', () => {
  it('splits on ; && || | and newlines outside quotes', () => {
    expect(splitSegments('a b; c && d || e | f\ng')).toEqual([
      ['a', 'b'],
      ['c'],
      ['d'],
      ['e'],
      ['f'],
      ['g'],
    ]);
  });
  it('keeps operators inside quotes as text and strips the quotes', () => {
    expect(splitSegments(`echo "a; b" 'c && d'`)).toEqual([['echo', 'a; b', 'c && d']]);
  });
  it('handles backslash escapes and a lone background ampersand', () => {
    expect(splitSegments('echo a\\ b & echo c')).toEqual([
      ['echo', 'a b'],
      ['echo', 'c'],
    ]);
  });
  it('handles an escaped quote inside double quotes and an unterminated quote', () => {
    expect(splitSegments('echo "a \\" b"')).toEqual([['echo', 'a " b']]);
    expect(splitSegments('echo "open')).toEqual([['echo', 'open']]);
  });
  it('returns nothing for blank input', () => {
    expect(splitSegments('  \n ; ')).toEqual([]);
  });
});

describe('findViolation', () => {
  it('reports the rule and a reason that says what to do instead', () => {
    const v = findViolation('git commit --no-verify -m x');
    expect(v?.rule).toBe('no-verify');
    expect(v?.reason).toMatch(/fix the failure/i);
  });
  it('stops recursing into nested shells that are too deep', () => {
    let cmd = 'git commit --no-verify';
    for (let i = 0; i < 8; i++) cmd = `bash -c '${cmd.replace(/'/g, `'\\''`)}'`;
    expect(() => findViolation(cmd)).not.toThrow();
  });
  it('ignores a shell -c with no script', () => {
    expect(findViolation('bash -c')).toBeNull();
  });
  it('ignores git with no subcommand', () => {
    expect(findViolation('git')).toBeNull();
    expect(findViolation('git -C')).toBeNull();
  });
  it('ignores a dangling git -c', () => {
    expect(findViolation('git -c')).toBeNull();
  });
  it('ignores gh with no subcommand', () => {
    expect(findViolation('gh')).toBeNull();
  });
});
