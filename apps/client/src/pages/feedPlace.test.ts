import { describe, expect, it } from 'vitest';
import {
  keepPlace,
  pinnedChanges,
  restorePlace,
  rowsAfter,
  rowsJoined,
  visibleRows,
} from './feedPlace';

describe('pinnedChanges (spec 098)', () => {
  it('a read newsletter leaving the group keeps its place-keeping (spec 080)', () => {
    expect(pinnedChanges(['a', 'b', 'c'], ['a', 'c'], new Set())).toEqual({
      leaving: ['b'],
      arrived: false,
    });
  });

  it('a newsletter the reader hid is not a leaving row', () => {
    expect(pinnedChanges(['a', 'b', 'c'], ['a', 'c'], new Set(['b']))).toEqual({
      leaving: [],
      arrived: false,
    });
  });

  it('a new newsletter joining the group is an arrival (spec 076)', () => {
    expect(pinnedChanges(['a', 'b'], ['n', 'a', 'b'], new Set())).toEqual({
      leaving: [],
      arrived: true,
    });
  });

  it('a newsletter brought back with Undo is not an arrival', () => {
    expect(pinnedChanges(['a', 'c'], ['a', 'b', 'c'], new Set(['b']))).toEqual({
      leaving: [],
      arrived: false,
    });
  });

  it('keeps the other changes when a hide or Undo happens with them', () => {
    expect(pinnedChanges(['a', 'b', 'c'], ['n', 'c'], new Set(['b']))).toEqual({
      leaving: ['a'],
      arrived: true,
    });
    expect(pinnedChanges(['a'], ['n', 'a', 'b'], new Set(['b']))).toEqual({
      leaving: [],
      arrived: true,
    });
  });

  it('no change, no place-keeping', () => {
    expect(pinnedChanges([], [], new Set())).toEqual({ leaving: [], arrived: false });
  });
});

describe('rowsJoined (spec 116)', () => {
  it('is true only for rows the reader did not bring back', () => {
    expect(rowsJoined(['a'], ['b', 'a'], new Set())).toBe(true);
    expect(rowsJoined(['a'], ['b', 'a'], new Set(['b']))).toBe(false);
    expect(rowsJoined(['a', 'b'], ['a'], new Set())).toBe(false);
  });
});

describe('keeping the place of the rows on screen (spec 116)', () => {
  /** A list 500 tall whose rows are 100 tall each, scrolled by `scrollTop`. */
  const build = (ids: string[], pinned: string[] = []) => {
    const list = document.createElement('div');
    const rect = (top: number, height: number) => ({ top, bottom: top + height }) as DOMRect;
    list.getBoundingClientRect = () => rect(0, 500);
    const add = (id: string, parent: Element) => {
      const row = document.createElement('div');
      row.setAttribute('data-row', id);
      const item = document.createElement('article');
      item.getBoundingClientRect = () => {
        const all = [...list.querySelectorAll('article')];
        return rect(all.indexOf(item) * 100 - list.scrollTop, 100);
      };
      row.append(item);
      parent.append(row);
      return row;
    };
    const group = document.createElement('section');
    group.setAttribute('aria-labelledby', 'nr-pinned-heading');
    list.append(group);
    pinned.forEach((id) => add(id, group));
    ids.forEach((id) => add(id, list));
    let top = 0;
    Object.defineProperty(list, 'scrollTop', { get: () => top, set: (v: number) => (top = v) });
    document.body.append(list);
    const prepend = (id: string) => list.insertBefore(add(id, list), list.children[1]!);
    return { list, prepend, add };
  };
  const ids = (places: { id: string }[]) => places.map((p) => p.id);

  it('takes up to 3 rows from the top of the screen, without the leaving ones', () => {
    const { list } = build(['a', 'b', 'c', 'd', 'e']);
    list.scrollTop = 150;
    // b is cut off by the top, so the rows starting on screen come before it.
    expect(ids(visibleRows(list))).toEqual(['c', 'd', 'e']);
    expect(ids(visibleRows(list, ['c', 'd', 'e']))).toEqual(['b']);
    expect(ids(rowsAfter(list, ['c']))).toEqual(['d', 'e']);
    expect(ids(rowsAfter(list, ['a']))).toEqual(['c', 'd', 'e']);
    expect(rowsAfter(list, ['gone'])).toEqual([]);
  });

  it('scrolls by what an insertion above moved, and not at all otherwise', () => {
    const { list, prepend } = build(['a', 'b', 'c']);
    list.scrollTop = 150;
    const places = visibleRows(list);
    keepPlace(list, places);
    expect(list.scrollTop).toBe(150);
    prepend('new');
    keepPlace(list, places);
    expect(list.scrollTop).toBe(250);
    keepPlace(list, []);
    expect(list.scrollTop).toBe(250);
  });

  it('measures the row itself when it holds no item', () => {
    const { list } = build(['a']);
    const row = document.createElement('div');
    row.setAttribute('data-row', 'bare');
    row.getBoundingClientRect = () => ({ top: 100, bottom: 200 }) as DOMRect;
    list.append(row);
    expect(visibleRows(list).find((p) => p.id === 'bare')?.el).toBe(row);
  });

  it('finds a row again by id, in the same group only', () => {
    const before = build(['a', 'b'], ['p']);
    before.list.scrollTop = 120;
    const places = visibleRows(before.list);
    const after = build(['new', 'x', 'a', 'b']);
    after.list.scrollTop = 120;
    restorePlace(after.list, places);
    expect(after.list.scrollTop).toBe(220);
    restorePlace(build(['z']).list, places);
    const moved = build(['new', 'p']);
    moved.list.scrollTop = 0;
    restorePlace(moved.list, places.slice(0, 1));
    expect(moved.list.scrollTop).toBe(0);
  });

  it('brings a row back near the top when the list is now too short for it (spec 148)', () => {
    const list = document.createElement('div');
    list.innerHTML = '<div data-row="a"></div>';
    document.body.append(list);
    list.getBoundingClientRect = () => ({ top: 20, bottom: 320, height: 300 }) as DOMRect;
    const row = list.firstElementChild as Element;
    row.getBoundingClientRect = () => ({ top: 500 }) as DOMRect;
    const at = (top: number) => [{ id: 'a', pinned: false, el: row, top }];
    restorePlace(list, at(600));
    expect(list.scrollTop).toBe(500 - 95);
    list.scrollTop = 0;
    restorePlace(list, at(200));
    expect(list.scrollTop).toBe(300);
  });
});
