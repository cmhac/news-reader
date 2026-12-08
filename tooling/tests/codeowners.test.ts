import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = resolve(import.meta.dirname, '..', '..');
const rules = readFileSync(join(ROOT, '.github', 'CODEOWNERS'), 'utf8')
  .split('\n')
  .filter((l) => l.trim() && !l.startsWith('#'))
  .map((l) => l.trim().split(/\s+/));

describe('CODEOWNERS (spec FR-011)', () => {
  it('names Chris as the only owner of every rule', () => {
    for (const [, ...owners] of rules) expect(owners).toEqual(['@cmhac']);
  });
  it('covers every protected file and owns itself through the .github folder', () => {
    const paths = rules.map((r) => r[0]);
    for (const p of [
      '/.github/',
      '/tooling/coverage-floors.json',
      '/tooling/snug/baseline.yaml',
      '/tooling/scopes.yaml',
      '/tooling/lefthook.template.yml',
      '/lefthook.yml',
      '/.specify/memory/constitution.md',
      '/CLAUDE.md',
    ]) {
      expect(paths).toContain(p);
    }
  });
  it('points at paths that exist, so a rename cannot silently drop protection', () => {
    for (const [path] of rules) {
      const file = join(ROOT, (path as string).replace(/^\//, ''));
      if (path === '/tooling/ci/bootstrap-commits.json') continue; // added with main-integrity
      expect(existsSync(file), String(path)).toBe(true);
    }
  });
});
