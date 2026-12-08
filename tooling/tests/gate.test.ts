import { describe, expect, it } from 'vitest';
import { dispatch } from '../src/gate.js';

describe('dispatch', () => {
  const registry = {
    ok: async () => 0,
    bad: async () => 1,
    boom: async () => {
      throw new Error('tool missing');
    },
  };
  it('returns the command exit code', async () => {
    expect(await dispatch(['ok'], registry)).toBe(0);
    expect(await dispatch(['bad'], registry)).toBe(1);
  });
  it('passes arguments through', async () => {
    let seen: string[] = [];
    await dispatch(['x', '--a', 'b'], { x: async (a) => ((seen = a), 0) });
    expect(seen).toEqual(['--a', 'b']);
  });
  it('returns 2 for an unknown command', async () => {
    expect(await dispatch(['nope'], registry)).toBe(2);
    expect(await dispatch([], registry)).toBe(2);
  });
  it('returns 2, never a pass, when a command throws', async () => {
    expect(await dispatch(['boom'], registry)).toBe(2);
  });
});

describe('dispatch without a command', () => {
  it('names the known commands', async () => {
    const errs: string[] = [];
    const e = console.error;
    console.error = (m: string) => errs.push(m);
    await dispatch([], { a: async () => 0 });
    console.error = e;
    expect(errs[0]).toContain('Known: a');
  });
});

describe('dispatch with a non-Error throw', () => {
  it('still returns 2', async () => {
    const e = console.error;
    console.error = () => undefined;
    const code = await dispatch(['x'], {
      x: async () => {
        throw 'plain string';
      },
    });
    console.error = e;
    expect(code).toBe(2);
  });
});
