import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useFindInLetter } from './useFindInLetter';

const frameDoc = (body: string) => {
  const frame = document.createElement('iframe');
  document.body.append(frame);
  const doc = frame.contentDocument as Document;
  doc.open();
  doc.write(`<!DOCTYPE html><html><body>${body}</body></html>`);
  doc.close();
  return doc;
};

const setup = (body = '<p>one two one two one</p>', paged = false) => {
  const doc = frameDoc(body);
  const onPage = vi.fn();
  const onMarked = vi.fn();
  const view = renderHook(() => useFindInLetter({ getDoc: () => doc, paged, onPage, onMarked }));
  return { doc, onPage, onMarked, view };
};

const current = (doc: Document) => doc.querySelectorAll('.nr-find--current').length;

describe('useFindInLetter (spec 109)', () => {
  it('starts closed and empty', () => {
    const { view } = setup();
    expect(view.result.current).toMatchObject({ open: false, query: '', index: 0, total: 0 });
  });

  it('marks as the reader types, starting at the first match', () => {
    const { doc, view, onMarked } = setup();
    act(() => view.result.current.show());
    act(() => view.result.current.setQuery('one'));
    expect(view.result.current).toMatchObject({ open: true, query: 'one', index: 1, total: 3 });
    expect(doc.querySelectorAll('mark.nr-find')).toHaveLength(3);
    expect(current(doc)).toBe(1);
    expect(onMarked).toHaveBeenCalled();
  });

  it('steps forward and back and wraps at both ends', () => {
    const { view } = setup();
    act(() => view.result.current.show());
    act(() => view.result.current.setQuery('one'));
    act(() => view.result.current.next());
    expect(view.result.current.index).toBe(2);
    act(() => view.result.current.next());
    act(() => view.result.current.next());
    expect(view.result.current.index).toBe(1);
    act(() => view.result.current.previous());
    expect(view.result.current.index).toBe(3);
  });

  it('does nothing more when the marks vanished from the frame before a step', () => {
    const { doc, view, onPage } = setup();
    act(() => view.result.current.show());
    act(() => view.result.current.setQuery('one'));
    doc.querySelectorAll('mark.nr-find').forEach((m) => m.remove());
    act(() => view.result.current.next());
    expect(view.result.current.index).toBe(2);
    expect(current(doc)).toBe(0);
    expect(onPage).not.toHaveBeenCalled();
  });

  it('says no matches and does not step', () => {
    const { doc, view } = setup();
    act(() => view.result.current.show());
    act(() => view.result.current.setQuery('zzz'));
    expect(view.result.current).toMatchObject({ index: 0, total: 0 });
    act(() => view.result.current.next());
    expect(view.result.current.index).toBe(0);
    expect(doc.querySelectorAll('mark.nr-find')).toHaveLength(0);
  });

  it('removes the marks and forgets the search when hidden', () => {
    const { doc, view } = setup();
    act(() => view.result.current.show());
    act(() => view.result.current.setQuery('two'));
    act(() => view.result.current.hide());
    expect(view.result.current).toMatchObject({ open: false, query: '', index: 0, total: 0 });
    expect(doc.querySelectorAll('mark')).toHaveLength(0);
  });

  it('puts the marks into a rebuilt frame, keeping the query and the current match', () => {
    const { view } = setup();
    act(() => view.result.current.show());
    act(() => view.result.current.setQuery('one'));
    act(() => view.result.current.next());
    const rebuilt = frameDoc('<p>one one one one</p>');
    act(() => view.result.current.reapply(rebuilt));
    expect(view.result.current).toMatchObject({ index: 2, total: 4 });
    expect(rebuilt.querySelectorAll('mark.nr-find')).toHaveLength(4);
    expect(rebuilt.querySelectorAll('[data-nr-find="1"].nr-find--current')).toHaveLength(1);
  });

  it('keeps the current match inside the new count and ignores a rebuild when closed', () => {
    const { view } = setup();
    act(() => view.result.current.show());
    act(() => view.result.current.setQuery('one'));
    act(() => view.result.current.next());
    act(() => view.result.current.next());
    const fewer = frameDoc('<p>one</p>');
    act(() => view.result.current.reapply(fewer));
    expect(view.result.current).toMatchObject({ index: 1, total: 1 });
    act(() => view.result.current.hide());
    const closed = frameDoc('<p>one</p>');
    act(() => view.result.current.reapply(closed));
    expect(closed.querySelectorAll('mark')).toHaveLength(0);
  });

  it('turns to the match page in E-reader mode instead of scrolling', () => {
    const { view, onPage } = setup('<p>one two</p>', true);
    act(() => view.result.current.show());
    act(() => view.result.current.setQuery('two'));
    expect(onPage).toHaveBeenCalledWith(0);
  });

  it('does nothing without a frame document yet', () => {
    const onMarked = vi.fn();
    const view = renderHook(() =>
      useFindInLetter({ getDoc: () => null, paged: false, onPage: vi.fn(), onMarked }),
    );
    act(() => view.result.current.show());
    act(() => view.result.current.setQuery('x'));
    act(() => view.result.current.next());
    act(() => view.result.current.hide());
    expect(view.result.current.open).toBe(false);
    expect(onMarked).not.toHaveBeenCalled();
  });
});
