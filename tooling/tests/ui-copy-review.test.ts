import { describe, expect, it } from 'vitest';
import type { Line } from '../src/ui-copy/extract.js';
import { build, changes, gaps, render, uncovered, type Review } from '../src/ui-copy/review.js';
import { checkText } from '../src/ui-copy/rules.js';

const at = (file: string, line: number, text: string): Line => ({ file, line, text });
const problemsOf = (_: string, t: string) => checkText(t, 15);
const done = (r: Review, decision = 'reword'): Review => ({
  notes: ['Read in place'],
  entries: r.entries.map((e) => ({ ...e, decision })),
});

describe('changes', () => {
  it('reports nothing when text only moved, between files too', () => {
    expect(
      changes(
        [at('a', 1, 'Hi there'), at('a', 9, 'Bye now')],
        [at('b', 5, 'Hi there'), at('a', 2, 'Bye now')],
      ),
    ).toEqual([]);
  });
  it('pairs new text with the text it replaced', () => {
    expect(
      changes(
        [at('a', 1, 'Choose the sender to add'), at('a', 2, 'Nothing saved yet')],
        [at('a', 1, 'Nothing saved'), at('a', 2, 'Choose a sender')],
      ),
    ).toEqual([
      { file: 'a', line: 1, old: 'Nothing saved yet', text: 'Nothing saved' },
      { file: 'a', line: 2, old: 'Choose the sender to add', text: 'Choose a sender' },
    ]);
  });
  it('pairs a line with no words in common only when it is in the same place', () => {
    const was = [at('a', 10, 'Old words')];
    expect(changes(was, [at('a', 11, 'New thing')])[0]?.old).toBe('Old words');
    expect(changes(was, [at('a', 90, 'New thing')]).map((c) => [c.old, c.text])).toEqual([
      ['Old words', null],
      [null, 'New thing'],
    ]);
  });
  it('counts text once for each place it is used, and sorts by file', () => {
    expect(
      changes([at('b', 1, 'Gone now')], [at('c', 1, 'Try again'), at('a', 1, 'Try again')]).map(
        (c) => c.file,
      ),
    ).toEqual(['a', 'b', 'c']);
  });
});

const list = changes(
  [at('a', 1, 'Old words'), at('a', 50, 'Not needed')],
  [at('a', 1, 'New words')],
);

describe('the review', () => {
  it('starts with blank decisions, keeps answers for the same text and drops the rest', () => {
    const first = build([...list, ...list], null);
    expect(first).toEqual({
      notes: [],
      entries: [
        { file: 'a', old: 'Old words', text: 'New words', decision: '' },
        { file: 'a', old: 'Not needed', text: null, decision: '' },
      ],
    });
    const answered = done(first);
    answered.entries[0]!.exceptions = { length: 'why' };
    const again = build([...list, { file: 'a', line: 3, old: null, text: 'More' }], answered);
    expect(again.notes).toEqual(['Read in place']);
    expect(again.entries.map((e) => [e.decision, e.exceptions])).toEqual([
      ['reword', { length: 'why' }],
      ['reword', undefined],
      ['', undefined],
    ]);
  });
  it('is complete only with every line, every decision and a note', () => {
    expect(gaps([], null)).toEqual([]);
    expect(gaps(list, null)).toEqual(['there is no copy review']);
    const blank = build(list, null);
    expect(gaps(list, blank)).toEqual([
      'no decision: a "New words"',
      'no decision: a "Not needed"',
      'the notes are empty: say what you checked',
    ]);
    expect(gaps(list, done(blank))).toEqual([]);
  });
  it('is out of date when text changed after it, not when lines moved or paired differently', () => {
    const review = done(build(list, null));
    const edited = changes(
      [at('a', 1, 'Old words'), at('a', 50, 'Not needed')],
      [at('a', 1, 'Newer words')],
    );
    expect(gaps(edited, review)).toEqual([
      'not reviewed: a:1 "Newer words"',
      'out of date: a "New words"',
    ]);
    const other = [
      { file: 'a', line: 70, old: 'Not needed', text: 'New words' },
      { file: 'a', line: 1, old: 'Old words', text: null },
    ];
    expect(gaps(other, review)).toEqual([]);
    expect(gaps([...list, { file: 'b', line: 1, old: 'Also gone', text: null }], review)).toEqual([
      'not reviewed: b:1 removed text "Also gone"',
    ]);
  });
  it('lets a reason excuse one rule for one line, and skips text people never see', () => {
    const bad = [
      { file: 'a', line: 4, old: null, text: 'Please wait; it is not done' },
      { file: 'a', line: 5, old: 'x', text: null },
    ];
    expect(uncovered(bad, null, problemsOf).map((p) => /\[(\w+)\]/.exec(p)?.[1])).toEqual([
      'semicolon',
      'word',
      'contraction',
    ]);
    const review = build(bad, null);
    review.entries[0]!.exceptions = { semicolon: 'a newsletter’s name', word: ' ' };
    expect(uncovered(bad, review, problemsOf)).toHaveLength(2);
    review.entries[0]!.decision = 'not shown';
    expect(uncovered(bad, review, problemsOf)).toEqual([]);
  });
  it('reads as a table for each file', () => {
    const review = done(build(list, null), 'shorten');
    review.entries[0] = {
      ...review.entries[0]!,
      old: 'a | <b>',
      exceptions: { length: 'a warning' },
    };
    review.entries.push({ file: 'b', old: null, text: 'Hi', decision: 'new' });
    const md = render(review);
    expect(md).toContain('3 lines, 4 words before and 3 after');
    expect(md).toContain('- Read in place');
    expect(md).toContain('## a\n');
    expect(md).toContain('| a \\| &lt;b> | New words | shorten (length: a warning) |');
    expect(md).toContain('| Not needed |  | shorten |');
    expect(md).toContain('|  | Hi | new |');
  });
});
