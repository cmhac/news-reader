import { describe, expect, it } from 'vitest';
import { installHooks } from '../src/install-hooks.js';

describe('installHooks', () => {
  it('runs lefthook install in a git checkout', () => {
    const calls: string[][] = [];
    const result = installHooks({ hasGit: true, env: {}, run: (args) => (calls.push(args), 0) });
    expect(result.status).toBe('installed');
    expect(calls).toEqual([['lefthook', 'install']]);
  });

  it('fails loudly when lefthook cannot install', () => {
    const result = installHooks({ hasGit: true, env: {}, run: () => 1 });
    expect(result.status).toBe('failed');
    expect(result.message).toMatch(/lefthook install failed/);
  });

  it('skips with a notice when there is no .git directory', () => {
    const result = installHooks({ hasGit: false, env: {}, run: () => 0 });
    expect(result.status).toBe('skipped');
  });

  it('skips on Vercel builds, which never commit', () => {
    const result = installHooks({ hasGit: true, env: { VERCEL: '1' }, run: () => 0 });
    expect(result.status).toBe('skipped');
  });
});
