import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { findRawValues } from './scan';

const root = join(process.cwd(), 'src');
const GUARDED = /\.(css|tsx)$/;
const SKIP =
  /\.test\.|shared\.css|tokens[/\\]|snapshots[/\\](?!SampleScreen)|guards[/\\]|fonts\.css$|GoogleButton[/\\](?:brand\.css|GoogleLogo\.tsx)$/;
// GoogleButton brand.css and GoogleLogo.tsx hold Google's published button colours (spec 026 clarify Q1).

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });

describe('no hard-coded colours or sizes outside tokens (FR-007)', () => {
  const files = walk(root).filter((f) => GUARDED.test(f) && !SKIP.test(f));

  it('guards the component files', () => {
    expect(files.some((f) => f.endsWith('.css'))).toBe(true);
  });

  for (const file of files) {
    it(`${file.slice(root.length + 1)} uses tokens only`, () => {
      const found = findRawValues(readFileSync(file, 'utf8'));
      expect(found.map((v) => `${v.kind} on line ${v.line}: ${v.text}`)).toEqual([]);
    });
  }
});
