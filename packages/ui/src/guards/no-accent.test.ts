import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Spec 038 (issue #50, SC-001): the app has no accent colour; colour belongs to item types only.
const ROOTS = [
  join(process.cwd(), 'src'),
  join(process.cwd(), '..', '..', 'apps', 'client', 'src'),
];
const GUARDED = /\.(css|tsx?)$/;
const SKIP = /\.test\.|[/\\]guards[/\\]/;
const ACCENT = '--nr-color-' + 'accent';

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });

describe('no app-wide accent colour (spec 038, SC-001)', () => {
  const files = ROOTS.flatMap(walk).filter((f) => GUARDED.test(f) && !SKIP.test(f));

  it('scans the design system and the client', () => {
    expect(files.some((f) => f.includes(join('apps', 'client')))).toBe(true);
    expect(files.some((f) => f.includes(join('packages', 'ui')))).toBe(true);
  });

  it('finds no use of the accent token', () => {
    const uses = files.flatMap((f) =>
      readFileSync(f, 'utf8')
        .split('\n')
        .flatMap((line, i) => (line.includes(ACCENT) ? [`${f}:${i + 1}`] : [])),
    );
    expect(uses).toEqual([]);
  });
});
