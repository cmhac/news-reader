import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import picomatch from 'picomatch';
import { parse } from 'yaml';
import { mergeBase } from './changed-files.js';
import { formatFailure } from './message.js';
import { DRAFT_NOTE, featureDir, isDraft } from './qa-report.js';
import { extract, type Kind, type Line } from './ui-copy/extract.js';
import {
  build,
  changes,
  gaps,
  render,
  uncovered,
  type Change,
  type Review,
} from './ui-copy/review.js';
import { checkText, type Problem } from './ui-copy/rules.js';

export interface Settings {
  maxWords: number;
  watch: { kind: Kind; paths: string[]; ignore?: string[] }[];
  exempt: { paths: string[]; rules: string[] }[];
}
export const SETTINGS_FILE = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'ui-copy.yaml');
export const loadSettings = () => parse(readFileSync(SETTINGS_FILE, 'utf8')) as Settings;
export const reviewPathFor = (dir: string) => `${dir}/ui-copy/review.json`;

/** Which version of the files to read: what is staged, the last commit, or the files on disk. */
export type Version = 'staged' | 'head' | 'disk';

const git = (root: string, args: string[]) =>
  execFileSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    maxBuffer: 64 * 1024 * 1024,
  });
/** A git question whose answer may be "no". */
const ask = (root: string, args: string[]): string | null => {
  try {
    return git(root, args);
  } catch {
    return null;
  }
};

/** Reads many files at one version in one git process: one process per file takes seconds. */
function readAll(root: string, at: string, files: string[]): Map<string, string> {
  const found = new Map<string, string>();
  const out = execFileSync('git', ['cat-file', '--batch'], {
    cwd: root,
    input: files.map((f) => `${at}:${f}\n`).join(''),
    maxBuffer: 256 * 1024 * 1024,
  });
  let i = 0;
  for (const file of files) {
    const end = out.indexOf('\n', i);
    const header = out.toString('utf8', i, end);
    i = end + 1;
    if (header.endsWith(' missing')) continue; // added or deleted on this branch
    const size = Number(header.split(' ').at(-1));
    found.set(file, out.toString('utf8', i, i + size));
    i += size + 1;
  }
  return found;
}

export function kindOf(file: string, settings: Settings): Kind | null {
  const hit = settings.watch.find(
    (w) => picomatch(w.paths)(file) && !picomatch(w.ignore ?? [])(file),
  );
  return hit?.kind ?? null;
}

/**
 * Where the branch left main. While main is being merged in, that is already the merged commit, so
 * main's own text is not reported as the branch's.
 */
function startOf(root: string): string {
  const merging = ask(root, ['rev-parse', '-q', '--verify', 'MERGE_HEAD'])?.trim();
  if (merging)
    for (const main of ['origin/main', 'main'])
      if (ask(root, ['merge-base', '--is-ancestor', merging, main]) !== null) return merging;
  return mergeBase(root);
}

const read = (root: string, version: Version, file: string): string | null => {
  if (version === 'disk')
    return existsSync(join(root, file)) ? readFileSync(join(root, file), 'utf8') : null;
  return ask(root, ['show', `${version === 'head' ? 'HEAD' : ''}:${file}`]);
};

export interface State {
  changed: string[];
  list: Change[];
}
export function stateOf(root: string, version: Version, settings: Settings): State {
  const base = startOf(root);
  const target = { staged: ['--cached', base], head: [base, 'HEAD'], disk: [base] }[version];
  const names = git(root, ['diff', '--name-only', '--no-renames', ...target]);
  const extra = version === 'disk' ? git(root, ['ls-files', '-o', '--exclude-standard']) : '';
  const changed = [...new Set(`${names}\n${extra}`.split('\n').filter(Boolean))].sort();
  const watched = changed.filter((f) => kindOf(f, settings));
  const old = readAll(root, base, watched);
  const current =
    version === 'disk'
      ? new Map(watched.map((f) => [f, read(root, 'disk', f)]))
      : readAll(root, version === 'head' ? 'HEAD' : '', watched);
  const lines = (from: Map<string, string | null>): Line[] =>
    watched.flatMap((f) => {
      const text = from.get(f);
      return text == null ? [] : extract(kindOf(f, settings)!, f, text);
    });
  const before = lines(old);
  const now = lines(current);
  return { changed, list: changes(before, now) };
}

export const problemsWith =
  (settings: Settings) =>
  (file: string, text: string): Problem[] => {
    const off = settings.exempt.filter((e) => picomatch(e.paths)(file)).flatMap((e) => e.rules);
    return checkText(text, settings.maxWords).filter((p) => !off.includes(p.rule));
  };

const parseReview = (text: string | null) => (text === null ? null : (JSON.parse(text) as Review));

/** The review problems for one version of the branch; shared with the Claude Code Stop hook. */
export function reviewGaps(root: string, version: Version): string[] {
  const { changed, list } = stateOf(root, version, loadSettings());
  if (list.length === 0) return [];
  const path = reviewPathFor(featureDir(root, changed));
  return gaps(list, parseReview(read(root, version, path)));
}

const MOST = 40;
const listed = (problems: string[]) =>
  [
    ...problems.slice(0, MOST),
    ...(problems.length > MOST ? [`and ${problems.length - MOST} more`] : []),
  ].join('\n  ');
const DO_NOT = [
  'loosen tooling/ui-copy.yaml or the rules, or excuse lines in bulk: only Chris can approve that',
  'fill in decisions without reading each line',
];

export const reviewFailure = (problems: string[]) =>
  formatFailure({
    check: `Interface text changed without a current copy review:\n  ${listed(problems)}`,
    reproduce: 'pnpm gate ui-copy --review',
    fix: [
      'Use the ui-copy skill (.claude/skills/ui-copy/SKILL.md) on the changed text.',
      'Run pnpm gate ui-copy --write, fill in each decision and the notes in review.json, then run it again and commit both files.',
    ],
    doNot: DO_NOT,
  });

export async function main(args: string[], root = '.'): Promise<number> {
  const settings = loadSettings();
  const mode = args[0];
  const version = args.includes('--staged') ? 'staged' : args.includes('--head') ? 'head' : 'disk';
  if (mode === '--rules') {
    const { changed, list } = stateOf(root, version, settings);
    if (list.length === 0) return 0;
    let review: Review | null = null;
    try {
      review = parseReview(read(root, version, reviewPathFor(featureDir(root, changed))));
    } catch {
      // No feature folder yet: no exceptions to apply.
    }
    const problems = uncovered(list, review, problemsWith(settings));
    if (problems.length === 0) return 0;
    console.error(
      formatFailure({
        check: `Interface text breaks a writing rule:\n  ${listed(problems)}`,
        reproduce: 'pnpm gate ui-copy --rules',
        fix: [
          'Use the ui-copy skill (.claude/skills/ui-copy/SKILL.md) to rewrite each line. Delete it if nobody needs it.',
          'If the rule is wrong for one line, run pnpm gate ui-copy --write and give that entry an exception with a reason: "exceptions": { "length": "deletion warning" }.',
          'If people never see the text, set its decision to "not shown".',
        ],
        doNot: DO_NOT,
      }),
    );
    return 1;
  }
  if (mode === '--review') {
    const problems = reviewGaps(root, version);
    if (problems.length === 0) return 0;
    console.error(reviewFailure(problems));
    if (!isDraft(process.env)) return 1;
    console.error(DRAFT_NOTE);
    return 0;
  }
  if (mode === '--write') {
    const { changed, list } = stateOf(root, 'disk', settings);
    const path = join(root, reviewPathFor(featureDir(root, changed)));
    const review = build(list, parseReview(existsSync(path) ? readFileSync(path, 'utf8') : null));
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, JSON.stringify(review, null, 2) + '\n');
    writeFileSync(path.replace(/json$/, 'md'), render(review));
    const open = [...gaps(list, review), ...uncovered(list, review, problemsWith(settings))];
    console.log(`Wrote ${path} with ${review.entries.length} changed line(s).`);
    console.log(open.length ? `Still open:\n  ${open.join('\n  ')}` : 'Nothing is open.');
    return 0;
  }
  console.error('Usage: pnpm gate ui-copy --rules [--staged] | --review [--head] | --write');
  return 2;
}
