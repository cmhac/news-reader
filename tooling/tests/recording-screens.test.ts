import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { screenFiles, screensHash } from '../src/recording-screens.js';
import type { ScopeConfig } from '../src/scopes.js';

const cfg = {
  scopes: { frontend: { paths: ['apps/client/**', 'packages/ui/**'] } },
} as unknown as ScopeConfig;

describe('screenFiles (spec 129)', () => {
  it('keeps files that can alter a screen', () => {
    const files = ['packages/ui/src/tokens.css', 'apps/client/src/pages/Feed.tsx'];
    expect(screenFiles(files, cfg)).toEqual([...files].sort());
  });
  it('leaves out tests, fixtures, documents and everything outside the frontend', () => {
    expect(
      screenFiles(
        [
          'apps/client/tests/ui/feed.spec.ts',
          'apps/client/src/pages/Feed.test.tsx',
          'apps/client/src/gmail/__tests__/a.ts',
          'apps/client/tests/fixtures/a.json',
          'packages/ui/README.md',
          'tooling/src/record-ui.ts',
          'specs/129-faster-recordings/spec.md',
        ],
        cfg,
      ),
    ).toEqual([]);
  });
});

describe('screensHash', () => {
  const repo = () => {
    const root = mkdtempSync(join(tmpdir(), 'screens-'));
    const git = (...a: string[]) =>
      execFileSync(
        'git',
        [
          '-c',
          'user.name=t',
          '-c',
          'user.email=t@example.com',
          '-c',
          'core.hooksPath=/dev/null',
          '-c',
          'commit.gpgsign=false',
          ...a,
        ],
        { cwd: root, stdio: 'ignore' },
      );
    const commit = (file: string, text: string) => {
      mkdirSync(dirname(join(root, file)), { recursive: true });
      writeFileSync(join(root, file), text);
      git('add', '.');
      git('commit', '-m', file);
    };
    git('init', '-b', 'main');
    commit('apps/client/src/a.ts', 'one\n\n\n\n\n\ntwo\n');
    git('checkout', '-b', 'work');
    commit('apps/client/src/a.ts', 'ONE\n\n\n\n\n\ntwo\n');
    return { root, git, commit };
  };

  it('stays the same through test changes and a merge of main into the same file', () => {
    const { root, git, commit } = repo();
    const before = screensHash(cfg, root);
    commit('apps/client/tests/a.spec.ts', 'x');
    commit('docs/a.md', 'x');
    expect(screensHash(cfg, root)).toBe(before);
    git('checkout', 'main');
    commit('apps/client/src/a.ts', 'one\n\n\n\n\n\nTWO\n');
    commit('apps/client/src/b.ts', 'from main');
    git('checkout', 'work');
    git('merge', '--no-edit', 'main');
    expect(screensHash(cfg, root)).toBe(before);
  });
  it('changes when a screen file changes', () => {
    const { root, commit } = repo();
    const before = screensHash(cfg, root);
    commit('apps/client/src/c.ts', 'new');
    expect(screensHash(cfg, root)).not.toBe(before);
  });
});
