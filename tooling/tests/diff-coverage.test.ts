import { describe, expect, it } from 'vitest';
import { evaluateDiff, fail, isSourceFile, parseDiff, parseLcov } from '../src/diff-coverage.js';

const diff = `diff --git a/src/a.ts b/src/a.ts
--- a/src/a.ts
+++ b/src/a.ts
@@ -1,0 +2,2 @@
+x
+y
@@ -10 +12 @@
-old
+new
diff --git a/old.ts b/old.ts
--- a/old.ts
+++ /dev/null
@@ -1,3 +0,0 @@
-gone
`;

describe('parseDiff', () => {
  it('collects added and changed line numbers per file and ignores deletions', () => {
    const m = parseDiff(diff);
    expect([...(m.get('src/a.ts') ?? [])]).toEqual([2, 3, 12]);
    expect(m.has('old.ts')).toBe(false);
  });
});

describe('parseLcov', () => {
  it('reads line hits per file', () => {
    const m = parseLcov(
      'SF:/r/src/a.ts\nDA:1,1\nDA:2,0\nend_of_record\nSF:/r/src/b.ts\nDA:5,3\nend_of_record\n',
      '/r',
    );
    expect(m.get('src/a.ts')?.get(2)).toBe(0);
    expect(m.get('src/b.ts')?.get(5)).toBe(3);
  });
});

describe('parseLcov relative paths', () => {
  it('resolves package-relative SF paths against the package dir', () => {
    const m = parseLcov('SF:src/a.ts\nDA:1,1\nend_of_record\n', '/r', '/r/pkg');
    expect(m.has('pkg/src/a.ts')).toBe(true);
  });
});

describe('isSourceFile', () => {
  it('counts src files and excludes tests, config and generated code', () => {
    expect(isSourceFile('src/a.ts')).toBe(true);
    expect(isSourceFile('src/a.test.ts')).toBe(false);
    expect(isSourceFile('tests/a.ts')).toBe(false);
    expect(isSourceFile('vite.config.ts')).toBe(false);
    expect(isSourceFile('apps/client/src/test-setup.ts')).toBe(false);
    expect(isSourceFile('src/generated/types.ts')).toBe(false);
    expect(isSourceFile('src/a.md')).toBe(false);
  });
});

describe('evaluateDiff', () => {
  const cov = parseLcov('SF:/r/src/a.ts\nDA:2,1\nDA:3,0\nDA:12,1\nend_of_record\n', '/r');
  it('lists changed executable lines with zero hits', () => {
    expect(evaluateDiff(parseDiff(diff), cov)).toEqual([{ file: 'src/a.ts', lines: [3] }]);
  });
  it('ignores changed lines that are not executable', () => {
    const m = new Map([['src/a.ts', new Set([99])]]);
    expect(evaluateDiff(m, cov)).toEqual([]);
  });
  it('fails a changed source file with no coverage data at all', () => {
    const m = new Map([['src/new.ts', new Set([1, 2])]]);
    expect(evaluateDiff(m, cov)).toEqual([{ file: 'src/new.ts', lines: [1, 2] }]);
  });
  it('ignores changed files that are not source files', () => {
    const m = new Map([['README.md', new Set([1])]]);
    expect(evaluateDiff(m, cov)).toEqual([]);
  });
});

describe('fail', () => {
  it('prints the four-part message with the uncovered lines', () => {
    const errs: string[] = [];
    const orig = console.error;
    console.error = (m: string) => errs.push(m);
    fail('Lines not covered', 'pnpm gate diff-coverage --ts x', ['src/a.ts: lines 3']);
    console.error = orig;
    expect(errs[0]).toContain('src/a.ts: lines 3');
    expect(errs[0]).toContain('stop and ask Chris');
  });
});

describe('parseDiff edge cases', () => {
  it('skips a malformed hunk header and a pure deletion hunk', () => {
    const text = '+++ b/src/a.ts\n@@ weird @@\n@@ -3,2 +2,0 @@\n';
    expect(parseDiff(text).size).toBe(0);
  });
});
