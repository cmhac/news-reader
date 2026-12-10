import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Ctx } from '../../src/deploy/runner.js';
import { main } from '../../src/device-build/cli.js';

const sha = '0123456789abcdef0123456789abcdef01234567';

function fakeCtx(env: Record<string, string | undefined>, status = 200): Ctx {
  return {
    masked: [],
    env,
    emitMask: () => undefined,
    run: () => ({ code: 0, stdout: '', stderr: '' }),
    http: async () => ({
      status,
      text: JSON.stringify([{ name: 'p', type: 'publishable', api_key: 'pk' }]),
    }),
  };
}

const out: string[] = [];
const err: string[] = [];
vi.spyOn(console, 'log').mockImplementation((m: string) => void out.push(m));
vi.spyOn(console, 'error').mockImplementation((m: string) => void err.push(m));
afterEach(() => {
  out.length = 0;
  err.length = 0;
});

const tmpFile = () => join(mkdtempSync(join(tmpdir(), 'devb-')), 'f');

describe('device-build cli', () => {
  it('prints build info', async () => {
    const code = await main(
      ['info', '--ref', 'refs/tags/v1.0.0', '--sha', sha, '--run', '5', '--updatable', 'true'],
      fakeCtx({}),
    );
    expect(code).toBe(0);
    expect(out).toContain('version=1.0.0');
  });

  it('writes build info to GITHUB_OUTPUT', async () => {
    const file = tmpFile();
    const code = await main(
      ['info', '--ref', 'refs/heads/main', '--sha', sha, '--run', '5', '--github-output'],
      fakeCtx({ GITHUB_OUTPUT: file }),
    );
    expect(code).toBe(0);
    expect(readFileSync(file, 'utf8')).toContain('updatable=false');
  });

  it('fails a bad tag with exit 1', async () => {
    const code = await main(
      ['info', '--ref', 'refs/tags/vX', '--sha', sha, '--run', '5'],
      fakeCtx({}),
    );
    expect(code).toBe(1);
    expect(err.join('\n')).toMatch(/vMAJOR/);
  });

  it('prints masked web settings and writes GITHUB_ENV', async () => {
    const file = tmpFile();
    const code = await main(
      ['web-env', '--github-env'],
      fakeCtx({ SUPABASE_ACCESS_TOKEN_DEV: 't', GITHUB_ENV: file }),
    );
    expect(code).toBe(0);
    expect(out).toContain('VITE_SUPABASE_PUBLISHABLE_KEY=***');
    expect(out.join('\n')).not.toContain('=pk');
    expect(readFileSync(file, 'utf8')).toContain('VITE_SUPABASE_PUBLISHABLE_KEY=pk\n');
  });

  it('prints the anon notice', async () => {
    const ctx = fakeCtx({ SUPABASE_ACCESS_TOKEN_DEV: 't' });
    ctx.http = async () => ({
      status: 200,
      text: JSON.stringify([{ name: 'anon', api_key: 'a' }]),
    });
    expect(await main(['web-env'], ctx)).toBe(0);
    expect(out.join('\n')).toMatch(/anon/);
  });

  it('fails web-env with exit 1 when the API refuses', async () => {
    expect(await main(['web-env'], fakeCtx({ SUPABASE_ACCESS_TOKEN_DEV: 't' }, 401))).toBe(1);
    expect(err.join('\n')).toMatch(/401/);
  });

  it('prints notes', async () => {
    const code = await main(
      [
        'notes',
        '--ref',
        'refs/tags/v1.0.0',
        '--sha',
        sha,
        '--run',
        '5',
        '--updatable',
        'false',
        '--repo',
        'o/r',
      ],
      fakeCtx({}),
    );
    expect(code).toBe(0);
    expect(out.join('\n')).toContain('not updatable');
  });

  it('needs every info argument and a known subcommand', async () => {
    expect(await main(['info', '--sha', sha, '--run', '1'], fakeCtx({}))).toBe(2);
    expect(await main(['info', '--ref', 'r', '--sha', sha, '--run', 'x'], fakeCtx({}))).toBe(2);
    expect(await main(['nope'], fakeCtx({}))).toBe(2);
    expect(await main([], fakeCtx({}))).toBe(2);
    expect(err.join('\n')).toMatch(/info, web-env, notes/);
  });

  it('fails --github-output without the variable', async () => {
    const code = await main(
      ['info', '--ref', 'refs/heads/m', '--sha', sha, '--run', '1', '--github-output'],
      fakeCtx({}),
    );
    expect(code).toBe(2);
    expect(err.join('\n')).toMatch(/GITHUB_OUTPUT/);
  });
});
