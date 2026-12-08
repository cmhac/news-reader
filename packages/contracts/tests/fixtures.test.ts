import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { isValid, type SchemaName } from '../src/index.js';

const root = join(import.meta.dirname, '..');
const manifest = JSON.parse(readFileSync(join(root, 'fixtures/manifest.json'), 'utf8')) as {
  file: string;
  schema: SchemaName;
  expect: 'valid' | 'invalid';
}[];

const verdicts: Record<string, boolean> = {};

describe('shared fixtures (Ajv)', () => {
  it.each(manifest)('$file is $expect for $schema', (entry) => {
    const data: unknown = JSON.parse(readFileSync(join(root, 'fixtures', entry.file), 'utf8'));
    const verdict = isValid(entry.schema, data);
    verdicts[entry.file] = verdict;
    expect(verdict).toBe(entry.expect === 'valid');
  });

  it('writes the verdicts for the cross-language comparison', () => {
    const dir = join(root, '../../.contracts-results');
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(dir, 'ts.json'),
      JSON.stringify(verdicts, Object.keys(verdicts).sort(), 2) + '\n',
    );
    expect(Object.keys(verdicts)).toHaveLength(manifest.length);
  });
});
