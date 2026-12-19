import { describe, expect, it } from 'vitest';
import {
  CURRENT_CLASS,
  clearMarks,
  markMatches,
  normalizeQuery,
  pageOfMark,
  scrollToMark,
  setCurrent,
} from './findInLetter';

/** A document with a window, as a real frame has, so computed styles (hidden text) work. */
const docOf = (body: string) => {
  const frame = document.createElement('iframe');
  document.body.append(frame);
  const doc = frame.contentDocument as Document;
  doc.open();
  doc.write(
    `<!DOCTYPE html><html><head><title>Reader title</title><style>.x{}</style></head><body>${body}</body></html>`,
  );
  doc.close();
  return doc;
};

const marks = (doc: Document) => [...doc.querySelectorAll('mark.nr-find')];
const texts = (doc: Document, index: number) =>
  marks(doc)
    .filter((m) => m.getAttribute('data-nr-find') === String(index))
    .map((m) => m.textContent);

describe('normalizeQuery (spec 109)', () => {
  it('lower-cases, collapses whitespace and trims', () => {
    expect(normalizeQuery('  New \u00a0 YORK\n')).toBe('new york');
    expect(normalizeQuery('   ')).toBe('');
  });
});

describe('markMatches (spec 109, FR-003, FR-008)', () => {
  it('counts every match, ignoring case, and keeps each match text as written', () => {
    const doc = docOf('<p>The NYT, the nyt and Nyt.</p>');
    expect(markMatches(doc, 'nyt')).toBe(3);
    expect(marks(doc).map((m) => m.textContent)).toEqual(['NYT', 'nyt', 'Nyt']);
  });

  it('matches only itself for accented letters', () => {
    const doc = docOf('<p>café cafe</p>');
    expect(markMatches(doc, 'cafe')).toBe(1);
    expect(markMatches(doc, 'café')).toBe(1);
  });

  it('counts a word split by formatting once, as several marks of one match', () => {
    const doc = docOf('<p>The news<b>letter</b> arrives.</p>');
    expect(markMatches(doc, 'newsletter')).toBe(1);
    expect(texts(doc, 0)).toEqual(['news', 'letter']);
  });

  it('matches whitespace runs, line breaks and non-breaking spaces as one typed space', () => {
    const doc = docOf('<p>New\n   York\u00a0City</p>');
    expect(markMatches(doc, 'new york city')).toBe(1);
    expect(markMatches(doc, '  new   york ')).toBe(1);
  });

  it('never matches across blocks', () => {
    const doc = docOf('<p>one two</p><p>three four</p>');
    expect(markMatches(doc, 'two three')).toBe(0);
    expect(markMatches(doc, 'two')).toBe(1);
    const spaced = docOf('<p>one </p><p> two</p>');
    expect(markMatches(spaced, 'one two')).toBe(0);
    expect(markMatches(spaced, 'two')).toBe(1);
  });

  it('does not search hidden text, scripts, styles, the title or attributes', () => {
    const doc = docOf(
      '<p style="display:none">hidden reader</p><p hidden>also reader</p>' +
        '<div style="visibility:hidden"><span>unseen reader</span></div>' +
        '<script>var reader=1</script><noscript>reader</noscript>' +
        '<a href="https://reader.example" title="reader">link</a><img alt="reader" src="x.png">' +
        '<p>shown reader</p>',
    );
    expect(markMatches(doc, 'reader')).toBe(1);
    expect(marks(doc)[0]?.closest('p')?.textContent).toBe('shown reader');
  });

  it('gives no matches and no marks for an empty or all-space query', () => {
    const doc = docOf('<p>text</p>');
    expect(markMatches(doc, '')).toBe(0);
    expect(markMatches(doc, '   ')).toBe(0);
    expect(marks(doc)).toHaveLength(0);
  });

  it('shows a single character and overlapping repeats without overlap', () => {
    const doc = docOf('<p>aaaa</p>');
    expect(markMatches(doc, 'a')).toBe(4);
    expect(markMatches(doc, 'aa')).toBe(2);
  });

  it('replaces earlier marks and survives a body-less document', () => {
    const doc = docOf('<p>one two one</p>');
    markMatches(doc, 'one');
    expect(markMatches(doc, 'two')).toBe(1);
    expect(marks(doc)).toHaveLength(1);
    const empty = document.implementation.createHTMLDocument('');
    empty.body.remove();
    expect(markMatches(empty, 'x')).toBe(0);
  });

  it('handles characters whose lower case is longer', () => {
    const doc = docOf('<p>İstanbul istanbul</p>');
    expect(markMatches(doc, 'istanbul')).toBeGreaterThanOrEqual(1);
  });
});

describe('clearMarks (spec 109, FR-006, FR-009)', () => {
  it('puts the document back exactly as it was', () => {
    const doc = docOf('<p>The news<b>letter</b> and a <i>newsletter</i>.</p>');
    const before = doc.body.innerHTML;
    markMatches(doc, 'newsletter');
    expect(doc.body.innerHTML).not.toBe(before);
    clearMarks(doc);
    expect(doc.body.innerHTML).toBe(before);
    expect(doc.body.querySelector('p')?.childNodes).toHaveLength(5);
  });
});

describe('setCurrent (spec 109)', () => {
  it('moves the current class to all pieces of one match', () => {
    const doc = docOf('<p>news<b>letter</b> and newsletter</p>');
    markMatches(doc, 'newsletter');
    const first = setCurrent(doc, 1);
    expect(first?.textContent).toBe('news');
    expect(doc.querySelectorAll(`.${CURRENT_CLASS}`)).toHaveLength(2);
    setCurrent(doc, 2);
    expect(doc.querySelectorAll(`.${CURRENT_CLASS}`)).toHaveLength(1);
    expect(setCurrent(doc, 9)).toBeNull();
    expect(doc.querySelectorAll(`.${CURRENT_CLASS}`)).toHaveLength(0);
  });
});

describe('pageOfMark and scrollToMark (spec 109, FR-014)', () => {
  it('gives the page from the mark position and frame width', () => {
    const doc = docOf('<p>one</p>');
    markMatches(doc, 'one');
    const mark = marks(doc)[0] as HTMLElement;
    const root = doc.documentElement;
    Object.defineProperty(root, 'clientWidth', { value: 300, configurable: true });
    root.scrollLeft = 0;
    mark.getBoundingClientRect = () => ({ left: 650 }) as DOMRect;
    expect(pageOfMark(doc, mark)).toBe(2);
    mark.getBoundingClientRect = () => ({ left: -10 }) as DOMRect;
    expect(pageOfMark(doc, mark)).toBe(0);
    Object.defineProperty(root, 'clientWidth', { value: 0, configurable: true });
    expect(pageOfMark(doc, mark)).toBe(0);
  });

  it('centres the mark when the frame can scroll', () => {
    const doc = docOf('<p>one</p>');
    markMatches(doc, 'one');
    const mark = marks(doc)[0] as HTMLElement;
    const calls: unknown[] = [];
    mark.scrollIntoView = (arg?: boolean | ScrollIntoViewOptions) => void calls.push(arg);
    scrollToMark(mark);
    expect(calls).toEqual([{ block: 'center', inline: 'nearest' }]);
    // Where the frame has no scrollIntoView, nothing breaks.
    (mark as { scrollIntoView?: unknown }).scrollIntoView = undefined;
    expect(() => scrollToMark(mark)).not.toThrow();
  });
});

describe('speed (spec 109, SC-002)', () => {
  it('marks and counts 500 matches without slowing down', () => {
    const doc = docOf(`<p>${'reader and more words here. '.repeat(500)}</p>`);
    // Best of three, so a busy machine's one slow run does not decide it.
    const times: number[] = [];
    for (let run = 0; run < 3; run += 1) {
      const start = performance.now();
      expect(markMatches(doc, 'reader')).toBe(500);
      times.push(performance.now() - start);
      clearMarks(doc);
    }
    // 200 ms is the goal on a phone; a CI machine running jsdom is several times slower, so this
    // guards against a slow (quadratic) search rather than the phone budget.
    expect(Math.min(...times)).toBeLessThan(1000);
  });
});
