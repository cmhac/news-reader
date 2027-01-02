import { afterEach, describe, expect, it, vi } from 'vitest';
import { pageOfText, scrollToText, setLetterSide, textAtTop } from './letterAnchor';

// Spec 148. jsdom has no layout, so the text's place on the screen is set by each test.
const box = { top: 40, left: 20, width: 8, height: 16 };
const rect = () => ({ ...box, bottom: box.top + box.height, right: box.left + box.width });

const letter = (text = 'Hello there', size = { width: 400, height: 800 }) => {
  const doc = document.implementation.createHTMLDocument('');
  doc.body.innerHTML = `<p>${text}</p>`;
  const root = doc.documentElement;
  Object.defineProperties(root, {
    clientWidth: { configurable: true, value: size.width },
    clientHeight: { configurable: true, value: size.height },
    scrollWidth: { configurable: true, value: size.width },
  });
  Object.defineProperty(doc, 'scrollingElement', { configurable: true, value: root });
  return { doc, root, node: doc.querySelector('p')!.firstChild as Text };
};
type Caret = { offsetNode: Node; offset: number } | null;
const caret = (doc: Document, at: (x: number, y: number) => Caret) =>
  Object.assign(doc, { caretPositionFromPoint: vi.fn(at) });

Object.assign(box, { top: 40, left: 20, width: 8, height: 16 });
Range.prototype.getBoundingClientRect = () => rect() as DOMRect;
afterEach(() => void Object.assign(box, { top: 40, left: 20, width: 8, height: 16 }));

describe('textAtTop', () => {
  it('finds the first text from the top, looking past pictures and gaps', () => {
    const { doc, node } = letter();
    caret(doc, (_, y) =>
      y < 9 ? null : { offsetNode: y < 17 ? doc.body : node, offset: y < 17 ? 0 : 3 },
    );
    expect(textAtTop(doc)).toEqual({ node, offset: 3, top: 40 });
  });

  it('uses the older call where that is the only one', () => {
    const { doc, node } = letter();
    Object.assign(doc, {
      caretRangeFromPoint: () => ({ startContainer: node, startOffset: 99 }),
    });
    expect(textAtTop(doc)).toEqual({ node, offset: node.length - 1, top: 40 });
  });

  it('is null with no text, text that is not drawn, or text off the screen', () => {
    const { doc, node } = letter();
    expect(textAtTop(doc)).toBeNull();
    caret(doc, () => ({ offsetNode: node, offset: 0 }));
    for (const off of [{ height: 0 }, { top: -30 }, { top: 900 }, { left: -40 }, { left: 400 }]) {
      Object.assign(box, { top: 40, left: 20, height: 16 }, off);
      expect(textAtTop(doc)).toBeNull();
    }
    node.data = '';
    expect(textAtTop(doc)).toBeNull();
  });
});

describe('scrollToText and pageOfText', () => {
  it('puts the text back where it was, and no lower than a quarter down', () => {
    const { doc, root, node } = letter();
    root.scrollTop = 1000;
    box.top = 300;
    expect(scrollToText(doc, { node, offset: 0, top: 40 })).toBe(true);
    expect(root.scrollTop).toBe(1260);
    expect(scrollToText(doc, { node, offset: 0, top: 700 })).toBe(true);
    expect(root.scrollTop).toBe(1360);
  });

  it('finds the page the text is on', () => {
    const { doc, root, node } = letter();
    box.left = 420;
    root.scrollLeft = 400;
    expect(pageOfText(doc, { node, offset: 0, top: 0 })).toBe(2);
    box.left = -900;
    expect(pageOfText(doc, { node, offset: 0, top: 0 })).toBe(0);
  });

  it('does nothing when the text is gone or there was none', () => {
    const { doc, node } = letter();
    expect(scrollToText(doc, null)).toBe(false);
    expect(pageOfText(doc, null)).toBeNull();
    expect(pageOfText(doc, { node, offset: 50, top: 0 })).toBeNull();
    node.remove();
    expect(scrollToText(doc, { node, offset: 0, top: 0 })).toBe(false);
    expect(pageOfText(letter('x', { width: 0, height: 0 }).doc, null)).toBeNull();
  });
});

describe('setLetterSide', () => {
  it('gives a newsletter a column, or the whole width when it is too wide for one', () => {
    const { doc, root } = letter();
    setLetterSide(doc, true, false);
    expect(root.dataset.side).toBe('column');
    Object.defineProperty(root, 'scrollWidth', { value: 700 });
    setLetterSide(doc, true, false);
    expect(root.dataset.side).toBe('full');
    // E-reader pages are always wider than the screen: they stand side by side.
    setLetterSide(doc, true, true);
    expect(root.dataset.side).toBe('column');
    setLetterSide(doc, false, false);
    expect(root.dataset.side).toBeUndefined();
  });
});
