import { describe, expect, it } from 'vitest';
import { pinnedChanges } from './feedPlace';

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
