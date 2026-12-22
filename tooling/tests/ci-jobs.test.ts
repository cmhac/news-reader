import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { jobsForScope, parseJobs, shellQuote, withFiles } from '../src/ci-jobs.js';
import { TEMPLATE_FILE } from '../src/lefthook-gen.js';

const sample = `
pre-commit:
  jobs:
    - name: drift
      glob: {{scope:tooling}}
      run: pnpm gate lefthook --check
    - name: prettier
      glob: '*.{ts,md}'
      run: >-
        pnpm gate run --name "Prettier"
        -- pnpm exec prettier --check {staged_files}
pre-push:
  jobs:
    - name: push guard
      use_stdin: true
      run: pnpm gate push-guard
    - name: layout
      run: pnpm gate if-scope frontend -- pnpm gate snug
    - name: playwright
      run: >-
        pnpm gate if-scope frontend --
        pnpm gate run --name "PW"
        -- pnpm --filter client e2e
    - name: watch
      run: echo "Pushed."
`;

describe('parseJobs', () => {
  const jobs = parseJobs(sample);
  it('maps commit jobs by scope placeholder or file glob', () => {
    expect(jobs.find((j) => j.name === 'drift')).toMatchObject({
      phase: 'pre-commit',
      scope: 'tooling',
      fileGlob: null,
      command: 'pnpm gate lefthook --check',
    });
    expect(jobs.find((j) => j.name === 'prettier')).toMatchObject({
      scope: 'files',
      fileGlob: '*.{ts,md}',
    });
  });
  it('maps pre-push jobs by their if-scope wrapper and keeps the inner command', () => {
    expect(jobs.find((j) => j.name === 'layout')).toMatchObject({
      phase: 'pre-push',
      scope: 'frontend',
      command: 'pnpm gate snug',
    });
    expect(jobs.find((j) => j.name === 'playwright')?.command).toBe(
      'pnpm gate run --name "PW" -- pnpm --filter client e2e',
    );
  });
  it('leaves out jobs that only make sense in a local push (stdin guard, reminder)', () => {
    expect(jobs.map((j) => j.name)).toEqual(['drift', 'prettier', 'layout', 'playwright']);
  });
  it('fails loudly on a pre-push job it cannot place in a scope', () => {
    expect(() =>
      parseJobs('pre-push:\n  jobs:\n    - name: mystery\n      run: pnpm gate whatever\n'),
    ).toThrow(/mystery/);
  });
  it('fails loudly on a template with no jobs', () => {
    expect(() => parseJobs('min_version: 2.0.0\n')).toThrow(/no jobs/);
  });
});

describe('parseJobs on odd templates', () => {
  it('runs a pre-commit job without a glob every time, and scans everything instead of staged files', () => {
    const [job] = parseJobs(
      'pre-commit:\n  jobs:\n    - name: secrets\n      run: pnpm gate secrets --staged\n',
    );
    expect(job).toMatchObject({ scope: 'files', fileGlob: null });
    expect(withFiles(job!, [])).toBe('pnpm gate secrets --all');
  });
  it('names a nameless pre-push job in the error and handles a template with only one phase', () => {
    expect(() => parseJobs('pre-push:\n  jobs:\n    - run: pnpm gate x\n')).toThrow(/""/);
    expect(parseJobs("pre-commit:\n  jobs:\n    - name: a\n      glob: '*.ts'\n")[0]).toMatchObject(
      {
        command: '',
      },
    );
  });
});

describe('jobsForScope', () => {
  const jobs = parseJobs(sample);
  it('returns the jobs of one scope in file order', () => {
    expect(jobsForScope(jobs, 'frontend').map((j) => j.name)).toEqual(['layout', 'playwright']);
    expect(jobsForScope(jobs, 'files').map((j) => j.name)).toEqual(['prettier']);
    expect(jobsForScope(jobs, 'workers')).toEqual([]);
  });
});

describe('withFiles', () => {
  const [, prettier] = parseJobs(sample);
  it('substitutes only matching changed files, quoted', () => {
    expect(withFiles(prettier!, ['a.ts', 'b.py', "it's.md"])).toBe(
      "pnpm gate run --name \"Prettier\" -- pnpm exec prettier --check 'a.ts' 'it'\\''s.md'",
    );
  });
  it('returns null when no changed file matches the job glob', () => {
    expect(withFiles(prettier!, ['b.py'])).toBeNull();
  });
  it('passes a job without a file glob through unchanged', () => {
    const [drift] = parseJobs(sample);
    expect(withFiles(drift!, [])).toBe('pnpm gate lefthook --check');
  });
});

describe('shellQuote', () => {
  it('single-quotes and escapes single quotes', () => {
    expect(shellQuote('a b')).toBe("'a b'");
    expect(shellQuote("a'b")).toBe("'a'\\''b'");
  });
});

describe('the real template', () => {
  const jobs = parseJobs(readFileSync(TEMPLATE_FILE, 'utf8'));
  it('puts every non-local hook job into a CI scope (a new hook job becomes a CI job)', () => {
    const scopes = new Set(jobs.map((j) => j.scope));
    expect(scopes).toEqual(
      new Set([
        'files',
        'tooling',
        'specs',
        'frontend',
        'copy',
        'workers',
        'contracts',
        'database',
        'deploy',
      ]),
    );
  });
  it('repeats both interface text checks in CI, reading the checked-out files (spec 115)', () => {
    expect(jobsForScope(jobs, 'copy').map((j) => withFiles(j, []))).toEqual([
      'pnpm gate ui-copy --rules --all',
      'pnpm gate ui-copy --review --head',
    ]);
  });
  it('includes the pre-push browser, recording and visual QA checks in the frontend scope', () => {
    const names = jobsForScope(jobs, 'frontend').map((j) => j.name);
    expect(names).toEqual(
      expect.arrayContaining([
        'layout (Snug)',
        'playwright ui, e2e and axe',
        'ui recording',
        'visual QA report',
      ]),
    );
  });
});

describe('ci-only section (spec 065)', () => {
  const jobs = parseJobs(`
ci-only:
  jobs:
    - name: report
      stage: early
      run: pnpm gate if-scope frontend -- pnpm gate qa-report --check
    - name: snug
      run: pnpm gate if-scope frontend -- pnpm gate snug
`);
  it('reads ci-only jobs with their stage (default main)', () => {
    expect(jobs).toEqual([
      expect.objectContaining({
        phase: 'ci-only',
        scope: 'frontend',
        stage: 'early',
        command: 'pnpm gate qa-report --check',
      }),
      expect.objectContaining({ phase: 'ci-only', stage: 'main' }),
    ]);
  });
  it('fails loudly on a ci-only job outside an if-scope wrapper', () => {
    expect(() => parseJobs('ci-only:\n  jobs:\n    - name: odd\n      run: pnpm gate x\n')).toThrow(
      /odd/,
    );
  });
  it('the real template keeps the browser jobs in ci-only, early first', () => {
    const real = parseJobs(readFileSync(TEMPLATE_FILE, 'utf8')).filter(
      (j) => j.phase === 'ci-only',
    );
    expect(real.map((j) => `${j.stage}:${j.name}`)).toEqual([
      'early:visual QA report',
      'early:ui recording',
      'main:layout (Snug)',
      'e2e:playwright ui, e2e and axe',
    ]);
    expect(real.at(-1)?.command).toContain('{shard_args}');
  });
});
