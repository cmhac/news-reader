import { describe, expect, it, vi } from 'vitest';
import { check, main, parseArgs, type MigrationTestsDeps } from '../src/migration-tests.js';

const deps = (files: string[]): MigrationTestsDeps => ({ changedFiles: vi.fn(() => files) });

function capture() {
  const out: string[] = [];
  const err: string[] = [];
  vi.spyOn(console, 'log').mockImplementation((m: string) => void out.push(String(m)));
  vi.spyOn(console, 'error').mockImplementation((m: string) => void err.push(String(m)));
  return { out, err };
}

describe('check', () => {
  it('passes when no migration changed', () => {
    expect(check(['tooling/src/a.ts', 'supabase/seed/seed.sql'])).toEqual({
      migrations: [],
      tests: [],
    });
  });
  it('lists migrations and database tests separately', () => {
    expect(
      check(['supabase/migrations/1_a.sql', 'supabase/tests/database/a.test.sql', 'README.md']),
    ).toEqual({
      migrations: ['supabase/migrations/1_a.sql'],
      tests: ['supabase/tests/database/a.test.sql'],
    });
  });
});

describe('parseArgs', () => {
  it('needs --base and nothing else', () => {
    expect(parseArgs(['--base', 'origin/main'])).toEqual({ base: 'origin/main' });
    expect(parseArgs([])).toBeNull();
    expect(parseArgs(['--base'])).toBeNull();
    expect(parseArgs(['--base', 'x', '--staged'])).toBeNull();
  });
});

describe('main', () => {
  it('passes when no migration changed', async () => {
    const { out } = capture();
    const d = deps(['tooling/src/a.ts']);
    expect(await main(['--base', 'origin/main'], d)).toBe(0);
    expect(d.changedFiles).toHaveBeenCalledWith('origin/main');
    expect(out.join('\n')).toMatch(/no migration changed/);
  });

  it('passes when a migration comes with a database test', async () => {
    const { out } = capture();
    expect(
      await main(
        ['--base', 'origin/main'],
        deps(['supabase/migrations/1_a.sql', 'supabase/tests/database/a.test.sql']),
      ),
    ).toBe(0);
    expect(out.join('\n')).toMatch(/1 migration\(s\) changed with 1 database test file\(s\)/);
  });

  it('fails a migration without a database test, naming it, with the four-part message', async () => {
    const { err } = capture();
    const code = await main(
      ['--base', 'origin/main'],
      deps([
        'supabase/migrations/1_a.sql',
        'supabase/migrations/2_b.sql',
        'supabase/seed/seed.sql',
      ]),
    );
    expect(code).toBe(1);
    const text = err.join('\n');
    expect(text).toContain('Migration tests: migrations changed without a database test');
    expect(text).toContain('supabase/migrations/1_a.sql');
    expect(text).toContain('supabase/migrations/2_b.sql');
    expect(text).toContain('pnpm gate migration-tests --base origin/main');
    expect(text).toContain('stop and ask Chris');
    expect(text).toMatch(/empty or unrelated test/);
  });

  it('exits 2 on bad arguments', async () => {
    const { err } = capture();
    expect(await main([], deps([]))).toBe(2);
    expect(err.join('\n')).toMatch(/Usage: pnpm gate migration-tests --base REF/);
  });
});
