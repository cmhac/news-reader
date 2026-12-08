import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import {
  checkSchemas,
  checkVersions,
  compareResults,
  diffTrees,
  findRedefinitions,
  typeNames,
  type JsonObject,
  type ManifestEntry,
  type Problem,
  type SchemaSet,
  type Verdicts,
} from './contracts-core.js';
import { formatFailure } from './message.js';

export const TS_GENERATED = 'packages/contracts/src/generated';
export const PY_GENERATED = 'packages/contracts-py/src/news_reader_contracts/generated';

export interface ContractsDeps {
  loadSchemas: () => SchemaSet;
  loadManifest: () => ManifestEntry[];
  loadVerdicts: (lang: 'ts' | 'py') => Verdicts | null;
  /** Fresh generator output, keyed by repository-relative path. */
  generate: () => Map<string, string>;
  /** What is committed in the two generated folders, same keys. */
  committed: () => Map<string, string>;
  replaceGenerated: (fresh: Map<string, string>) => void;
  /** Hand-written .ts, .tsx and .py files, keyed by repository-relative path. */
  sourceFiles: () => Map<string, string>;
  baseContract: (ref: string) => { schemas: SchemaSet; version: string | null };
  headVersion: () => string;
}

const REPRODUCE = 'pnpm gate contracts --check';

function report(problems: Problem[]): number {
  if (problems.length === 0) {
    console.log('contracts: all checks passed');
    return 0;
  }
  const stale = problems.some((p) => p.check === 'drift');
  const lines = problems.map((p) => `[${p.check}] ${p.message}`).join('\n');
  console.error(
    formatFailure({
      check: 'Data contract',
      reproduce: REPRODUCE,
      fix: [
        ...(stale ? ['Run `pnpm gate contracts --write` and commit the regenerated files.'] : []),
        'Change the schema in packages/contracts/schemas, never a generated file or a copy of a contract type.',
        'Raise x-version (and packages/contracts/VERSION) when a schema changes; a breaking change needs a major bump.',
        'Add a regression fixture in packages/contracts/fixtures for every rule you fix.',
      ],
      doNot: ['edit a generated file by hand', 'redefine a contract type in hand-written code'],
    }) +
      '\n\nProblems:\n' +
      lines,
  );
  return 1;
}

export function parseArgs(argv: string[]): { write: boolean; base: string | null } | null {
  let write = false;
  let base: string | null = null;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--write') write = true;
    else if (a === '--check') write = false;
    else if (a === '--base') {
      base = argv[++i] ?? null;
      if (!base) return null;
    } else return null;
  }
  return { write, base };
}

export async function main(argv: string[], deps: ContractsDeps = realDeps()): Promise<number> {
  const args = parseArgs(argv);
  if (!args) {
    console.error('Usage: pnpm gate contracts [--write | --check] [--base REF]');
    return 2;
  }
  const schemas = deps.loadSchemas();
  if (args.write) {
    deps.replaceGenerated(deps.generate());
    console.log('contracts: generated files rewritten');
    return 0;
  }
  const problems: Problem[] = [...checkSchemas(schemas)];
  problems.push(...diffTrees(deps.committed(), deps.generate()));
  problems.push(...findRedefinitions(deps.sourceFiles(), typeNames(schemas)));
  problems.push(
    ...compareResults(
      deps.loadManifest(),
      deps.loadVerdicts('ts'),
      deps.loadVerdicts('py'),
      Object.keys(schemas),
    ),
  );
  if (args.base) {
    const base = deps.baseContract(args.base);
    problems.push(...checkVersions(base.schemas, schemas, base.version, deps.headVersion()));
  }
  return report(problems);
}

/* v8 ignore start */
const run = (cmd: string, args: string[], cwd?: string): string => {
  const r = spawnSync(cmd, args, { cwd, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) {
    throw new Error(
      `${cmd} ${args.join(' ')} failed:\n${r.stderr || r.stdout || r.error?.message}`,
    );
  }
  return r.stdout;
};

function readTree(dir: string, root: string, out = new Map<string, string>()): Map<string, string> {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir).sort()) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      if (name !== '__pycache__') readTree(p, root, out);
    } else out.set(relative(root, p), readFileSync(p, 'utf8'));
  }
  return out;
}

function realDeps(root = process.cwd()): ContractsDeps {
  const schemaDir = join(root, 'packages/contracts/schemas');
  const loadDir = (dir: string, files: string[]): SchemaSet =>
    Object.fromEntries(
      files.map((f) => [
        f.replace('.schema.json', ''),
        JSON.parse(readFileSync(join(dir, f), 'utf8')) as JsonObject,
      ]),
    );
  return {
    loadSchemas: () =>
      loadDir(
        schemaDir,
        readdirSync(schemaDir)
          .filter((f) => f.endsWith('.schema.json'))
          .sort(),
      ),
    loadManifest: () =>
      JSON.parse(readFileSync(join(root, 'packages/contracts/fixtures/manifest.json'), 'utf8')),
    loadVerdicts: (lang) => {
      const file = join(root, '.contracts-results', `${lang}.json`);
      return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as Verdicts) : null;
    },
    generate: () => {
      const tmp = mkdtempSync(join(tmpdir(), 'contracts-'));
      try {
        run('node', ['packages/contracts/scripts/generate-ts.mjs', join(tmp, 'ts')], root);
        run(
          'uv',
          [
            'run',
            'datamodel-codegen',
            '--input',
            'packages/contracts/schemas',
            '--input-file-type',
            'jsonschema',
            '--output-model-type',
            'pydantic_v2.BaseModel',
            '--disable-timestamp',
            '--formatters',
            'black',
            'isort',
            '--use-annotated',
            '--field-constraints',
            '--output',
            join(tmp, 'py'),
          ],
          root,
        );
        const out = new Map<string, string>();
        for (const [p, t] of readTree(join(tmp, 'ts'), join(tmp, 'ts')))
          out.set(join(TS_GENERATED, p), t);
        for (const [p, t] of readTree(join(tmp, 'py'), join(tmp, 'py')))
          out.set(join(PY_GENERATED, p), t);
        return out;
      } finally {
        rmSync(tmp, { recursive: true, force: true });
      }
    },
    committed: () => {
      const out = new Map<string, string>();
      for (const dir of [TS_GENERATED, PY_GENERATED]) {
        for (const [p, t] of readTree(join(root, dir), join(root, dir))) out.set(join(dir, p), t);
      }
      return out;
    },
    replaceGenerated: (fresh) => {
      for (const dir of [TS_GENERATED, PY_GENERATED])
        rmSync(join(root, dir), { recursive: true, force: true });
      for (const [p, t] of fresh) {
        mkdirSync(dirname(join(root, p)), { recursive: true });
        writeFileSync(join(root, p), t);
      }
    },
    sourceFiles: () => {
      const listed = run('git', ['ls-files', '*.ts', '*.tsx', '*.py'], root)
        .split('\n')
        .filter(Boolean);
      const out = new Map<string, string>();
      for (const f of listed) {
        if (f.includes('/generated/') || f.startsWith('.specify/') || f.startsWith('.claude/'))
          continue;
        if (existsSync(join(root, f))) out.set(f, readFileSync(join(root, f), 'utf8'));
      }
      return out;
    },
    baseContract: (ref) => {
      const names = run('git', ['ls-tree', '--name-only', ref, 'packages/contracts/schemas/'], root)
        .split('\n')
        .filter((f) => f.endsWith('.schema.json'));
      const schemas: SchemaSet = {};
      for (const f of names) {
        const name = f.split('/').pop()!.replace('.schema.json', '');
        schemas[name] = JSON.parse(run('git', ['show', `${ref}:${f}`], root)) as JsonObject;
      }
      const v = spawnSync('git', ['show', `${ref}:packages/contracts/VERSION`], {
        cwd: root,
        encoding: 'utf8',
      });
      return { schemas, version: v.status === 0 ? v.stdout.trim() : null };
    },
    headVersion: () => readFileSync(join(root, 'packages/contracts/VERSION'), 'utf8').trim(),
  };
}
/* v8 ignore stop */
