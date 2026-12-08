import { describe, expect, it } from 'vitest';
import { main } from '../src/scopes-cli.js';

describe('scopes cli', () => {
  const logs: string[] = [];
  const log = console.log;
  const run = async (args: string[], files: string[]) => {
    logs.length = 0;
    console.log = (m: string) => logs.push(m);
    const code = await main(args, { staged: () => files, pushed: () => files, base: () => files });
    console.log = log;
    return code;
  };
  it('prints the staged scopes as JSON', async () => {
    expect(await run(['--staged'], ['apps/client/a.ts'])).toBe(0);
    expect(JSON.parse(logs[0] as string)).toEqual(['frontend']);
  });
  it('supports --pushed and --base', async () => {
    expect(await run(['--pushed'], ['services/x.py'])).toBe(0);
    expect(JSON.parse(logs[0] as string)).toEqual(['workers']);
    expect(await run(['--base'], ['README.md'])).toBe(0);
    expect(JSON.parse(logs[0] as string)).toEqual([]);
  });
  it('requires a mode', async () => {
    expect(await run([], [])).toBe(2);
  });
});

describe('scopes cli against the real repository', () => {
  it('runs with the default sources', async () => {
    const orig = console.log;
    console.log = () => undefined;
    const codes = [await main(['--base']), await main(['--staged']), await main(['--pushed'])];
    console.log = orig;
    expect(codes).toEqual([0, 0, 0]);
  });
});
