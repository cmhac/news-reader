import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';

import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CI_EXAMPLES } from './ci-selftest.js';
import { scrubGitEnv } from './clean-git-env.js';
import { main as coverageMain } from './coverage-floor.js';
import { main as contractsMain, type ContractsDeps } from './contracts.js';
import { main as migrationTestsMain } from './migration-tests.js';
import { main as qaMain } from './qa-report.js';
import { main as recordingMain } from './recording-check.js';
import { main as specCheckMain } from './spec-check.js';
import { chromePath, parseSnug, evaluateRun } from './snug-wrapper.js';

const here = dirname(fileURLToPath(import.meta.url));
const TOOLING = resolve(here, '..');
const REPO = resolve(TOOLING, '..');
const BIN = join(REPO, 'node_modules/.bin');

export interface Outcome {
  rejected: boolean;
  message: string;
}
export interface Example {
  name: string;
  gate: string;
  run: (tmp: string) => Promise<Outcome>;
}

/** Runs a command through `pnpm gate run`, as the hooks do, and expects the four-part message. */
function throughGate(name: string, cmd: string[], cwd: string): Outcome {
  const r = spawnSync(
    join(BIN, 'tsx'),
    [
      join(here, 'gate.ts'),
      'run',
      '--name',
      name,
      '--reproduce',
      cmd.join(' '),
      '--fix',
      'fix it',
      '--',
      ...cmd,
    ],
    { cwd, encoding: 'utf8' },
  );
  return { rejected: r.status === 1 && r.stderr.includes('stop and ask Chris'), message: r.stderr };
}

async function captured(fn: () => Promise<number>): Promise<{ code: number; err: string }> {
  const errs: string[] = [];
  const e = console.error;
  const l = console.log;
  console.error = (m: string) => errs.push(String(m));
  console.log = () => undefined;
  try {
    return { code: await fn(), err: errs.join('\n') };
  } finally {
    console.error = e;
    console.log = l;
  }
}

const rejectedBy = (r: { code: number; err: string }): Outcome => ({
  rejected: r.code === 1 && r.err.includes('stop and ask Chris'),
  message: r.err,
});

function tempRepo(tmp: string, name: string): string {
  const dir = join(tmp, name);
  mkdirSync(dir, { recursive: true });
  const git = (...a: string[]) => execFileSync('git', a, { cwd: dir, stdio: 'ignore' });
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 't@example.com');
  git('config', 'user.name', 't');
  mkdirSync(join(dir, '.specify'));
  writeFileSync(
    join(dir, '.specify/feature.json'),
    JSON.stringify({ feature_directory: 'specs/001-x' }),
  );
  writeFileSync(join(dir, 'README.md'), 'x');
  git('add', '.');
  git('commit', '-qm', 'init');
  git('checkout', '-q', '-b', 'feature');
  mkdirSync(join(dir, 'apps/client/src'), { recursive: true });
  writeFileSync(join(dir, 'apps/client/src/a.ts'), 'export const a = 1;\n');
  return dir;
}

export const EXAMPLES: Example[] = [
  {
    name: 'bad formatting',
    gate: 'Prettier',
    run: async (tmp) => {
      writeFileSync(join(tmp, 'bad.ts'), 'const   x   =  1\n');
      return throughGate(
        'Prettier formatting',
        [join(BIN, 'prettier'), '--no-config', '--check', join(tmp, 'bad.ts')],
        tmp,
      );
    },
  },
  {
    name: 'type error',
    gate: 'tsc',
    run: async (tmp) => {
      writeFileSync(join(tmp, 'types.ts'), 'export const n: number = "text";\n');
      return throughGate(
        'tsc',
        [join(BIN, 'tsc'), '--noEmit', '--strict', join(tmp, 'types.ts')],
        tmp,
      );
    },
  },
  {
    name: 'failing test',
    gate: 'Vitest',
    run: async (tmp) => {
      const dir = join(tmp, 'vt');
      mkdirSync(dir);
      writeFileSync(
        join(dir, 'x.test.ts'),
        "import { expect, it } from 'vitest';\nit('fails', () => expect(1).toBe(2));\n",
      );
      return throughGate(
        'Vitest',
        [join(TOOLING, 'node_modules/.bin/vitest'), 'run', '--root', dir, '--config', 'false'],
        tmp,
      );
    },
  },
  {
    name: 'coverage below the floor',
    gate: 'coverage floor',
    run: async (tmp) => {
      const report = join(tmp, 'summary.json');
      const floors = join(tmp, 'floors.json');
      writeFileSync(
        report,
        JSON.stringify({
          total: { lines: { pct: 50 }, branches: { pct: 50 }, functions: { pct: 50 } },
        }),
      );
      writeFileSync(floors, JSON.stringify({ p: { lines: 90, branches: 90, functions: 90 } }));
      return rejectedBy(
        await captured(() =>
          coverageMain(['--package', 'p', '--kind', 'ts', '--report', report], floors),
        ),
      );
    },
  },
  {
    name: 'layout overlap',
    gate: 'Snug',
    run: async (tmp) => {
      const html = join(tmp, 'overlap.html');
      writeFileSync(
        html,
        '<!doctype html><body style="margin:0"><div style="position:relative;width:300px;height:200px">' +
          '<button style="position:absolute;left:10px;top:10px;width:150px;height:60px">First</button>' +
          '<button style="position:absolute;left:60px;top:30px;width:150px;height:60px">Second</button></div></body>',
      );
      const chrome = chromePath();
      const r = spawnSync(
        join(TOOLING, 'node_modules/.bin/snug'),
        ['check', html, '--width', '390', '--keep-alive', '0'],
        {
          encoding: 'utf8',
          env: { ...process.env, PUPPETEER_EXECUTABLE_PATH: chrome },
        },
      );
      const result = evaluateRun(parseSnug(r.stdout), { route: '/x', width: 390 }, []);
      return {
        rejected: result.errors.length > 0,
        message: result.errors.map((e) => `${e.type} ${e.element}`).join('; '),
      };
    },
  },
  {
    name: 'accessibility violation',
    gate: 'axe',
    run: async () => {
      const [{ chromium }, { default: AxeBuilder }] = await Promise.all([
        import('@playwright/test'),
        import('@axe-core/playwright'),
      ]);
      const browser = await chromium.launch({
        executablePath: chromiumPath(process.env),
      });
      try {
        const page = await (await browser.newContext()).newPage();
        await page.setContent(
          '<!doctype html><html lang="en"><title>t</title><body><main><img src="x.png"><button></button></main></body></html>',
        );
        const v = (await new AxeBuilder({ page }).analyze()).violations;
        return { rejected: v.length > 0, message: v.map((x) => x.id).join(', ') };
      } finally {
        await browser.close();
      }
    },
  },
  {
    name: 'missing UI recording',
    gate: 'recording check',
    run: async (tmp) => {
      const root = join(tmp, 'rec');
      mkdirSync(root);
      const deps = {
        root,
        changed: () => ['apps/client/src/a.ts'],
        latestFrontendCommit: () => 'aaa',
        isAncestor: () => false,
        screens: () => 'now',
      };
      const noManifest = rejectedBy(await captured(() => recordingMain([], deps)));
      mkdirSync(join(root, '.recordings'));
      writeFileSync(
        join(root, '.recordings/manifest.json'),
        JSON.stringify({
          commit: 'old',
          clips: [{ file: 'a.mp4', route: '/feed', width: 390, mode: 'default', part: 1 }],
        }),
      );
      const stale = rejectedBy(await captured(() => recordingMain([], deps)));
      return {
        rejected: noManifest.rejected && stale.rejected,
        message: noManifest.message + stale.message,
      };
    },
  },
  {
    name: 'stale visual QA report',
    gate: 'QA report',
    run: async (tmp) => {
      const repo = tempRepo(tmp, 'qa');
      await captured(() => qaMain(['--write'], repo));
      writeFileSync(join(repo, 'apps/client/src/a.ts'), 'export const a = 2;\n');
      return rejectedBy(await captured(() => qaMain(['--check'], repo)));
    },
  },
  {
    name: 'force-push to main',
    gate: 'push guard (via Lefthook)',
    run: async (tmp) => {
      const remote = join(tmp, 'remote.git');
      execFileSync('git', ['init', '-q', '--bare', '-b', 'main', remote]);
      const repo = join(tmp, 'fp');
      mkdirSync(repo);
      const git = (...a: string[]) => execFileSync('git', a, { cwd: repo, stdio: 'ignore' });
      git('init', '-q', '-b', 'main');
      git('config', 'user.email', 't@example.com');
      git('config', 'user.name', 't');
      git('remote', 'add', 'origin', remote);
      const commit = (f: string) => {
        writeFileSync(join(repo, f), f);
        git('add', '.');
        git('commit', '-qm', f);
      };
      commit('a');
      commit('b');
      git('push', '-q', 'origin', 'main');
      writeFileSync(
        join(repo, 'lefthook.yml'),
        `pre-push:\n  jobs:\n    - name: guard\n      use_stdin: true\n      run: ${join(BIN, 'tsx')} ${join(here, 'gate.ts')} push-guard\n`,
      );
      git('reset', '-q', '--hard', 'HEAD~1');
      commit('c');
      execFileSync(join(BIN, 'lefthook'), ['install'], { cwd: repo, stdio: 'ignore' });
      const r = spawnSync('git', ['push', '--force', 'origin', 'main'], {
        cwd: repo,
        encoding: 'utf8',
      });
      return {
        rejected: r.status !== 0 && /non-fast-forward update of main/.test(r.stderr + r.stdout),
        message: r.stderr,
      };
    },
  },
  {
    name: 'stale generated contract file',
    gate: 'contracts drift',
    run: async () => {
      const deps: ContractsDeps = {
        ...contractDeps({}),
        committed: () => new Map([['packages/contracts/src/generated/a.ts', 'old']]),
        generate: () => new Map([['packages/contracts/src/generated/a.ts', 'new']]),
      };
      const r = await captured(() => contractsMain(['--check'], deps));
      return {
        rejected: r.code === 1 && r.err.includes('[drift]') && r.err.includes('stop and ask Chris'),
        message: r.err,
      };
    },
  },
  {
    name: 'breaking schema edit without a version bump',
    gate: 'contracts versions',
    run: async () => {
      const before = {
        'x-version': '1.0.0',
        type: 'object',
        required: ['a'],
        properties: { a: { type: 'string' } },
      };
      const after = {
        'x-version': '1.0.0',
        type: 'object',
        required: ['a', 'b'],
        properties: { a: { type: 'string' }, b: { type: 'string' } },
      };
      const deps: ContractsDeps = {
        ...contractDeps({ thing: after }),
        baseContract: () => ({ schemas: { thing: before }, version: '1.0.0' }),
        headVersion: () => '1.0.0',
      };
      const r = await captured(() => contractsMain(['--check', '--base', 'origin/main'], deps));
      return { rejected: r.code === 1 && r.err.includes('[versions]'), message: r.err };
    },
  },
  {
    name: 'migration without a database test',
    gate: 'migration tests',
    run: async () => {
      const r = await captured(() =>
        migrationTestsMain(['--base', 'origin/main'], {
          changedFiles: () => ['supabase/migrations/20261210000000_add_table.sql'],
        }),
      );
      return rejectedBy(r);
    },
  },
  {
    name: 'spec folder without a README',
    gate: 'spec check',
    run: async (tmp) => {
      const dir = join(tmp, 'specs/040-x');
      mkdirSync(join(tmp, '.specify'), { recursive: true });
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, 'spec.md'), '**UI impact**: none\n');
      writeFileSync(
        join(tmp, '.specify/extensions.yml'),
        [
          'installed: [git, readme]',
          'hooks:',
          '  before_specify: [{ command: speckit.git.feature, optional: false }]',
          '  after_specify: [{ command: speckit.readme.update, optional: false }]',
          '',
        ].join('\n'),
      );
      const r = await captured(() =>
        specCheckMain(
          [],
          tmp,
          () => '040-x',
          () => ['specs/040-x/spec.md'],
        ),
      );
      return {
        rejected: rejectedBy(r).rejected && r.err.includes('specs/040-x: README.md is missing'),
        message: r.err,
      };
    },
  },
];

/** Contract gate dependencies with nothing committed, generated or compared, for the broken-change examples. */
export function contractDeps(schemas: Record<string, unknown>): ContractsDeps {
  return {
    loadSchemas: () => schemas as ReturnType<ContractsDeps['loadSchemas']>,
    loadManifest: () => [],
    loadVerdicts: () => null,
    generate: () => new Map(),
    committed: () => new Map(),
    replaceGenerated: () => {},
    sourceFiles: () => new Map(),
    baseContract: () => ({ schemas: {}, version: null }),
    headVersion: () => '1.0.0',
  };
}

/**
 * The Chromium to launch: PW_CHROMIUM_PATH when set (cloud threads), else the browsers folder.
 * Tested both ways, so coverage does not depend on whether the variable is set.
 */
export function chromiumPath(
  env: NodeJS.ProcessEnv,
  fallback: () => string | undefined = chromePathForPlaywright,
): string | undefined {
  return env.PW_CHROMIUM_PATH || fallback();
}

/* v8 ignore start */
function chromePathForPlaywright(): string | undefined {
  const base = process.env.PLAYWRIGHT_BROWSERS_PATH ?? '/opt/pw-browsers';
  return existsSync(join(base, 'chromium')) ? join(base, 'chromium') : undefined;
}
/* v8 ignore stop */

export async function runExamples(
  examples: Example[],
  tmpRoot: string,
): Promise<{ name: string; gate: string; rejected: boolean; message: string }[]> {
  // The examples build throwaway repos (this runner also runs ci-selftest's); never let hook
  // variables from a linked worktree point their git commands at the real repository.
  scrubGitEnv();
  const out = [];
  for (const ex of examples) {
    const tmp = mkdtempSync(join(tmpRoot, 'ex-'));
    try {
      const o = await ex.run(tmp);
      out.push({ name: ex.name, gate: ex.gate, ...o });
    } catch (e) {
      out.push({
        name: ex.name,
        gate: ex.gate,
        rejected: false,
        message: `could not run: ${(e as Error).message}`,
      });
    }
  }
  return out;
}

export async function main(
  _args: string[],
  examples: Example[] = [...EXAMPLES, ...CI_EXAMPLES],
): Promise<number> {
  const root = join(TOOLING, '.selftest-tmp');
  mkdirSync(root, { recursive: true });
  try {
    const results = await runExamples(examples, root);
    for (const r of results)
      console.log(`${r.rejected ? 'REJECTED ' : 'NOT STOPPED'}  ${r.name} (${r.gate})`);
    const missed = results.filter((r) => !r.rejected);
    if (missed.length) {
      console.error(
        `${missed.length} of ${results.length} broken changes were not stopped:\n` +
          missed.map((m) => `- ${m.name}: ${m.message}`).join('\n'),
      );
      return 1;
    }
    console.log(`${results.length} of ${results.length} broken changes were stopped.`);
    return 0;
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}
