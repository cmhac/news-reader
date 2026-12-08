import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { formatFailure } from './message.js';

const FIELD = /^\*\*UI impact\*\*:\s*(\S+)/m;

export function checkSpec(text: string, hasDesignReadme: boolean): string | null {
  const m = FIELD.exec(text);
  if (!m) return 'spec.md has no "**UI impact**: none|minor|significant" field';
  const v = m[1] as string;
  if (!['none', 'minor', 'significant'].includes(v))
    return `UI impact must be none, minor or significant (found "${v}")`;
  if (v === 'significant' && !hasDesignReadme)
    return 'UI impact is significant but design/README.md is missing (mockups must be approved first)';
  return null;
}

export function checkSpecs(root = '.'): { dir: string; problem: string }[] {
  const specs = join(root, 'specs');
  if (!existsSync(specs)) return [];
  const out: { dir: string; problem: string }[] = [];
  for (const name of readdirSync(specs).sort()) {
    const spec = join(specs, name, 'spec.md');
    if (!existsSync(spec)) continue;
    const problem = checkSpec(
      readFileSync(spec, 'utf8'),
      existsSync(join(specs, name, 'design/README.md')),
    );
    if (problem) out.push({ dir: `specs/${name}`, problem });
  }
  return out;
}

export async function main(_args: string[], root = '.'): Promise<number> {
  const problems = checkSpecs(root);
  if (!problems.length) return 0;
  console.error(
    formatFailure({
      check: `Spec check:\n  ${problems.map((p) => `${p.dir}: ${p.problem}`).join('\n  ')}`,
      reproduce: 'pnpm gate spec-check',
      fix: [
        'Add the UI impact line to the spec header, copying the spec template.',
        "For significant UI changes, put approved mockups and a README.md in the spec's design/ folder.",
      ],
    }),
  );
  return 1;
}
