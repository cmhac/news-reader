import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { parse } from 'yaml';

export const KINDS = ['secret', 'config'];
export const CONSUMERS = ['client', 'workers', 'github-actions', 'supabase-auth', 'edge-functions'];
export const STORES = [
  'vercel',
  'render-group',
  'github-actions',
  'supabase-auth',
  'supabase-vault',
  'edge-function-secrets',
];
export const ENVIRONMENTS = ['dev', 'prod'];
const NAME = /^[A-Z][A-Z0-9_]*$/;
const SKIP_DIRS = new Set(['node_modules', '.git', '.venv', 'dist', 'coverage', '.turbo']);

export interface RequiredVar {
  name: string;
  kind: string;
  consumers: string[];
  store: string;
  environments: string[];
  phase: number;
  example_in: string[];
  where: string;
  failure_if_missing: string;
}

export const REQUIRED_ENV_FILE = 'deploy/required-env.yaml';

export function loadRequiredEnv(root = '.'): RequiredVar[] {
  const file = join(root, REQUIRED_ENV_FILE);
  if (!existsSync(file)) throw new Error(`${REQUIRED_ENV_FILE} is missing`);
  const raw = parse(readFileSync(file, 'utf8')) as { variables?: unknown } | null;
  if (!raw || !Array.isArray(raw.variables)) {
    throw new Error(`${REQUIRED_ENV_FILE} must have a top-level "variables" list`);
  }
  return raw.variables as RequiredVar[];
}

/** Variable names in an .env.example, and the names that carry a value (which is not allowed). */
export function parseEnvExample(text: string): { names: string[]; withValues: string[] } {
  const names: string[] = [];
  const withValues: string[] = [];
  for (const line of text.split('\n')) {
    const m = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)$/.exec(line);
    if (!m) continue;
    const name = m[1] as string;
    names.push(name);
    if ((m[2] as string).trim() !== '') withValues.push(name);
  }
  return { names, withValues };
}

export function findEnvExamples(root = '.'): string[] {
  const out: string[] = [];
  const walk = (dir: string): void => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory()) {
        if (!SKIP_DIRS.has(e.name)) walk(join(dir, e.name));
      } else if (e.name.endsWith('.env.example')) {
        out.push(relative(root, join(dir, e.name)));
      }
    }
  };
  walk(root);
  return out.sort();
}

export function validateRequiredEnv(vars: RequiredVar[], root = '.'): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  const cache = new Map<string, string[] | null>();
  const namesIn = (path: string): string[] | null => {
    if (!cache.has(path)) {
      const file = join(root, path);
      cache.set(path, existsSync(file) ? parseEnvExample(readFileSync(file, 'utf8')).names : null);
    }
    return cache.get(path) as string[] | null;
  };
  const oneOf = (v: RequiredVar, field: string, value: string, allowed: string[]): void => {
    if (!allowed.includes(value))
      problems.push(`${v.name}: ${field} "${value}" is not one of ${allowed.join(', ')}`);
  };
  for (const v of vars) {
    if (!NAME.test(v.name)) problems.push(`${v.name}: name must be UPPER_SNAKE_CASE`);
    oneOf(v, 'kind', v.kind, KINDS);
    oneOf(v, 'store', v.store, STORES);
    v.consumers.forEach((c) => oneOf(v, 'consumer', c, CONSUMERS));
    v.environments.forEach((e) => {
      oneOf(v, 'environment', e, ENVIRONMENTS);
      const key = `${v.name}@${e}`;
      if (seen.has(key)) problems.push(`${v.name}: listed twice for ${e}`);
      seen.add(key);
    });
    if (!Number.isInteger(v.phase) || v.phase < 0 || v.phase > 4)
      problems.push(`${v.name}: phase must be an integer from 0 to 4`);
    for (const path of v.example_in) {
      const names = namesIn(path);
      if (names === null) problems.push(`${v.name}: example_in file ${path} does not exist`);
      else if (!names.includes(v.name)) problems.push(`${v.name}: missing from ${path}`);
    }
  }
  return problems;
}

/** Every .env.example may list only names that the required list owns for that file, with no values. */
export function validateEnvExamples(vars: RequiredVar[], root = '.'): string[] {
  const problems: string[] = [];
  for (const path of findEnvExamples(root)) {
    const { names, withValues } = parseEnvExample(readFileSync(join(root, path), 'utf8'));
    for (const n of withValues) problems.push(`${path}: ${n} has a value; list the name only`);
    for (const n of names) {
      const owner = vars.find((v) => v.name === n);
      if (!owner) problems.push(`${path}: ${n} is not in ${REQUIRED_ENV_FILE}`);
      else if (!owner.example_in.includes(path))
        problems.push(`${path}: ${n} is not marked example_in this file in ${REQUIRED_ENV_FILE}`);
    }
  }
  return problems;
}
