import { describe, expect, it } from 'vitest';
import { findItem, items, newestFirst } from './items';

describe('fixtures', () => {
  it('sorts newest first without ranking', () => {
    const shuffled = [items[2]!, items[0]!, items[1]!];
    expect(newestFirst(shuffled).map((i) => i.id)).toEqual(['1', '2', '3']);
  });
  it('finds an item by id', () => {
    expect(findItem('2')?.source).toBe('Example Post');
    expect(findItem('nope')).toBeUndefined();
  });
});
