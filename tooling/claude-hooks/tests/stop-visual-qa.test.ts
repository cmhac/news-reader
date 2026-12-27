import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { handle } from '../src/stop-visual-qa.js';
import { changedAgainstBase } from '../../src/changed-files.js';
import { frontendFiles, hashFiles } from '../../src/qa-report.js';
import { loadScopes, SCOPES_FILE } from '../../src/scopes.js';

let root: string;
let warnings: string[];
const git = (...a: string[]) => execFileSync('git', a, { cwd: root, encoding: 'utf8' }).trim();
const write = (p: string, c: string) => {
  mkdirSync(join(root, p, '..'), { recursive: true });
  writeFileSync(join(root, p), c);
};
const deps = () => ({ root, warn: (s: string) => warnings.push(s) });
const writeReport = () => {
  const files = frontendFiles(changedAgainstBase(root), loadScopes(SCOPES_FILE));
  write(
    'specs/009-x/visual-qa/report.json',
    JSON.stringify({ hash: hashFiles(files, root), modes: ['light'], findings: [] }),
  );
};

beforeEach(() => {
  warnings = [];
  root = mkdtempSync(join(tmpdir(), 'svq-'));
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 't@example.com');
  git('config', 'user.name', 't');
  write('.specify/feature.json', JSON.stringify({ feature_directory: 'specs/009-x' }));
  write('README.md', 'x');
  git('add', '.');
  git('commit', '-qm', 'init');
  git('checkout', '-q', '-b', 'feature');
});

describe('stop-visual-qa', () => {
  it('allows when no frontend file changed', () => {
    write('services/a.py', 'x');
    expect(handle({}, deps())).toBeUndefined();
  });

  it('blocks a frontend change that has no report, with how to fix it', () => {
    write('apps/client/src/a.tsx', 'x');
    const out = JSON.parse(handle({}, deps()) as string);
    expect(out.decision).toBe('block');
    expect(out.reason).toMatch(/report is missing/);
    expect(out.reason).toMatch(/visual-qa/);
    expect(out.reason).toMatch(/overflow: hidden/);
    expect(out.reason).toMatch(/record only the changed flows, once/);
  });

  it('allows when the report matches the changed files', () => {
    write('apps/client/src/a.tsx', 'x');
    writeReport();
    expect(handle({}, deps())).toBeUndefined();
  });

  it('blocks as stale when a frontend file changes after the report', () => {
    write('apps/client/src/a.tsx', 'x');
    writeReport();
    write('apps/client/src/a.tsx', 'changed');
    const out = JSON.parse(handle({}, deps()) as string);
    expect(out.reason).toMatch(/stale/);
  });

  it('counts frontend work that is already committed', () => {
    write('apps/client/src/a.tsx', 'x');
    git('add', '.');
    git('commit', '-qm', 'ui');
    const out = JSON.parse(handle({}, deps()) as string);
    expect(out.decision).toBe('block');
  });

  it('does not loop: when the stop hook is already active it allows and warns', () => {
    write('apps/client/src/a.tsx', 'x');
    expect(handle({ stop_hook_active: true }, deps())).toBeUndefined();
    expect(warnings[0]).toMatch(/report is missing/);
  });

  it('allows and says so when the feature file is missing', () => {
    write('apps/client/src/a.tsx', 'x');
    execFileSync('rm', [join(root, '.specify/feature.json')]);
    expect(handle({}, deps())).toBeUndefined();
    expect(warnings[0]).toMatch(/feature/i);
  });
});
