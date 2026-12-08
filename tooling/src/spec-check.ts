import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { parse } from 'yaml';
import { changedSince } from './changed-files.js';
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

/**
 * The Spec Kit git extension must be installed and its mandatory `before_specify` hook
 * (speckit.git.feature) enabled, otherwise `/speckit-specify` creates no numbered branch.
 */
export function checkGitExtension(root = '.'): string | null {
  const file = join(root, '.specify/extensions.yml');
  if (!existsSync(file))
    return '.specify/extensions.yml is missing: run `specify extension add git` (Spec Kit git extension)';
  let doc: {
    installed?: string[];
    hooks?: Record<
      string,
      { extension?: string; command?: string; enabled?: boolean; optional?: boolean }[]
    >;
  } | null;
  try {
    doc = parse(readFileSync(file, 'utf8'));
  } catch (e) {
    return `.specify/extensions.yml cannot be parsed: ${(e as Error).message}`;
  }
  if (!doc?.installed?.includes('git')) return 'the Spec Kit git extension is not installed';
  const hook = (doc.hooks?.before_specify ?? []).find((h) => h.command === 'speckit.git.feature');
  if (!hook || hook.enabled === false || hook.optional !== false)
    return 'the mandatory before_specify hook speckit.git.feature is missing, disabled or optional';
  return null;
}

/** A branch that changes specs/NNN-* must be named NNN-slug (optionally under a namespace). */
export function checkBranchName(branch: string, changed: string[]): string | null {
  const dirs = [...new Set(changed.map((f) => /^specs\/(\d{3,})-[^/]+\//.exec(f)?.[1]))].filter(
    (n): n is string => Boolean(n),
  );
  if (!dirs.length) return null;
  const last = branch.split('/').pop() as string;
  const number = /^(\d{3,})-/.exec(last)?.[1];
  if (!number)
    return `branch "${branch}" changes specs/${dirs[0]}-* but is not a numbered feature branch (expected ${dirs[0]}-<slug>)`;
  if (dirs.some((d) => d !== number))
    return `branch "${branch}" is feature ${number} but the pull request also changes spec ${dirs.filter((d) => d !== number).join(', ')}`;
  return null;
}

/* v8 ignore start */
const currentBranch = () =>
  process.env.GITHUB_HEAD_REF ||
  execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { encoding: 'utf8' }).trim();
const changedFiles = () =>
  changedSince(
    process.env.GITHUB_BASE_REF ? `origin/${process.env.GITHUB_BASE_REF}` : 'origin/main',
  );
/* v8 ignore stop */

export async function main(
  _args: string[],
  root = '.',
  branch: () => string = currentBranch,
  changed: () => string[] = changedFiles,
): Promise<number> {
  const problems = checkSpecs(root).map((p) => `${p.dir}: ${p.problem}`);
  if (existsSync(join(root, '.specify'))) {
    const ext = checkGitExtension(root);
    if (ext) problems.push(`Spec Kit: ${ext}`);
    let b = '';
    let files: string[] = [];
    try {
      b = branch();
      files = changed();
    } catch {
      /* no git context (detached or no base): the branch rule cannot be judged here */
    }
    const bn = b && b !== 'HEAD' ? checkBranchName(b, files) : null;
    if (bn) problems.push(`Branch: ${bn}`);
  }
  if (!problems.length) return 0;
  console.error(
    formatFailure({
      check: `Spec check:\n  ${problems.join('\n  ')}`,
      reproduce: 'pnpm gate spec-check',
      fix: [
        'Add the UI impact line to the spec header, copying the spec template.',
        "For significant UI changes, put approved mockups and a README.md in the spec's design/ folder.",
        'If the Spec Kit git extension is missing, run `specify extension add git` and commit .specify/ and .claude/skills/speckit-git-*.',
        'Name the branch for its spec: run /speckit-specify so the git extension creates NNN-slug; never invent a spec number by hand.',
      ],
    }),
  );
  return 1;
}
