import { describe, expect, it, vi } from 'vitest';
import { findRecordingLink, main, type Deps } from '../src/recording-link.js';
import type { ScopeConfig } from '../src/scopes.js';
import type { GitHub } from '../src/github.js';

const cfg = { scopes: { frontend: { paths: ['apps/client/**'] } } } as unknown as ScopeConfig;

const make = (o: {
  files?: string[];
  env?: Record<string, string>;
  comments?: Array<{ body?: string | null }>;
}) => {
  const log = vi.fn();
  const getRaw = vi.fn(async () => ({ data: o.comments ?? [], next: null }));
  const deps: Deps = {
    cfg,
    env: o.env ?? { PR_NUMBER: '6', GITHUB_TOKEN: 't', GITHUB_REPOSITORY: 'o/r' },
    changed: () => o.files ?? ['apps/client/src/a.ts'],
    github: () => ({ repo: 'o/r', getRaw }) as unknown as GitHub,
    log,
  };
  return { deps, log, getRaw };
};

describe('findRecordingLink', () => {
  it('finds claude.ai artifact links, including public ones', () => {
    expect(findRecordingLink([{ body: 'x https://claude.ai/artifact/abc_1-2 y' }])).toBe(
      'https://claude.ai/artifact/abc_1-2',
    );
    expect(
      findRecordingLink([{ body: null }, { body: 'https://claude.ai/public/artifacts/Z9' }]),
    ).toBe('https://claude.ai/public/artifacts/Z9');
    expect(findRecordingLink([{}, { body: 'https://example.com/artifact/x' }])).toBeNull();
  });
});

describe('recording-link main', () => {
  it('needs --base', async () => {
    expect(await main([], make({}).deps)).toBe(2);
  });
  it('passes when no frontend file changed', async () => {
    const m = make({ files: ['specs/x.md'] });
    expect(await main(['--base', 'b'], m.deps)).toBe(0);
    expect(m.getRaw).not.toHaveBeenCalled();
  });
  it('passes outside pull requests', async () => {
    expect(await main(['--base', 'b'], make({ env: {} }).deps)).toBe(0);
  });
  it('cannot check without a token or repo', async () => {
    expect(await main(['--base', 'b'], make({ env: { PR_NUMBER: '6' } }).deps)).toBe(2);
  });
  it('passes with an artifact link comment', async () => {
    const m = make({ comments: [{ body: 'Recording: https://claude.ai/artifact/abc' }] });
    expect(await main(['--base', 'b'], m.deps)).toBe(0);
    expect(m.getRaw).toHaveBeenCalledWith('/repos/o/r/issues/6/comments?per_page=100');
  });
  it('fails without one and says how to fix it', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await main(['--base', 'b'], make({ comments: [{ body: 'lgtm' }] }).deps)).toBe(1);
    expect(String(err.mock.calls[0]?.[0])).toContain('artifact link');
    err.mockRestore();
  });
});
