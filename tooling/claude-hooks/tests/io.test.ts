import { Readable } from 'node:stream';
import { describe, expect, it, vi } from 'vitest';
import { addContext, block, deny, readInput, run } from '../src/io.js';

const stdin = (s: string) => Readable.from([s]);

describe('readInput', () => {
  it('parses a JSON object', async () => {
    expect(await readInput(stdin('{"a":1}'))).toEqual({ a: 1 });
  });
  it('treats empty input as an empty object', async () => {
    expect(await readInput(stdin('  '))).toEqual({});
  });
  it('rejects bad JSON', async () => {
    await expect(readInput(stdin('{nope'))).rejects.toThrow();
  });
  it('rejects JSON that is not an object', async () => {
    await expect(readInput(stdin('[1]'))).rejects.toThrow(/object/);
  });
});

describe('decision writers', () => {
  it('deny names the reason', () => {
    expect(JSON.parse(deny('why'))).toEqual({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason: 'why',
      },
    });
  });
  it('block names the reason', () => {
    expect(JSON.parse(block('why'))).toEqual({ decision: 'block', reason: 'why' });
  });
  it('addContext names the event and text', () => {
    expect(JSON.parse(addContext('SessionStart', 'hi'))).toEqual({
      hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: 'hi' },
    });
  });
});

describe('run', () => {
  const io = () => {
    const out: string[] = [];
    const err: string[] = [];
    return {
      out,
      err,
      deps: { stdout: (s: string) => out.push(s), stderr: (s: string) => err.push(s) },
    };
  };

  it('prints the handler output and exits 0', async () => {
    const t = io();
    const code = await run(async (i) => `got ${String(i['x'])}`, {
      stdin: stdin('{"x":2}'),
      ...t.deps,
    });
    expect(code).toBe(0);
    expect(t.out).toEqual(['got 2']);
  });
  it('prints nothing when the handler allows', async () => {
    const t = io();
    expect(await run(async () => undefined, { stdin: stdin('{}'), ...t.deps })).toBe(0);
    expect(t.out).toEqual([]);
  });
  it('fails open on bad input with one stderr line', async () => {
    const t = io();
    expect(await run(async () => 'x', { stdin: stdin('{nope'), ...t.deps })).toBe(0);
    expect(t.out).toEqual([]);
    expect(t.err).toHaveLength(1);
    expect(t.err[0]).toMatch(/hook skipped/);
  });
  it('fails open when the handler throws, including non-errors', async () => {
    const t = io();
    await run(
      async () => {
        throw new Error('boom');
      },
      { stdin: stdin('{}'), ...t.deps },
    );
    await run(
      async () => {
        throw 'plain';
      },
      { stdin: stdin('{}'), ...t.deps },
    );
    expect(t.err[0]).toMatch(/boom/);
    expect(t.err[1]).toMatch(/plain/);
  });
  it('fails open when the handler outlives the timeout', async () => {
    const t = io();
    const code = await run(() => new Promise<string>(() => undefined), {
      stdin: stdin('{}'),
      timeoutMs: 20,
      ...t.deps,
    });
    expect(code).toBe(0);
    expect(t.err[0]).toMatch(/timed out/);
  });
  it('writes to the real stdout and stderr by default', async () => {
    const o = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const e = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    await run(async () => 'hello', { stdin: stdin('{}') });
    await run(async () => 'x', { stdin: stdin('{bad') });
    expect(o).toHaveBeenCalledWith('hello\n');
    expect(String(e.mock.calls[0]?.[0])).toMatch(/hook skipped/);
    o.mockRestore();
    e.mockRestore();
  });
});
