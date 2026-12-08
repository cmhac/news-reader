import { describe, expect, it } from 'vitest';
import { handle, type Exec } from '../src/post-edit-check.js';

const root = '/repo';
const make = (results: Record<string, { code: number; out: string }> = {}) => {
  const calls: string[] = [];
  const exec: Exec = (cmd, args) => {
    calls.push([cmd, ...args].join(' '));
    return results[cmd + ' ' + (args[0] ?? '')] ?? results[cmd] ?? { code: 0, out: '' };
  };
  return { calls, exec };
};
const edit = (file_path: string) => ({ tool_input: { file_path } });
const ctx = (out: string | undefined) =>
  JSON.parse(out as string).hookSpecificOutput.additionalContext as string;

describe('post-edit-check', () => {
  it('formats then lints TypeScript and says nothing when clean', () => {
    const { calls, exec } = make();
    expect(handle(edit('/repo/apps/client/src/a.tsx'), { root, exec })).toBeUndefined();
    expect(calls).toEqual([
      'node_modules/.bin/prettier --write --ignore-unknown /repo/apps/client/src/a.tsx',
      'node_modules/.bin/eslint --no-warn-ignored /repo/apps/client/src/a.tsx',
    ]);
  });
  it('only formats non-code files such as markdown and json', () => {
    const { calls, exec } = make();
    handle(edit('/repo/CLAUDE.md'), { root, exec });
    handle(edit('/repo/package.json'), { root, exec });
    expect(calls.every((c) => c.includes('prettier'))).toBe(true);
    expect(calls).toHaveLength(2);
  });
  it('formats and lints Python with ruff', () => {
    const { calls, exec } = make();
    handle(edit('/repo/services/a.py'), { root, exec });
    expect(calls).toEqual([
      'uv run ruff format /repo/services/a.py',
      'uv run ruff check /repo/services/a.py',
    ]);
  });
  it('shows lint problems to the agent, trimmed', () => {
    const { exec } = make({ 'node_modules/.bin/eslint': { code: 1, out: 'x'.repeat(5000) } });
    const text = ctx(handle(edit('/repo/a.ts'), { root, exec }));
    expect(text).toMatch(/^ESLint reported problems in \/repo\/a\.ts/);
    expect(text.length).toBeLessThan(2200);
  });
  it('shows formatter problems too', () => {
    const { exec } = make({ 'node_modules/.bin/prettier': { code: 2, out: 'syntax error' } });
    expect(ctx(handle(edit('/repo/a.json'), { root, exec }))).toMatch(/Prettier.*syntax error/s);
  });
  it('skips other file types, paths outside the repo and missing paths silently', () => {
    const { calls, exec } = make();
    expect(handle(edit('/repo/image.png'), { root, exec })).toBeUndefined();
    expect(handle(edit('/elsewhere/a.ts'), { root, exec })).toBeUndefined();
    expect(handle({}, { root, exec })).toBeUndefined();
    expect(handle({ tool_input: { file_path: 5 } }, { root, exec })).toBeUndefined();
    expect(handle({ tool_input: 'x' }, { root, exec })).toBeUndefined();
    expect(calls).toEqual([]);
  });
});
