import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const root = new URL('../../../', import.meta.url).pathname;
const files = execFileSync(
  'git',
  [
    'ls-files',
    'CLAUDE.md',
    '.claude/skills',
    'tooling/src',
    'tooling/README.md',
    '.specify/memory',
    'lefthook.yml',
    'tooling/lefthook.template.yml',
  ],
  { cwd: root, encoding: 'utf8' },
)
  .split('\n')
  .filter(Boolean)
  .filter((f) => !f.startsWith('.claude/skills/speckit'));

describe('the old recording upload route is gone (SC-004)', () => {
  it('has files to search', () => {
    expect(files).toContain('CLAUDE.md');
  });
  it.each([/--attach/, /Chris uploads/i, /hand the clips/i])('has no %s', (pattern) => {
    const hits = files.filter((f) => pattern.test(readFileSync(root + f, 'utf8')));
    expect(hits).toEqual([]);
  });
});
