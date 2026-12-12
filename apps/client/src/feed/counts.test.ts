import { describe, expect, it } from 'vitest';
import type { SourceCount } from '../data/feedApi';
import {
  countsUnread,
  headerMeta,
  newsletterUnread,
  unreadNewslettersLabel,
  viewUnread,
} from './counts';

const row = (
  key: string,
  kind: SourceCount['kind'],
  unread: number,
  hidden = false,
): SourceCount => {
  const [type, id] = key.split(':') as [string, string];
  return {
    key,
    filter: type === 'sender' ? { kind: 'sender', id } : { kind: 'source', id },
    name: key,
    kind,
    unread,
    total: unread,
    hidden,
    avatar: null,
  };
};

const counts = [
  row('source:la', 'outlet', 40),
  row('source:mh', 'outlet', 9, true),
  row('bluesky:x', 'bluesky', 7),
  row('sender:a', 'newsletter', 2),
  row('sender:b', 'newsletter', 1),
];

describe('countsUnread', () => {
  it('shows counts for newsletters only', () => {
    expect(countsUnread('newsletter')).toBe(true);
    expect(countsUnread('outlet')).toBe(false);
    expect(countsUnread('bluesky')).toBe(false);
  });
});

describe('newsletterUnread', () => {
  it('sums newsletters and never stories', () => {
    expect(newsletterUnread(counts)).toBe(3);
  });
  it('is zero with no newsletters', () => {
    expect(newsletterUnread([row('source:la', 'outlet', 40)])).toBe(0);
  });
  it('skips hidden rows', () => {
    expect(newsletterUnread([row('sender:a', 'newsletter', 2, true)])).toBe(0);
  });
});

describe('viewUnread', () => {
  it('counts newsletters in the whole feed', () => {
    expect(viewUnread({ kind: 'all' }, counts)).toBe(3);
  });
  it('counts one newsletter in its own view', () => {
    expect(viewUnread({ kind: 'sender', id: 'a' }, counts)).toBe(2);
  });
  it('is zero for a newsletter not in the list', () => {
    expect(viewUnread({ kind: 'sender', id: 'gone' }, counts)).toBe(0);
  });
  it('shows nothing in an outlet view', () => {
    expect(viewUnread({ kind: 'source', id: 'la' }, counts)).toBeNull();
  });
});

describe('unreadNewslettersLabel', () => {
  it('says one or many', () => {
    expect(unreadNewslettersLabel(1)).toBe('1 unread newsletter');
    expect(unreadNewslettersLabel(3)).toBe('3 unread newsletters');
  });
});

describe('headerMeta', () => {
  it('words the header for each view', () => {
    expect(headerMeta({ kind: 'all' }, 3, '2:48 PM')).toBe(
      '3 unread newsletters · updated 2:48 PM',
    );
    expect(headerMeta({ kind: 'sender', id: 'a' }, 2, '2:48 PM')).toBe(
      '2 unread · updated 2:48 PM',
    );
    expect(headerMeta({ kind: 'source', id: 'x' }, null, '2:48 PM')).toBe('Updated 2:48 PM');
    expect(headerMeta({ kind: 'all' }, 0, '2:48 PM')).toBe('Updated 2:48 PM');
  });
  it('leaves out the time until the feed has loaded', () => {
    expect(headerMeta({ kind: 'all' }, 3, null)).toBe('3 unread newsletters');
    expect(headerMeta({ kind: 'all' }, 0, null)).toBe('');
  });
});
