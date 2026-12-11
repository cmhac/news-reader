import { describe, expect, it } from 'vitest';
import type { Sender } from '../data/sendersApi';
import { filterGroups, matches, searchText, splitMatch } from './search';

const sender = (over: Partial<Sender>): Sender => ({
  id: 'id',
  address: 'news@letters.example.test',
  display_name: 'Morning Letter',
  detected_as: 'other',
  status: 'pending',
  first_seen_at: '2026-12-10T00:00:00Z',
  decided_at: null,
  always_load_remote_images: false,
  latest_message_id: null,
  ...over,
});

describe('searchText', () => {
  it('trims and lower-cases; empty or spaces mean no search', () => {
    expect(searchText('  MoRning ')).toBe('morning');
    expect(searchText('   ')).toBe('');
    expect(searchText(null)).toBe('');
  });
});

describe('matches', () => {
  it('matches the name or the address, ignoring case', () => {
    expect(matches(sender({}), 'morning')).toBe(true);
    expect(matches(sender({}), 'letters.example')).toBe(true);
    expect(matches(sender({}), 'evening')).toBe(false);
    expect(matches(sender({}), '')).toBe(true);
  });

  it('matches a sender without a name by its address', () => {
    expect(matches(sender({ display_name: null }), 'news@')).toBe(true);
  });

  it('takes %, * and quotes literally', () => {
    const odd = sender({ display_name: 'Save 50% "today"*' });
    expect(matches(odd, '50%')).toBe(true);
    expect(matches(odd, '"today"*')).toBe(true);
    expect(matches(sender({}), '%')).toBe(false);
    expect(matches(sender({}), '*')).toBe(false);
  });
});

describe('filterGroups', () => {
  it('keeps the matching senders of each group', () => {
    const groups = {
      waiting: [
        sender({ id: 'a' }),
        sender({ id: 'b', display_name: 'Other', address: 'x@y.test' }),
      ],
      approved: [sender({ id: 'c', status: 'approved' })],
      rejected: [],
    };
    const found = filterGroups(groups, 'morning');
    expect(found.waiting.map((s) => s.id)).toEqual(['a']);
    expect(found.approved.map((s) => s.id)).toEqual(['c']);
    expect(found.rejected).toEqual([]);
    expect(filterGroups(groups, '')).toBe(groups);
  });

  it('filters 500 senders in under 100 ms (SC-003)', () => {
    const many = Array.from({ length: 500 }, (_, i) =>
      sender({ id: `s${i}`, display_name: `Sender ${i}`, address: `s${i}@mail${i}.example.test` }),
    );
    const groups = { waiting: many, approved: [], rejected: [] };
    const start = performance.now();
    const found = filterGroups(groups, '49');
    expect(performance.now() - start).toBeLessThan(100);
    expect(found.waiting.length).toBe(15);
  });
});

describe('splitMatch', () => {
  it('splits text around the first match, keeping its case', () => {
    expect(splitMatch('Morning Letter', 'letter')).toEqual(['Morning ', 'Letter', '']);
    expect(splitMatch('abcabc', 'b')).toEqual(['a', 'b', 'cabc']);
  });

  it('returns the text whole when there is no match or no search', () => {
    expect(splitMatch('Morning', 'zzz')).toEqual(['Morning']);
    expect(splitMatch('Morning', '')).toEqual(['Morning']);
  });
});
