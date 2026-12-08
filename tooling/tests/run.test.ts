import { describe, expect, it } from 'vitest';
import { main, parseArgs } from '../src/run.js';

describe('parseArgs', () => {
  it('splits options from the command after --', () => {
    const p = parseArgs([
      '--name',
      'Prettier',
      '--reproduce',
      'pnpm x',
      '--fix',
      'a',
      '--fix',
      'b',
      '--do-not',
      'c',
      '--',
      'echo',
      'hi',
    ]);
    expect(p).toEqual({
      name: 'Prettier',
      reproduce: 'pnpm x',
      fix: ['a', 'b'],
      doNot: ['c'],
      command: ['echo', 'hi'],
    });
  });
  it('returns null without a command or name', () => {
    expect(parseArgs(['--name', 'x'])).toBeNull();
    expect(parseArgs(['--', 'echo'])).toBeNull();
  });
});

describe('main', () => {
  const capture = async (args: string[]) => {
    const err: string[] = [];
    const orig = console.error;
    console.error = (m: string) => err.push(m);
    const code = await main(args);
    console.error = orig;
    return { code, err: err.join('\n') };
  };
  it('passes through success silently', async () => {
    expect(
      (await capture(['--name', 'ok', '--reproduce', 'r', '--fix', 'f', '--', 'node', '-e', '0']))
        .code,
    ).toBe(0);
  });
  it('prints the four-part message when the command fails', async () => {
    const r = await capture([
      '--name',
      'Bad',
      '--reproduce',
      'node -e "process.exit(3)"',
      '--fix',
      'fix it',
      '--',
      'node',
      '-e',
      'process.exit(3)',
    ]);
    expect(r.code).toBe(1);
    expect(r.err).toContain('FAILED: Bad');
    expect(r.err).toContain('fix it');
    expect(r.err).toContain('stop and ask Chris');
  });
  it('returns 2 when the command cannot start', async () => {
    expect(
      (
        await capture([
          '--name',
          'x',
          '--reproduce',
          'r',
          '--fix',
          'f',
          '--',
          'definitely-not-a-command-xyz',
        ])
      ).code,
    ).toBe(2);
  });
  it('returns 2 on bad usage', async () => {
    expect((await capture([])).code).toBe(2);
  });
});

describe('parseArgs ignores unknown options', () => {
  it('keeps going', () => {
    expect(parseArgs(['--name', 'n', '--what', 'x', '--', 'echo'])?.name).toBe('n');
  });
  it('treats a missing value as empty', () => {
    expect(parseArgs(['--name', 'n', '--reproduce', '--', 'echo'])?.reproduce).toBe('');
  });
});

describe('main without --reproduce', () => {
  it('falls back to the command line in the message', async () => {
    const errs: string[] = [];
    const e = console.error;
    console.error = (m: string) => errs.push(m);
    await main(['--name', 'n', '--', 'node', '-e', 'process.exit(1)']);
    console.error = e;
    expect(errs.join('\n')).toContain('node -e process.exit(1)');
  });
});
