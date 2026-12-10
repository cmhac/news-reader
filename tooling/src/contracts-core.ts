/** Pure checks for the data contract. File and process access lives in contracts.ts. */

export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
export type JsonObject = { [key: string]: Json };
export type SchemaSet = Record<string, JsonObject>;

export interface Problem {
  check: string;
  message: string;
}

const isObject = (v: Json | undefined): v is JsonObject =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const SEMVER = /^(\d+)\.(\d+)\.(\d+)$/;

export function parseSemver(v: string): [number, number, number] | null {
  const m = SEMVER.exec(v);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

/** Positive when a is newer than b. Both must be valid semver. */
export function compareSemver(a: string, b: string): number {
  const x = parseSemver(a);
  const y = parseSemver(b);
  if (!x || !y) throw new Error(`Not a semantic version: ${!x ? a : b}`);
  for (let i = 0; i < 3; i++) {
    const d = (x[i] as number) - (y[i] as number);
    if (d !== 0) return d;
  }
  return 0;
}

/** Rules every schema file must meet (contracts/gates.md, check 1). */
export function checkSchemas(schemas: SchemaSet): Problem[] {
  const problems: Problem[] = [];
  const add = (name: string, message: string) =>
    problems.push({ check: 'schemas', message: `${name}.schema.json: ${message}` });
  const titles = new Map<string, string>();
  for (const [name, s] of Object.entries(schemas)) {
    const expectedId = `https://news-reader.invalid/schemas/${name}.schema.json`;
    if (s['$id'] !== expectedId) add(name, `$id must be ${expectedId}`);
    const title = s['title'];
    if (typeof title !== 'string' || !/^[A-Z][A-Za-z0-9]*$/.test(title)) {
      add(name, 'title must be a PascalCase type name');
    } else if (titles.has(title)) {
      add(name, `title ${title} is already used by ${titles.get(title)}.schema.json`);
    } else titles.set(title, name);
    const version = s['x-version'];
    if (typeof version !== 'string' || !parseSemver(version)) {
      add(name, 'x-version must be a semantic version such as 1.0.0');
    }
    const db = s['x-db'];
    if (db !== undefined) {
      const table = isObject(db) ? db['table'] : undefined;
      if (typeof table !== 'string' || !/^[a-z][a-z_]*$/.test(table)) {
        add(name, 'x-db.table must be a snake_case table name');
      }
    }
  }
  return problems;
}

/** Names of the generated types: the schemas' titles. */
export function typeNames(schemas: SchemaSet): string[] {
  return Object.values(schemas)
    .map((s) => s['title'])
    .filter((t): t is string => typeof t === 'string');
}

/** Generated output differs from what is committed (contracts/gates.md, check 2). */
export function diffTrees(committed: Map<string, string>, fresh: Map<string, string>): Problem[] {
  const problems: Problem[] = [];
  for (const [path, text] of fresh) {
    if (!committed.has(path)) {
      problems.push({
        check: 'drift',
        message: `${path} is missing (generated file not committed)`,
      });
    } else if (committed.get(path) !== text) {
      problems.push({ check: 'drift', message: `${path} is out of date with the schemas` });
    }
  }
  for (const path of committed.keys()) {
    if (!fresh.has(path)) {
      problems.push({ check: 'drift', message: `${path} is no longer generated; delete it` });
    }
  }
  return problems.sort((a, b) => a.message.localeCompare(b.message));
}

const COMMENT = /^\s*(\/\/|#|\*|\/\*)/;

/** Hand-written declarations that reuse a generated type name (contracts/gates.md, check 3). */
export function findRedefinitions(files: Map<string, string>, names: string[]): Problem[] {
  const problems: Problem[] = [];
  if (names.length === 0) return problems;
  const alt = names.join('|');
  const ts = new RegExp(
    `^\\s*(?:export\\s+)?(?:declare\\s+)?(?:interface|type|class|enum)\\s+(${alt})\\b`,
  );
  const py = new RegExp(`^\\s*class\\s+(${alt})\\b`);
  for (const [path, text] of files) {
    const re = path.endsWith('.py') ? py : ts;
    text.split('\n').forEach((line, i) => {
      if (COMMENT.test(line)) return;
      const m = re.exec(line);
      if (m) {
        problems.push({
          check: 'redefinition',
          message: `${path}:${i + 1} declares ${m[1]}, which is a generated contract type`,
        });
      }
    });
  }
  return problems;
}

export interface ManifestEntry {
  file: string;
  schema: string;
  expect: 'valid' | 'invalid';
}
export type Verdicts = Record<string, boolean>;

/** TypeScript and Python verdicts agree with each other and with the manifest (check 4). */
export function compareResults(
  manifest: ManifestEntry[],
  ts: Verdicts | null,
  py: Verdicts | null,
  schemaNames: string[],
): Problem[] {
  const problems: Problem[] = [];
  const add = (message: string) => problems.push({ check: 'fixtures', message });
  if (!ts) add('.contracts-results/ts.json is missing: run the contracts package tests first');
  if (!py) add('.contracts-results/py.json is missing: run the contracts-py tests first');
  const seen = new Map<string, Set<string>>();
  for (const e of manifest) {
    const kinds = seen.get(e.schema) ?? new Set<string>();
    kinds.add(e.expect);
    seen.set(e.schema, kinds);
    const want = e.expect === 'valid';
    if (ts && py) {
      const t = ts[e.file];
      const p = py[e.file];
      if (t === undefined || p === undefined) {
        add(`${e.file} has no verdict from ${t === undefined ? 'TypeScript' : 'Python'}`);
      } else if (t !== p) {
        add(
          `${e.file}: TypeScript says ${t ? 'valid' : 'invalid'}, Python says ${p ? 'valid' : 'invalid'}`,
        );
      } else if (t !== want) {
        add(
          `${e.file}: both languages say ${t ? 'valid' : 'invalid'}, the manifest says ${e.expect}`,
        );
      }
    }
  }
  for (const name of schemaNames) {
    const kinds = seen.get(name);
    if (!kinds?.has('valid')) add(`schema ${name} has no valid fixture`);
    if (!kinds?.has('invalid')) add(`schema ${name} has no invalid fixture`);
  }
  return problems;
}

function sameJson(a: Json | undefined, b: Json | undefined): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

const typeSet = (v: Json | undefined): string[] =>
  v === undefined ? [] : Array.isArray(v) ? (v as string[]) : [v as string];

const LOWER_BOUNDS = ['minimum', 'minLength', 'minItems', 'exclusiveMinimum'];
const UPPER_BOUNDS = ['maximum', 'maxLength', 'maxItems', 'exclusiveMaximum'];

/** Conservative structural comparison: when unsure, it says "breaking". */
export function breakingChanges(
  before: Json | undefined,
  after: Json | undefined,
  path = '',
): string[] {
  if (!isObject(before) || !isObject(after)) {
    return sameJson(before, after) ? [] : [`${path || 'schema'} changed`];
  }
  const out: string[] = [];
  const where = (key: string) => (path ? `${path}.${key}` : key);

  const oldProps = isObject(before['properties']) ? before['properties'] : {};
  const newProps = isObject(after['properties']) ? after['properties'] : {};
  for (const key of Object.keys(oldProps)) {
    if (!(key in newProps)) out.push(`${where(key)} was removed`);
    else out.push(...breakingChanges(oldProps[key], newProps[key], where(key)));
  }

  const oldReq = Array.isArray(before['required']) ? (before['required'] as string[]) : [];
  const newReq = Array.isArray(after['required']) ? (after['required'] as string[]) : [];
  for (const key of newReq) {
    if (!oldReq.includes(key)) out.push(`${where(key)} became required`);
  }

  const oldTypes = typeSet(before['type']);
  const newTypes = typeSet(after['type']);
  if (oldTypes.some((t) => !newTypes.includes(t))) {
    out.push(`${path || 'schema'} type narrowed`);
  }

  if (Array.isArray(before['enum'])) {
    const newEnum = Array.isArray(after['enum']) ? after['enum'] : null;
    for (const v of before['enum']) {
      if (newEnum && !newEnum.some((x) => sameJson(x, v)))
        out.push(`${path || 'schema'} lost enum value ${JSON.stringify(v)}`);
    }
  }

  for (const key of ['const', 'pattern', 'format', '$ref', 'oneOf', 'anyOf', 'allOf', 'items']) {
    if (key in before && !sameJson(before[key], after[key])) {
      if (key === 'items' && isObject(before[key]) && isObject(after[key])) {
        out.push(...breakingChanges(before[key], after[key], `${path}[]`));
      } else out.push(`${path || 'schema'} ${key} changed`);
    }
  }

  for (const key of LOWER_BOUNDS) {
    const a = before[key];
    const b = after[key];
    if (typeof b === 'number' && (typeof a !== 'number' || b > a))
      out.push(`${path || 'schema'} ${key} tightened`);
  }
  for (const key of UPPER_BOUNDS) {
    const a = before[key];
    const b = after[key];
    if (typeof b === 'number' && (typeof a !== 'number' || b < a))
      out.push(`${path || 'schema'} ${key} tightened`);
  }

  if (before['additionalProperties'] !== false && after['additionalProperties'] === false) {
    out.push(`${path || 'schema'} stopped allowing additional properties`);
  }
  return out;
}

/** Version rules against the base branch (contracts/gates.md, check 5). */
export function checkVersions(
  base: SchemaSet,
  head: SchemaSet,
  baseVersion: string | null,
  headVersion: string,
): Problem[] {
  const problems: Problem[] = [];
  const add = (message: string) => problems.push({ check: 'versions', message });
  let changed = false;
  let breaking = false;
  // Removing a schema is a breaking change. It is allowed only with a major bump of VERSION
  // (spec 007 gates, check 5); without proof that the major rose, the removal is reported.
  const baseSemver = baseVersion ? parseSemver(baseVersion) : null;
  const headSemver = parseSemver(headVersion);
  const majorRose = !!baseSemver && !!headSemver && headSemver[0] > baseSemver[0];
  for (const [name, old] of Object.entries(base)) {
    const next = head[name];
    if (!next) {
      changed = breaking = true;
      if (!majorRose) add(`${name}.schema.json was removed, which is a breaking change`);
      continue;
    }
    if (sameJson(old, next)) continue;
    changed = true;
    const oldV = String(old['x-version']);
    const newV = String(next['x-version']);
    const bc = breakingChanges(old, next);
    if (!parseSemver(oldV) || !parseSemver(newV)) continue; // reported by checkSchemas
    if (compareSemver(newV, oldV) <= 0) {
      add(`${name}.schema.json changed but x-version is still ${newV}; raise it`);
    } else if (bc.length > 0) {
      breaking = true;
      if ((parseSemver(newV) as number[])[0] === (parseSemver(oldV) as number[])[0]) {
        add(
          `${name}.schema.json has breaking changes (${bc.join('; ')}) so its major version must rise`,
        );
      }
    }
  }
  for (const name of Object.keys(head)) {
    if (!(name in base)) changed = true;
  }
  if (changed && baseVersion && parseSemver(baseVersion) && parseSemver(headVersion)) {
    if (compareSemver(headVersion, baseVersion) <= 0) {
      add(`schemas changed but packages/contracts/VERSION is still ${headVersion}; raise it`);
    } else if (
      breaking &&
      (parseSemver(headVersion) as number[])[0] === (parseSemver(baseVersion) as number[])[0]
    ) {
      add('a breaking schema change needs a major bump of packages/contracts/VERSION');
    }
  }
  return problems;
}
