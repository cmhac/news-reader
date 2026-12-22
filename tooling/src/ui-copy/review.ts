import type { Line } from './extract.js';
import { countWords, type Problem } from './rules.js';

export const DECISIONS = ['new', 'shorten', 'reword', 'delete', 'keep', 'not shown'] as const;

/** One changed line. `old` is null for new text, `text` is null for deleted text. */
export interface Change {
  file: string;
  line: number;
  old: string | null;
  text: string | null;
}
export interface Entry {
  file: string;
  old: string | null;
  text: string | null;
  /** Filled in by whoever ran the ui-copy skill; empty until then. */
  decision: string;
  /** Rules this line may break, each with the reason. */
  exceptions?: Record<string, string>;
}
export interface Review {
  /** What was checked: claims compared with the app, text read in place, anything left open. */
  notes: string[];
  entries: Entry[];
}

const wordsOf = (s: string) => new Set([...s.toLowerCase().matchAll(/\p{L}+/gu)].map(String));
function likeness(a: string, b: string): number {
  const x = wordsOf(a);
  const y = wordsOf(b);
  const shared = [...x].filter((w) => y.has(w)).length;
  return shared / Math.max(1, Math.min(x.size, y.size));
}

function takeOut(lines: Line[], texts: string[]): Line[] {
  const left = new Map<string, number>();
  for (const t of texts) left.set(t, (left.get(t) ?? 0) + 1);
  return lines.filter((l) => {
    const n = left.get(l.text) ?? 0;
    left.set(l.text, n - 1);
    return n <= 0;
  });
}

/**
 * What changed between two sets of lines. Text counts once per place it is used, wherever that is,
 * so moving a line to another file, or changing the code around it, is not a change.
 */
export function changes(before: Line[], now: Line[]): Change[] {
  const added = takeOut(
    now,
    before.map((l) => l.text),
  );
  const removed = takeOut(
    before,
    now.map((l) => l.text),
  );
  const pairs = added
    .flatMap((a) =>
      removed
        .filter((r) => r.file === a.file)
        .map((r) => ({ a, r, near: likeness(a.text, r.text), far: Math.abs(a.line - r.line) })),
    )
    .filter((p) => p.near >= 0.3 || p.far <= 3)
    .sort((p, q) => q.near - p.near || p.far - q.far);
  const old = new Map<Line, Line>();
  const used = new Set<Line>();
  for (const { a, r } of pairs) {
    if (old.has(a) || used.has(r)) continue;
    old.set(a, r);
    used.add(r);
  }
  return [
    ...added.map((a) => ({
      file: a.file,
      line: a.line,
      old: old.get(a)?.text ?? null,
      text: a.text,
    })),
    ...removed
      .filter((r) => !used.has(r))
      .map((r) => ({ file: r.file, line: r.line, old: r.text, text: null })),
  ].sort((p, q) => (p.file < q.file ? -1 : p.file > q.file ? 1 : p.line - q.line));
}

const id = (file: string, text: string) => JSON.stringify([file, text]);

/** The review for the current changes. Answers already given for the same text are kept. */
export function build(list: Change[], previous: Review | null): Review {
  const known = new Map(
    (previous?.entries ?? []).map((e) => [id(e.file, e.text ?? `-${e.old}`), e]),
  );
  const seen = new Set<string>();
  const entries: Entry[] = [];
  for (const { file, old, text } of list) {
    const same = JSON.stringify([file, old, text]);
    if (seen.has(same)) continue;
    seen.add(same);
    const before = known.get(id(file, text ?? `-${old}`));
    const exceptions = before?.exceptions;
    entries.push({
      file,
      old,
      text,
      decision: before?.decision ?? '',
      ...(exceptions ? { exceptions } : {}),
    });
  }
  return { notes: previous?.notes ?? [], entries };
}

/** Rule problems in the changed text that no exception in the review covers. */
export function uncovered(
  list: Change[],
  review: Review | null,
  problemsOf: (file: string, text: string) => Problem[],
): string[] {
  const entries = new Map((review?.entries ?? []).map((e) => [id(e.file, e.text ?? ''), e]));
  return list.flatMap((c) => {
    if (c.text === null) return [];
    const entry = entries.get(id(c.file, c.text));
    if (entry?.decision === 'not shown') return [];
    return problemsOf(c.file, c.text)
      .filter((p) => !entry?.exceptions?.[p.rule]?.trim())
      .map((p) => `${c.file}:${c.line} [${p.rule}] "${c.text}" ${p.message}`);
  });
}

/**
 * Why the review does not cover the changed text; empty when it does. Added and removed text are
 * compared apart, so how the two were paired up does not matter.
 */
export function gaps(list: Change[], review: Review | null): string[] {
  if (list.length === 0) return [];
  if (!review) return ['there is no copy review'];
  const out: string[] = [];
  for (const side of ['text', 'old'] as const) {
    const idOf = (e: { file: string; old: string | null; text: string | null }) =>
      e[side] === null ? [] : [id(e.file, e[side])];
    const reviewed = new Set(review.entries.flatMap(idOf));
    const current = new Set(list.flatMap(idOf));
    const what = side === 'text' ? '' : 'removed text ';
    for (const c of list)
      if (idOf(c).some((i) => !reviewed.has(i)))
        out.push(`not reviewed: ${c.file}:${c.line} ${what}"${c[side]}"`);
    for (const e of review.entries)
      if (idOf(e).some((i) => !current.has(i)))
        out.push(`out of date: ${e.file} ${what}"${e[side]}"`);
  }
  for (const e of review.entries)
    if (!(DECISIONS as readonly string[]).includes(e.decision))
      out.push(`no decision: ${e.file} "${e.text ?? e.old}"`);
  if (!review.notes.some((n) => n.trim())) out.push('the notes are empty: say what you checked');
  return out;
}

const cell = (s: string) => s.replaceAll('|', '\\|').replaceAll('<', '&lt;');

/** The same review as a page Chris can read on the pull request. */
export function render(review: Review): string {
  const total = (pick: (e: Entry) => string | null) =>
    review.entries.reduce((n, e) => n + countWords(pick(e) ?? ''), 0);
  const files = [...new Set(review.entries.map((e) => e.file))];
  return [
    '# Changed interface text',
    '',
    'Written by `pnpm gate ui-copy --write` from `review.json`. Do not edit by hand.',
    '',
    `${review.entries.length} lines, ${total((e) => e.old)} words before and ${total((e) => e.text)} after. \`[…]\` is a value filled in by the app.`,
    '',
    '## What was checked',
    '',
    ...review.notes.map((n) => `- ${n}`),
    ...files.flatMap((f) => [
      '',
      `## ${f}`,
      '',
      '| Before | After | Decision |',
      '| --- | --- | --- |',
      ...review.entries
        .filter((e) => e.file === f)
        .map((e) => {
          const why = Object.entries(e.exceptions ?? {}).map(([rule, r]) => ` (${rule}: ${r})`);
          return `| ${cell(e.old ?? '')} | ${cell(e.text ?? '')} | ${cell(e.decision + why.join(''))} |`;
        }),
    ]),
    '',
  ].join('\n');
}
