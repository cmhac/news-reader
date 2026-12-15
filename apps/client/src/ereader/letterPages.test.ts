import { afterEach, describe, expect, it, vi } from 'vitest';
import { layOutPages, listenForTurns, pageCount, relaxTallBlocks, showPage } from './letterPages';

const sized = (doc: Document, width: number, height: number) => {
  vi.spyOn(doc.documentElement, 'clientWidth', 'get').mockReturnValue(width);
  vi.spyOn(doc.documentElement, 'clientHeight', 'get').mockReturnValue(height);
};
const fresh = (html: string) => {
  const doc = document.implementation.createHTMLDocument('letter');
  doc.body.innerHTML = html;
  return doc;
};

afterEach(() => vi.restoreAllMocks());

describe('pageCount', () => {
  it('counts the pages the content reaches, at least one', () => {
    expect(pageCount(0, 300)).toBe(1);
    expect(pageCount(300, 300)).toBe(1);
    expect(pageCount(301, 300)).toBe(2);
    expect(pageCount(899, 300)).toBe(3);
    expect(pageCount(500, 0)).toBe(1);
  });
});

describe('relaxTallBlocks', () => {
  it('lets kept-whole blocks taller than half a page split, measured as one long page', () => {
    const doc = fresh(
      '<table><tr id="tall"><td>a</td></tr><tr id="short"><td>b</td></tr></table><li id="li">c</li>',
    );
    sized(doc, 300, 400);
    const heights: Record<string, number> = { tall: 250, short: 150, li: 201 };
    const seen: boolean[] = [];
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      seen.push(doc.documentElement.classList.contains('nr-measure'));
      return { height: heights[this.id] ?? 0 } as DOMRect;
    });
    expect(relaxTallBlocks(doc)).toBe(2);
    expect(seen.every(Boolean)).toBe(true);
    expect(doc.documentElement.classList.contains('nr-measure')).toBe(false);
    expect(doc.getElementById('tall')?.style.getPropertyValue('break-inside')).toBe('auto');
    expect(doc.getElementById('short')?.style.getPropertyValue('break-inside')).toBe('');
  });
});

describe('layOutPages and showPage', () => {
  it('counts pages from where the content ends and turns by whole frame widths', () => {
    const doc = fresh('<p>text</p>');
    sized(doc, 320, 500);
    const rects = [
      { width: 300, height: 20, right: 310 },
      { width: 0, height: 0, right: 5000 },
      { width: 200, height: 20, right: 860 },
    ];
    const createRange = doc.createRange.bind(doc);
    vi.spyOn(doc, 'createRange').mockImplementation(() =>
      Object.assign(createRange(), { getClientRects: () => rects as unknown as DOMRectList }),
    );
    expect(layOutPages(doc)).toEqual({ total: 3, width: 320 });
    showPage(doc, 2);
    expect(doc.documentElement.scrollLeft).toBe(640);
  });
});

describe('listenForTurns', () => {
  const setup = () => {
    const doc = fresh('<p>text <a href="https://example.com">link</a></p>');
    sized(doc, 300, 500);
    const onTurn = vi.fn();
    const stop = listenForTurns(doc, onTurn);
    return { doc, onTurn, stop };
  };

  it('turns on edge taps and stops the tap from opening a link', () => {
    const { doc, onTurn } = setup();
    const link = doc.querySelector('a') as HTMLAnchorElement;
    const opened = vi.fn();
    doc.addEventListener('click', opened);
    const tap = new MouseEvent('click', {
      clientX: 290,
      detail: 1,
      bubbles: true,
      cancelable: true,
    });
    link.dispatchEvent(tap);
    expect(onTurn).toHaveBeenCalledWith('next');
    expect(tap.defaultPrevented).toBe(true);
    expect(opened).not.toHaveBeenCalled();
    link.dispatchEvent(new MouseEvent('click', { clientX: 5, detail: 1, bubbles: true }));
    expect(onTurn).toHaveBeenLastCalledWith('prev');
  });

  it('leaves taps in the middle alone', () => {
    const { doc, onTurn } = setup();
    const tap = new MouseEvent('click', {
      clientX: 150,
      detail: 1,
      bubbles: true,
      cancelable: true,
    });
    doc.body.dispatchEvent(tap);
    expect(onTurn).not.toHaveBeenCalled();
    expect(tap.defaultPrevented).toBe(false);
  });

  it('turns on sideways swipes and page keys, and stops listening', () => {
    const { doc, onTurn, stop } = setup();
    const touch = (type: string, x: number, y: number) => {
      const event = new Event(type, { bubbles: true }) as TouchEvent;
      const list = [{ clientX: x, clientY: y }];
      Object.defineProperty(event, type === 'touchstart' ? 'touches' : 'changedTouches', {
        value: list,
      });
      Object.defineProperty(event, type === 'touchstart' ? 'changedTouches' : 'touches', {
        value: [],
      });
      doc.body.dispatchEvent(event);
    };
    touch('touchstart', 200, 100);
    touch('touchend', 100, 110);
    expect(onTurn).toHaveBeenLastCalledWith('next');
    touch('touchend', 0, 0);
    expect(onTurn).toHaveBeenCalledTimes(1);
    const empty = new Event('touchstart', { bubbles: true }) as TouchEvent;
    Object.defineProperty(empty, 'touches', { value: [] });
    doc.body.dispatchEvent(empty);
    touch('touchend', 0, 0);
    expect(onTurn).toHaveBeenCalledTimes(1);
    doc.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'PageUp', bubbles: true }));
    expect(onTurn).toHaveBeenLastCalledWith('prev');
    doc.body.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'PageUp', ctrlKey: true, bubbles: true }),
    );
    doc.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }));
    expect(onTurn).toHaveBeenCalledTimes(2);
    stop();
    doc.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'PageDown', bubbles: true }));
    expect(onTurn).toHaveBeenCalledTimes(2);
  });
});
