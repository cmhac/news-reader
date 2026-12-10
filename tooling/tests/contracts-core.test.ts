import { describe, expect, it } from 'vitest';
import {
  breakingChanges,
  checkSchemas,
  checkVersions,
  compareResults,
  compareSemver,
  diffTrees,
  findRedefinitions,
  parseSemver,
  typeNames,
  type JsonObject,
  type SchemaSet,
} from '../src/contracts-core.js';

const ok = (name: string, extra: JsonObject = {}): JsonObject => ({
  $id: `https://news-reader.invalid/schemas/${name}.schema.json`,
  title: name
    .split('-')
    .map((w) => w[0]!.toUpperCase() + w.slice(1))
    .join(''),
  'x-version': '1.0.0',
  ...extra,
});

describe('semver', () => {
  it('parses and compares', () => {
    expect(parseSemver('1.2.3')).toEqual([1, 2, 3]);
    expect(parseSemver('1.2')).toBeNull();
    expect(compareSemver('1.0.0', '1.0.0')).toBe(0);
    expect(compareSemver('1.1.0', '1.0.9')).toBeGreaterThan(0);
    expect(compareSemver('1.0.0', '2.0.0')).toBeLessThan(0);
    expect(compareSemver('1.0.2', '1.0.1')).toBeGreaterThan(0);
  });
  it('rejects a bad version on either side', () => {
    expect(() => compareSemver('x', '1.0.0')).toThrow('Not a semantic version: x');
    expect(() => compareSemver('1.0.0', 'y')).toThrow('Not a semantic version: y');
  });
});

describe('checkSchemas', () => {
  it('passes valid schemas, including a table mapping', () => {
    expect(
      checkSchemas({
        source: ok('source', { 'x-db': { table: 'sources' } }),
        'feed-run': ok('feed-run'),
      }),
    ).toEqual([]);
  });
  it('reports a wrong $id, a bad title and a bad version', () => {
    const s: SchemaSet = {
      source: { ...ok('source'), $id: 'x', title: 'source', 'x-version': 'one' },
    };
    const msgs = checkSchemas(s).map((p) => p.message);
    expect(msgs).toHaveLength(3);
    expect(msgs[0]).toContain('$id must be');
    expect(msgs[1]).toContain('PascalCase');
    expect(msgs[2]).toContain('semantic version');
  });
  it('reports a missing title and a duplicate title', () => {
    const noTitle = { source: { ...ok('source'), title: undefined as never } };
    expect(checkSchemas(noTitle)).toHaveLength(1);
    const dup: SchemaSet = { a: { ...ok('a'), title: 'Same' }, b: { ...ok('b'), title: 'Same' } };
    expect(checkSchemas(dup).map((p) => p.message)).toEqual([
      'b.schema.json: title Same is already used by a.schema.json',
    ]);
  });
  it('rejects a malformed x-db', () => {
    expect(checkSchemas({ a: ok('a', { 'x-db': { table: 'Bad Name' } }) })).toHaveLength(1);
    expect(checkSchemas({ a: ok('a', { 'x-db': 'sources' }) })).toHaveLength(1);
  });
  it('lists type names from titles', () => {
    expect(typeNames({ a: ok('a'), b: { ...ok('b'), title: 3 as never } })).toEqual(['A']);
  });
});

describe('diffTrees', () => {
  it('passes identical trees', () => {
    const m = new Map([['a.ts', 'x']]);
    expect(diffTrees(m, new Map(m))).toEqual([]);
  });
  it('reports stale, missing and leftover files in a stable order', () => {
    const committed = new Map([
      ['stale.ts', 'old'],
      ['leftover.ts', 'x'],
    ]);
    const fresh = new Map([
      ['stale.ts', 'new'],
      ['missing.ts', 'y'],
    ]);
    expect(diffTrees(committed, fresh).map((p) => p.message)).toEqual([
      'leftover.ts is no longer generated; delete it',
      'missing.ts is missing (generated file not committed)',
      'stale.ts is out of date with the schemas',
    ]);
  });
});

describe('findRedefinitions', () => {
  const names = ['Item', 'Source'];
  const scan = (path: string, text: string) =>
    findRedefinitions(new Map([[path, text]]), names).map((p) => p.message);
  it('finds TypeScript declarations', () => {
    expect(
      scan(
        'a.ts',
        'export interface Item {}\n  type Source = string;\nclass Item {}\nenum Item {}\ndeclare type Item = 1',
      ),
    ).toHaveLength(5);
  });
  it('finds Python classes', () => {
    expect(
      scan('a.py', 'class Item(BaseModel):\n    pass\n  class Source(TypedDict): ...'),
    ).toEqual([
      'a.py:1 declares Item, which is a generated contract type',
      'a.py:3 declares Source, which is a generated contract type',
    ]);
  });
  it('ignores comments, longer names, strings and other languages of declaration', () => {
    expect(
      scan(
        'a.ts',
        '// interface Item {}\n/* type Item = 1 */\n * type Item = 1\ninterface ItemRow {}\nconst s = "interface Item";',
      ),
    ).toEqual([]);
    expect(scan('a.py', '# class Item:\nclass ItemRow: ...\ninterface Item {}')).toEqual([]);
  });
  it('has nothing to find without names', () => {
    expect(findRedefinitions(new Map([['a.ts', 'interface Item {}']]), [])).toEqual([]);
  });
});

describe('compareResults', () => {
  const manifest = [
    { file: 'valid/a.json', schema: 'a', expect: 'valid' as const },
    { file: 'invalid/a.json', schema: 'a', expect: 'invalid' as const },
  ];
  const good = { 'valid/a.json': true, 'invalid/a.json': false };
  it('passes when both languages agree with the manifest', () => {
    expect(compareResults(manifest, good, { ...good }, ['a'])).toEqual([]);
  });
  it('asks for the test runs when result files are missing', () => {
    const m = compareResults(manifest, null, null, ['a']).map((p) => p.message);
    expect(m).toHaveLength(2);
    expect(m[0]).toContain('ts.json');
    expect(m[1]).toContain('py.json');
  });
  it('names a fixture the languages disagree on', () => {
    const py = { ...good, 'invalid/a.json': true };
    expect(compareResults(manifest, good, py, ['a'])[0]!.message).toBe(
      'invalid/a.json: TypeScript says invalid, Python says valid',
    );
    const py2 = { ...good, 'valid/a.json': false };
    expect(compareResults(manifest, good, py2, ['a'])[0]!.message).toContain(
      'TypeScript says valid, Python says invalid',
    );
  });
  it('names a fixture that both languages get wrong', () => {
    const bad = { ...good, 'valid/a.json': false };
    expect(compareResults(manifest, bad, { ...bad }, ['a'])[0]!.message).toBe(
      'valid/a.json: both languages say invalid, the manifest says valid',
    );
    const bad2 = { ...good, 'invalid/a.json': true };
    expect(compareResults(manifest, bad2, { ...bad2 }, ['a'])[0]!.message).toContain(
      'both languages say valid',
    );
  });
  it('reports a missing verdict from either language', () => {
    expect(
      compareResults(manifest, { 'invalid/a.json': false }, good, ['a'])[0]!.message,
    ).toContain('from TypeScript');
    expect(
      compareResults(manifest, good, { 'invalid/a.json': false }, ['a'])[0]!.message,
    ).toContain('from Python');
  });
  it('requires a valid and an invalid fixture for every schema', () => {
    const msgs = compareResults(manifest, good, { ...good }, ['a', 'b']).map((p) => p.message);
    expect(msgs).toEqual(['schema b has no valid fixture', 'schema b has no invalid fixture']);
    const onlyValid = [manifest[0]!];
    expect(
      compareResults(onlyValid, { 'valid/a.json': true }, { 'valid/a.json': true }, ['a']).map(
        (p) => p.message,
      ),
    ).toEqual(['schema a has no invalid fixture']);
  });
});

describe('breakingChanges', () => {
  const base: JsonObject = {
    type: 'object',
    required: ['a'],
    additionalProperties: false,
    properties: {
      a: { type: 'string', maxLength: 10, minLength: 1, enum: ['x', 'y'], pattern: '^a' },
      n: { type: ['string', 'null'] },
      list: { type: 'array', items: { type: 'string' }, minItems: 1 },
    },
  };
  const edit = (f: (s: JsonObject) => void): JsonObject => {
    const copy = JSON.parse(JSON.stringify(base)) as JsonObject;
    f(copy);
    return copy;
  };
  const props = (s: JsonObject) => s['properties'] as Record<string, JsonObject>;

  it('treats compatible edits as non-breaking', () => {
    expect(breakingChanges(base, base)).toEqual([]);
    expect(
      breakingChanges(
        base,
        edit((s) => (props(s)['b'] = { type: 'string' })),
      ),
    ).toEqual([]);
    expect(
      breakingChanges(
        base,
        edit((s) => (props(s)['a']!['enum'] = ['x', 'y', 'z'])),
      ),
    ).toEqual([]);
    expect(
      breakingChanges(
        base,
        edit((s) => (props(s)['a']!['maxLength'] = 20)),
      ),
    ).toEqual([]);
    expect(
      breakingChanges(
        base,
        edit((s) => (s['description'] = 'new text')),
      ),
    ).toEqual([]);
    expect(
      breakingChanges(
        base,
        edit((s) => (props(s)['n']!['type'] = ['string', 'null', 'integer'])),
      ),
    ).toEqual([]);
    expect(
      breakingChanges(
        base,
        edit((s) => (s['additionalProperties'] = true)),
      ),
    ).toEqual([]);
    expect(breakingChanges({ type: 'object' }, { type: 'object', required: [] })).toEqual([]);
  });
  it('detects removed and newly required properties', () => {
    expect(
      breakingChanges(
        base,
        edit((s) => delete props(s)['n']),
      ),
    ).toEqual(['n was removed']);
    expect(
      breakingChanges(
        base,
        edit((s) => (s['required'] = ['a', 'n'])),
      ),
    ).toEqual(['n became required']);
  });
  it('detects narrowed types, removed enum values and changed constants', () => {
    expect(
      breakingChanges(
        base,
        edit((s) => (props(s)['n']!['type'] = 'string')),
      ),
    ).toEqual(['n type narrowed']);
    expect(
      breakingChanges(
        base,
        edit((s) => (props(s)['a']!['type'] = 'integer')),
      ),
    ).toEqual(['a type narrowed']);
    expect(
      breakingChanges(
        base,
        edit((s) => (props(s)['a']!['enum'] = ['x'])),
      ),
    ).toEqual(['a lost enum value "y"']);
    expect(breakingChanges({ const: 'a' }, { const: 'b' })).toEqual(['schema const changed']);
  });
  it('detects tightened bounds and patterns', () => {
    expect(
      breakingChanges(
        base,
        edit((s) => (props(s)['a']!['maxLength'] = 5)),
      ),
    ).toEqual(['a maxLength tightened']);
    expect(
      breakingChanges(
        base,
        edit((s) => (props(s)['a']!['minLength'] = 2)),
      ),
    ).toEqual(['a minLength tightened']);
    expect(
      breakingChanges(
        base,
        edit((s) => delete props(s)['a']!['maxLength']),
      ),
    ).toEqual([]);
    expect(breakingChanges({ type: 'string' }, { type: 'string', maxLength: 3 })).toEqual([
      'schema maxLength tightened',
    ]);
    expect(breakingChanges({ type: 'string' }, { type: 'string', minLength: 3 })).toEqual([
      'schema minLength tightened',
    ]);
    expect(
      breakingChanges(
        base,
        edit((s) => (props(s)['a']!['pattern'] = '^b')),
      ),
    ).toEqual(['a pattern changed']);
  });
  it('detects items, composition and additionalProperties changes', () => {
    expect(
      breakingChanges(
        base,
        edit((s) => (props(s)['list']!['items'] = { type: 'integer' })),
      ),
    ).toEqual(['list[] type narrowed']);
    expect(breakingChanges({ items: 1 }, { items: 2 })).toEqual(['schema items changed']);
    expect(breakingChanges({ oneOf: [{ $ref: 'a' }] }, { oneOf: [{ $ref: 'b' }] })).toEqual([
      'schema oneOf changed',
    ]);
    expect(
      breakingChanges({ properties: { a: { $ref: 'x' } } }, { properties: { a: { $ref: 'y' } } }),
    ).toEqual(['a $ref changed']);
    expect(
      breakingChanges({ type: 'object' }, { type: 'object', additionalProperties: false }),
    ).toEqual(['schema stopped allowing additional properties']);
  });
  it('descends into nested properties and handles top-level enums', () => {
    const nested = (extra: JsonObject): JsonObject => ({
      properties: { o: { properties: { k: { type: 'string', ...extra } } } },
    });
    expect(breakingChanges(nested({}), nested({ maxLength: 1 }))).toEqual([
      'o.k maxLength tightened',
    ]);
    expect(breakingChanges({ enum: ['a', 'b'] }, { enum: ['a'] })).toEqual([
      'schema lost enum value "b"',
    ]);
    expect(breakingChanges({ enum: ['a'] }, { type: 'string' })).toEqual([]);
    expect(breakingChanges({ type: ['string', 'null'] }, { type: 'string' })).toEqual([
      'schema type narrowed',
    ]);
  });
  it('treats non-objects as breaking when they differ', () => {
    expect(breakingChanges(undefined, undefined)).toEqual([]);
    expect(breakingChanges({ type: 'string' }, 'x')).toEqual(['schema changed']);
    expect(breakingChanges(1, 2, 'p')).toEqual(['p changed']);
  });
});

describe('checkVersions', () => {
  const v = (version: string, extra: JsonObject = {}): JsonObject => ({
    'x-version': version,
    type: 'object',
    ...extra,
  });
  it('passes unchanged schemas', () => {
    expect(checkVersions({ a: v('1.0.0') }, { a: v('1.0.0') }, '1.0.0', '1.0.0')).toEqual([]);
  });
  it('requires a higher x-version and VERSION for any change', () => {
    const msgs = checkVersions(
      { a: v('1.0.0') },
      { a: v('1.0.0', { description: 'x' }) },
      '1.0.0',
      '1.0.0',
    ).map((p) => p.message);
    expect(msgs).toEqual([
      'a.schema.json changed but x-version is still 1.0.0; raise it',
      'schemas changed but packages/contracts/VERSION is still 1.0.0; raise it',
    ]);
  });
  it('accepts a minor bump for a compatible change', () => {
    expect(
      checkVersions({ a: v('1.0.0') }, { a: v('1.1.0', { description: 'x' }) }, '1.0.0', '1.1.0'),
    ).toEqual([]);
  });
  it('requires a major bump for a breaking change, in the schema and in VERSION', () => {
    const head = { a: v('1.1.0', { required: ['x'] }) };
    const msgs = checkVersions({ a: v('1.0.0') }, head, '1.0.0', '1.1.0').map((p) => p.message);
    expect(msgs[0]).toContain(
      'has breaking changes (x became required) so its major version must rise',
    );
    expect(msgs[1]).toContain('needs a major bump');
    expect(
      checkVersions({ a: v('1.0.0') }, { a: v('2.0.0', { required: ['x'] }) }, '1.0.0', '2.0.0'),
    ).toEqual([]);
  });
  it('treats a removed schema as breaking and a new schema as a change', () => {
    expect(checkVersions({ a: v('1.0.0') }, {}, '1.0.0', '1.0.0').map((p) => p.message)).toEqual([
      'a.schema.json was removed, which is a breaking change',
      'schemas changed but packages/contracts/VERSION is still 1.0.0; raise it',
    ]);
    expect(checkVersions({}, { b: v('1.0.0') }, '1.0.0', '1.1.0')).toEqual([]);
    expect(checkVersions({}, { b: v('1.0.0') }, '1.0.0', '1.0.0')).toHaveLength(1);
  });
  it('accepts a removed schema only when the major version of VERSION rises', () => {
    const removal = 'a.schema.json was removed, which is a breaking change';
    expect(checkVersions({ a: v('1.0.0') }, {}, '1.1.0', '2.0.0')).toEqual([]);
    expect(
      checkVersions({ a: v('1.0.0'), b: v('1.0.0') }, { b: v('1.0.0') }, '1.1.0', '2.0.0'),
    ).toEqual([]);
    expect(checkVersions({ a: v('1.0.0') }, {}, '1.1.0', '1.2.0').map((p) => p.message)).toEqual([
      removal,
      'a breaking schema change needs a major bump of packages/contracts/VERSION',
    ]);
    // Without a readable base or head version nothing proves the major rose, so it stays reported.
    expect(checkVersions({ a: v('1.0.0') }, {}, null, '2.0.0').map((p) => p.message)).toEqual([
      removal,
    ]);
    expect(checkVersions({ a: v('1.0.0') }, {}, 'x', '2.0.0').map((p) => p.message)).toEqual([
      removal,
    ]);
    expect(checkVersions({ a: v('1.0.0') }, {}, '1.1.0', 'x').map((p) => p.message)).toEqual([
      removal,
    ]);
  });
  it('leaves bad versions to the schema check and tolerates a missing base version', () => {
    expect(checkVersions({ a: v('x') }, { a: v('1.0.0') }, null, '1.0.0')).toEqual([]);
    expect(
      checkVersions({ a: v('1.0.0') }, { a: v('1.1.0', { description: 'x' }) }, 'bad', '1.1.0'),
    ).toEqual([]);
  });
});
