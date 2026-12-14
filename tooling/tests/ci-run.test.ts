import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ciCommand, main, parseCiRunArgs } from '../src/ci-run.js';
import { parseJobs } from '../src/ci-jobs.js';

const jobs = parseJobs(`
pre-commit:
  jobs:
    - name: prettier
      glob: '*.ts'
      run: pnpm exec prettier --check {staged_files}
    - name: specs
      glob: {{scope:specs}}
      run: pnpm gate spec-check
    - name: types
      glob: {{scope:frontend}}
      run: pnpm gate packages --step types
pre-push:
  jobs:
    - name: layout
      run: pnpm gate if-scope frontend -- pnpm gate snug
`);

const harness = (files: string[], failing: string[] = []) => {
  const ran: string[] = [];
  const out: string[] = [];
  return {
    ran,
    out,
    deps: {
      jobs,
      changedFiles: (base: string) => {
        out.push(`base=${base}`);
        return files;
      },
      exec: (cmd: string) => {
        ran.push(cmd);
        return failing.some((f) => cmd.includes(f)) ? 1 : 0;
      },
      log: (m: string) => out.push(m),
    },
  };
};

describe('parseCiRunArgs', () => {
  it('reads --scope and --base', () => {
    expect(parseCiRunArgs(['--scope', 'frontend', '--base', 'origin/main'])).toEqual({
      scope: 'frontend',
      base: 'origin/main',
      stages: ['early', 'main'],
    });
  });
  it('reads --stage and --shard', () => {
    expect(
      parseCiRunArgs(['--scope', 'f', '--base', 'b', '--stage', 'e2e', '--shard', '2/3']),
    ).toEqual({ scope: 'f', base: 'b', stages: ['e2e'], shard: '2/3' });
    expect(parseCiRunArgs(['--scope', 'f', '--base', 'b', '--shard', 'two'])).toBeNull();
  });
  it('rejects missing or unknown options', () => {
    expect(parseCiRunArgs([])).toBeNull();
    expect(parseCiRunArgs(['--scope', 'x'])).toBeNull();
    expect(parseCiRunArgs(['--scope', 'x', '--base'])).toBeNull();
  });
});

describe('main', () => {
  it('runs every job of the scope, with changed files from the merge base', async () => {
    const h = harness(['a.ts']);
    expect(await main(['--scope', 'frontend', '--base', 'origin/main'], h.deps)).toBe(0);
    expect(h.ran).toEqual(['pnpm gate packages --step types', 'pnpm gate snug']);
    expect(h.out).toContain('base=origin/main');
  });
  it('passes only the matching changed files to per-file jobs', async () => {
    const h = harness(['a.ts', 'b.py']);
    await main(['--scope', 'files', '--base', 'origin/main'], h.deps);
    expect(h.ran).toEqual(["pnpm exec prettier --check 'a.ts'"]);
  });
  it('skips a per-file job when no changed file matches', async () => {
    const h = harness(['b.py']);
    expect(await main(['--scope', 'files', '--base', 'x'], h.deps)).toBe(0);
    expect(h.ran).toEqual([]);
    expect(h.out.join('\n')).toContain('skipped');
  });
  it('runs the remaining jobs after a failure, then fails and names each failed job', async () => {
    const h = harness([], ['types']);
    expect(await main(['--scope', 'frontend', '--base', 'x'], h.deps)).toBe(1);
    expect(h.ran).toEqual(['pnpm gate packages --step types', 'pnpm gate snug']);
    expect(h.out.join('\n')).toContain('FAILED JOBS: types');
  });
  it('returns 2 for bad usage, an unknown scope, or a job that cannot start', async () => {
    const h = harness([]);
    expect(await main([], h.deps)).toBe(2);
    expect(await main(['--scope', 'nope', '--base', 'x'], h.deps)).toBe(2);
    const broken = { ...h.deps, exec: () => 127 };
    expect(await main(['--scope', 'specs', '--base', 'x'], broken)).toBe(2);
  });
});

describe('ciCommand', () => {
  it('swaps the local recording manifest check for the artifact link check', async () => {
    const { ciCommand } = await import('../src/ci-run.js');
    expect(ciCommand('pnpm gate recording-check', 'origin/main')).toBe(
      'pnpm gate recording-link --base origin/main',
    );
    expect(ciCommand('pnpm gate recording-check', "a b'c")).toBe(
      "pnpm gate recording-link --base 'a b'\\''c'",
    );
    expect(ciCommand('pnpm gate snug', 'origin/main')).toBe('pnpm gate snug');
    expect(ciCommand('pnpm gate contracts --check', 'origin/main')).toBe(
      'pnpm gate contracts --check --base origin/main',
    );
    expect(ciCommand('pnpm gate contracts --check --base origin/main', 'origin/main')).toBe(
      'pnpm gate contracts --check --base origin/main',
    );
    expect(ciCommand('pnpm gate migration-tests --base origin/main', 'origin/develop')).toBe(
      'pnpm gate migration-tests --base origin/develop',
    );
    expect(ciCommand('pnpm gate migration-tests --base origin/main', "a b'c")).toBe(
      "pnpm gate migration-tests --base 'a b'\\''c'",
    );
  });
});

describe('ciCommand on the real hook template', () => {
  // Regression (PR 34): the base rewrite swallowed the closing quote of --reproduce "...--base origin/main"
  // and CI's sh failed with 'Syntax error: "(" unexpected'.
  it('keeps every rewritten job command valid shell', () => {
    const real = parseJobs(
      readFileSync(new URL('../lefthook.template.yml', import.meta.url), 'utf8'),
    );
    for (const job of real) {
      const cmd = ciCommand(job.command, 'origin/main');
      const r = spawnSync('sh', ['-n', '-c', cmd], { encoding: 'utf8' });
      expect(r.status, `${job.name}: ${r.stderr}`).toBe(0);
    }
    const mt = real.find((j) => j.command.includes('pnpm gate migration-tests'))!;
    expect(ciCommand(mt.command, 'origin/develop')).toContain(
      '-- pnpm gate migration-tests --base origin/develop',
    );
    expect(ciCommand(mt.command, 'origin/develop')).toContain(
      '--reproduce "pnpm gate migration-tests --base origin/develop"',
    );
  });
});

describe('stages (spec 065)', () => {
  const staged = parseJobs(`
pre-commit:
  jobs:
    - name: types
      glob: {{scope:frontend}}
      run: pnpm gate packages --step types
ci-only:
  jobs:
    - name: e2e
      stage: e2e
      run: pnpm gate if-scope frontend -- pnpm e2e {shard_args}
    - name: snug
      stage: main
      run: pnpm gate if-scope frontend -- pnpm gate snug
    - name: report
      stage: early
      run: pnpm gate if-scope frontend -- pnpm gate qa-report --check
`);
  const run = async (argv: string[], failing: string[] = []) => {
    const h = harness(['apps/client/a.ts'], failing);
    const code = await main(argv, { ...h.deps, jobs: staged });
    return { code, ran: h.ran, out: h.out };
  };
  it('runs early jobs first, then the rest in template order, and leaves e2e out by default', async () => {
    const r = await run(['--scope', 'frontend', '--base', 'origin/main']);
    expect(r.code).toBe(0);
    expect(r.ran).toEqual([
      'pnpm gate qa-report --check',
      'pnpm gate packages --step types',
      'pnpm gate snug',
    ]);
  });
  it('stops after a failed early job and says what did not run', async () => {
    const r = await run(['--scope', 'frontend', '--base', 'origin/main'], ['qa-report']);
    expect(r.code).toBe(1);
    expect(r.ran).toEqual(['pnpm gate qa-report --check']);
    expect(r.out).toContain('not run (an early check failed): snug');
  });
  it('runs one Playwright shard with its --shard argument', async () => {
    const r = await run(['--scope', 'frontend', '--base', 'b', '--stage', 'e2e', '--shard', '2/3']);
    expect(r.ran).toEqual(['pnpm e2e --shard=2/3']);
  });
  it('leaves {shard_args} empty without a shard', async () => {
    const r = await run(['--scope', 'frontend', '--base', 'b', '--stage', 'e2e']);
    expect(r.ran).toEqual(['pnpm e2e ']);
  });
});
