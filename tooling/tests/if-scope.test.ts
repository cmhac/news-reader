import { describe, expect, it } from 'vitest';
import { main, parseIfScope } from '../src/if-scope.js';

const deps = (scopes: string[], status = 0) => {
  const ran: string[][] = [];
  return {
    ran,
    d: {
      changedScopes: () => scopes,
      spawn: (cmd: string, args: string[]) => {
        ran.push([cmd, ...args]);
        return { status, error: undefined };
      },
    },
  };
};

describe('parseIfScope', () => {
  it('splits the scope from the command', () => {
    expect(parseIfScope(['frontend', '--', 'pnpm', 'gate', 'snug'])).toEqual({
      scope: 'frontend',
      command: ['pnpm', 'gate', 'snug'],
    });
  });
  it('rejects a missing scope, separator or command', () => {
    expect(parseIfScope([])).toBeNull();
    expect(parseIfScope(['frontend'])).toBeNull();
    expect(parseIfScope(['frontend', '--'])).toBeNull();
    expect(parseIfScope(['--', 'x'])).toBeNull();
  });
});

describe('main', () => {
  it('runs the command when the scope changed and passes its exit code on', async () => {
    const { ran, d } = deps(['frontend'], 1);
    expect(await main(['frontend', '--', 'echo', 'hi'], d)).toBe(1);
    expect(ran).toEqual([['echo', 'hi']]);
  });
  it('skips the command when only other scopes changed (specs-only push to a new branch)', async () => {
    const { ran, d } = deps(['specs']);
    expect(await main(['frontend', '--', 'pnpm', 'gate', 'snug'], d)).toBe(0);
    expect(ran).toEqual([]);
  });
  it('returns 2 for bad usage and for a command that cannot start', async () => {
    expect(await main([], deps([]).d)).toBe(2);
    const d = {
      changedScopes: () => ['frontend'],
      spawn: () => ({ status: null, error: new Error('x') }),
    };
    expect(await main(['frontend', '--', 'nope'], d)).toBe(2);
    const killed = { changedScopes: () => ['frontend'], spawn: () => ({ status: null }) };
    expect(await main(['frontend', '--', 'nope'], killed)).toBe(2);
  });
});
