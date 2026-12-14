import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  checkReport,
  frontendFiles,
  hashFiles,
  hashOwnChanges,
  reportPathFor,
} from '../src/qa-report.js';
import { parseScopes } from '../src/scopes.js';

const cfg = parseScopes(
  'scopes: { frontend: { paths: ["apps/client/**"] }, specs: { paths: ["specs/**"] } }',
);

describe('frontendFiles', () => {
  it('keeps only frontend-scope files, sorted', () => {
    expect(frontendFiles(['specs/x', 'apps/client/b.ts', 'apps/client/a.ts'], cfg)).toEqual([
      'apps/client/a.ts',
      'apps/client/b.ts',
    ]);
  });
});

describe('hashFiles', () => {
  const d = mkdtempSync(join(tmpdir(), 'qa-'));
  mkdirSync(join(d, 'apps/client'), { recursive: true });
  writeFileSync(join(d, 'apps/client/a.ts'), 'one');
  it('is stable for the same content', () => {
    expect(hashFiles(['apps/client/a.ts'], d)).toBe(hashFiles(['apps/client/a.ts'], d));
  });
  it('changes after any edit', () => {
    const before = hashFiles(['apps/client/a.ts'], d);
    writeFileSync(join(d, 'apps/client/a.ts'), 'two');
    expect(hashFiles(['apps/client/a.ts'], d)).not.toBe(before);
  });
  it('treats a deleted file differently from an empty one', () => {
    writeFileSync(join(d, 'apps/client/e.ts'), '');
    expect(hashFiles(['apps/client/e.ts'], d)).not.toBe(hashFiles(['apps/client/missing.ts'], d));
  });
});

describe('checkReport', () => {
  it('passes with no frontend change, with or without a report', () => {
    expect(checkReport([], 'h', null).ok).toBe(true);
  });
  it('fails when frontend changed and the report is missing', () => {
    const r = checkReport(['apps/client/a.ts'], 'h', null);
    expect(r.ok).toBe(false);
    expect(r.reason).toMatch(/missing/);
  });
  it('fails when the stored hash is stale', () => {
    const r = checkReport(['apps/client/a.ts'], 'new', { hash: 'old' });
    expect(r.ok).toBe(false);
    expect(r.reason).toMatch(/stale/);
  });
  it('passes when the hash matches', () => {
    expect(checkReport(['apps/client/a.ts'], 'h', { hash: 'h' }).ok).toBe(true);
  });
});

describe('reportPathFor', () => {
  it('lives in the feature folder', () => {
    expect(reportPathFor('specs/001-repo-scaffold')).toBe(
      'specs/001-repo-scaffold/visual-qa/report.json',
    );
  });
});

describe('frontendFiles without a frontend scope', () => {
  it('returns nothing', () => {
    expect(frontendFiles(['a'], parseScopes('scopes: { specs: { paths: ["specs/**"] } }'))).toEqual(
      [],
    );
  });
});

describe('hashOwnChanges', () => {
  it('falls back to the file content when git cannot diff (not a repository)', () => {
    const d = mkdtempSync(join(tmpdir(), 'qa-own-'));
    writeFileSync(join(d, 'a.ts'), 'one');
    const first = hashOwnChanges(['a.ts'], 'no-such-base', d);
    expect(first).toBe(hashOwnChanges(['a.ts'], 'no-such-base', d));
    writeFileSync(join(d, 'a.ts'), 'two');
    expect(hashOwnChanges(['a.ts'], 'no-such-base', d)).not.toBe(first);
  });
});

describe('checkReport with several accepted hashes', () => {
  it('passes when the report matches any of them', () => {
    expect(checkReport(['a'], ['new', 'old'], { hash: 'old' }).ok).toBe(true);
    expect(checkReport(['a'], ['new', 'old'], { hash: 'x' }).ok).toBe(false);
  });
});
