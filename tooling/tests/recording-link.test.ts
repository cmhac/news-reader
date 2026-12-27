import { describe, expect, it, vi } from 'vitest';
import {
  findNoScreenChange,
  findRecordingLink,
  isArtifactLink,
  main,
  type Deps,
} from '../src/recording-link.js';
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

describe('findNoScreenChange (spec 129)', () => {
  const find = (body: string) => findNoScreenChange([{ body: null }, { body }]);
  it('reads the reason from a line of its own', () => {
    expect(find('No screen change: only the retry timing moved')).toBe(
      'only the retry timing moved',
    );
    expect(find('Hello\r\n**No screen change:** types only, no markup\r\nBye')).toBe(
      'types only, no markup',
    );
  });
  it('needs a real reason', () => {
    for (const body of [
      'No screen change:',
      'No screen change: none',
      'No screen change:\nThe next line is not a reason',
      'post the line "No screen change: <reason>".',
      'No screen change: <reason goes here>',
      'There is no screen change here, honestly',
    ])
      expect(find(body), body).toBeNull();
  });
});

describe('isArtifactLink', () => {
  it('accepts only a whole artifact URL', () => {
    expect(isArtifactLink('https://claude.ai/artifact/abc_1-2')).toBe(true);
    expect(isArtifactLink('https://claude.ai/public/artifacts/Z9')).toBe(true);
    expect(isArtifactLink('see https://claude.ai/artifact/abc')).toBe(false);
    expect(isArtifactLink('https://claude.ai/artifact/abc and more')).toBe(false);
    expect(isArtifactLink('https://claude.ai/chat/abc')).toBe(false);
    expect(isArtifactLink('https://example.com/artifact/abc')).toBe(false);
    expect(isArtifactLink('')).toBe(false);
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
  it('passes when a comment says no screen changed and why (spec 129)', async () => {
    const m = make({ comments: [{ body: 'No screen change: only a type was renamed' }] });
    expect(await main(['--base', 'b'], m.deps)).toBe(0);
    expect(m.log).toHaveBeenCalledWith(expect.stringContaining('only a type was renamed'));
  });
  it('fails without one and says how to fix it', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await main(['--base', 'b'], make({ comments: [{ body: 'lgtm' }] }).deps)).toBe(1);
    const text = String(err.mock.calls[0]?.[0]);
    expect(text).toContain('artifact link');
    for (const word of [
      'pnpm record:ui',
      'publish',
      'comment',
      'pnpm record:link',
      'No screen change:',
    ])
      expect(text).toContain(word);
    expect(text).not.toMatch(/--attach|hand the clips|Chris uploads/i);
    err.mockRestore();
  });
  it('only warns on a draft pull request', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const m = make({
      comments: [{ body: 'lgtm' }],
      env: { PR_NUMBER: '6', GITHUB_TOKEN: 't', GITHUB_REPOSITORY: 'o/r', NR_PR_DRAFT: 'true' },
    });
    expect(await main(['--base', 'b'], m.deps)).toBe(0);
    expect(String(err.mock.calls.at(-1)?.[0])).toContain('WARNING only');
    err.mockRestore();
  });
});
