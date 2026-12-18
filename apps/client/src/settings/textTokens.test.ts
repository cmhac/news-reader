import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOTS = [resolve(__dirname, '..'), resolve(__dirname, '../../../../packages/ui/src')];

function css(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === 'node_modules' ? [] : css(path);
    return name.endsWith('.css') && name !== 'tokens.css' ? [path] : [];
  });
}

/** Spec 097: every text size in the app's own CSS goes through the text tokens or the scale. */
describe('text sizes in stylesheets', () => {
  it('never use a bare px or rem font size', () => {
    const bad: string[] = [];
    for (const file of ROOTS.flatMap(css)) {
      readFileSync(file, 'utf8')
        .split('\n')
        .forEach((line, i) => {
          if (/font-size:\s*[0-9.]+(px|rem|em)\s*;/.test(line))
            bad.push(`${file}:${i + 1} ${line.trim()}`);
          if (/font:\s*[a-z0-9 ]*[0-9.]+(px|rem)\b/.test(line))
            bad.push(`${file}:${i + 1} ${line.trim()}`);
        });
    }
    expect(bad).toEqual([]);
  });
});
