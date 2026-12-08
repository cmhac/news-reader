import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { formatFailure } from './message.js';

export interface Metrics {
  lines?: number;
  branches?: number;
  functions?: number;
}
export type Floors = Record<string, Required<Metrics>>;
export const START_FLOOR = 90;
export const FLOORS_FILE = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  'coverage-floors.json',
);
const KEYS = ['lines', 'branches', 'functions'] as const;

const pctOf = (covered: number, total: number) => (total === 0 ? 100 : (covered / total) * 100);

export function readSummary(file: string, kind: 'ts' | 'py'): Metrics {
  if (!existsSync(file)) {
    throw new Error(
      `Coverage report not found: ${file}. Run the package tests with coverage first.`,
    );
  }
  const json = JSON.parse(readFileSync(file, 'utf8'));
  if (kind === 'ts') {
    const t = json.total;
    return { lines: t.lines.pct, branches: t.branches.pct, functions: t.functions.pct };
  }
  const t = json.totals;
  return {
    lines: pctOf(t.covered_lines, t.num_statements),
    branches: pctOf(t.covered_branches ?? 0, t.num_branches ?? 0),
  };
}

const down2 = (n: number) => Math.floor(n * 100 + 1e-9) / 100;

export function evaluate(pkg: string, actual: Metrics, floors: Floors) {
  const current = floors[pkg] ?? {
    lines: START_FLOOR,
    branches: START_FLOOR,
    functions: START_FLOOR,
  };
  const failures: string[] = [];
  const raised = { ...current };
  for (const k of KEYS) {
    const value = actual[k];
    if (value === undefined) continue;
    if (value < current[k]) failures.push(`${k} ${value}% is below the floor of ${current[k]}%`);
    else raised[k] = Math.max(current[k], down2(value));
  }
  const next: Floors = { ...floors, [pkg]: failures.length ? current : raised };
  return { failures, next };
}

const arg = (args: string[], name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};

export async function main(args: string[], floorsFile = FLOORS_FILE): Promise<number> {
  const pkg = arg(args, '--package');
  const kind = arg(args, '--kind');
  const report = arg(args, '--report');
  if (!pkg || !report || (kind !== 'ts' && kind !== 'py')) {
    console.error('Usage: pnpm gate coverage --package <name> --kind ts|py --report <file>');
    return 2;
  }
  const floors: Floors = existsSync(floorsFile) ? JSON.parse(readFileSync(floorsFile, 'utf8')) : {};
  const { failures, next } = evaluate(pkg, readSummary(report, kind), floors);
  if (failures.length) {
    console.error(
      formatFailure({
        check: `Coverage floor for ${pkg}: ${failures.join('; ')}`,
        reproduce: `pnpm --filter ${pkg} test   (or: uv run pytest) then pnpm gate coverage --package ${pkg} --kind ${kind} --report ${report}`,
        fix: [
          'Open the coverage report and find the uncovered lines and branches.',
          'Write the missing tests first, then fix code if a test shows a bug.',
          'Add a regression test for any bug you fix.',
        ],
        doNot: ['exclude files from coverage to raise the number'],
      }),
    );
    return 1;
  }
  writeFileSync(floorsFile, JSON.stringify(next, null, 2) + '\n');
  return 0;
}
