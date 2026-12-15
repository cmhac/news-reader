import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { parse } from 'yaml';
import { changedSince, stagedFilesOwnChange } from './changed-files.js';
import { formatFailure } from './message.js';
import { withoutSpecReadmes } from './spec-paths.js';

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

/** The fixed headings of the spec README guide (.specify/extensions/readme/templates/readme-template.md). */
export const README_HEADINGS = [
  'In short',
  'What problem this solves',
  'What changes',
  'Where it fits',
  'Status',
  'Links',
] as const;
export const README_GUIDE = '.specify/extensions/readme/templates/readme-template.md';

/** An unfilled guide placeholder such as `[ONE SHORT PHRASE]` (not link text), or `$ARGUMENTS`. */
const PLACEHOLDER = /\[[A-Z][A-Z0-9 ,.;:'_/()-]{2,}\](?!\()|\$ARGUMENTS/;

/** Checks one spec folder's root README.md against the guide; `null` content means the file is missing. */
export function checkReadme(text: string | null): string | null {
  if (text === null) return 'README.md is missing (every spec folder needs a plain-English README)';
  if (!text.trim()) return 'README.md is empty';
  const missing = README_HEADINGS.filter((h) => !new RegExp(`^## ${h}\\s*$`, 'm').test(text)).map(
    (h) => `"## ${h}"`,
  );
  if (missing.length) return `README.md is missing the heading ${missing.join(', ')}`;
  const left = PLACEHOLDER.exec(text);
  if (left) return `README.md still has the placeholder ${left[0]}`;
  return null;
}

/** The spec folders (`specs/NNN-slug`) that a list of changed files touches. */
export function changedSpecDirs(changed: string[]): string[] {
  return [
    ...new Set(
      changed
        .map((f) => /^(specs\/\d{3,}-[^/]+)\//.exec(f)?.[1])
        .filter((d): d is string => Boolean(d)),
    ),
  ].sort();
}

/** Every changed spec folder that still exists must carry a valid root README.md. */
export function checkReadmes(changed: string[], root = '.'): { dir: string; problem: string }[] {
  const out: { dir: string; problem: string }[] = [];
  for (const dir of changedSpecDirs(changed)) {
    if (!existsSync(join(root, dir))) continue;
    const file = join(root, dir, 'README.md');
    const problem = checkReadme(existsSync(file) ? readFileSync(file, 'utf8') : null);
    if (problem) out.push({ dir, problem });
  }
  return out;
}

/**
 * The project's readme extension must be installed with its mandatory `after_specify` hook
 * (speckit.readme.update), otherwise `/speckit-specify` writes no README. A missing or unparsable
 * extensions.yml is already reported by the git extension rule.
 */
export function checkReadmeExtension(root = '.'): string | null {
  let doc: {
    installed?: string[];
    hooks?: Record<string, { command?: string; enabled?: boolean; optional?: boolean }[]>;
  } | null;
  try {
    doc = parse(readFileSync(join(root, '.specify/extensions.yml'), 'utf8'));
  } catch {
    return null;
  }
  if (!doc?.installed?.includes('readme'))
    return 'the readme extension (.specify/extensions/readme) is not installed';
  const hook = (doc.hooks?.after_specify ?? []).find((h) => h.command === 'speckit.readme.update');
  if (!hook || hook.enabled === false || hook.optional !== false)
    return 'the mandatory after_specify hook speckit.readme.update is missing, disabled or optional';
  return null;
}

/**
 * A branch that changes specs/NNN-* must be named NNN-slug (optionally under a namespace). Another
 * folder's root README.md does not count: a feature may update the README of one it replaces.
 */
export function checkBranchName(branch: string, changed: string[]): string | null {
  const own = withoutSpecReadmes(changed);
  const dirs = [...new Set(own.map((f) => /^specs\/(\d{3,})-[^/]+\//.exec(f)?.[1]))].filter(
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
const changedFiles = () => [
  ...changedSince(
    process.env.GITHUB_BASE_REF ? `origin/${process.env.GITHUB_BASE_REF}` : 'origin/main',
  ),
  ...stagedFilesOwnChange(),
];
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
    const readmeExt = checkReadmeExtension(root);
    if (readmeExt) problems.push(`Spec Kit: ${readmeExt}`);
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
    for (const r of checkReadmes(files, root)) problems.push(`${r.dir}: ${r.problem}`);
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
        `Give every spec folder you change a plain-English README.md: run /speckit-readme-update, or write it from ${README_GUIDE} with all six headings and no [PLACEHOLDER] left. Never delete the rule.`,
        'If the readme extension is missing, reinstall it as .specify/extensions/readme/README.md says.',
      ],
    }),
  );
  return 1;
}
