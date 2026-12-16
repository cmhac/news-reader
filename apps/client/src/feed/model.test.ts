import type { FeedEntry } from '@news-reader/contracts';
import { describe, expect, it } from 'vitest';
import { clockTime, dayLabel, sourceKey, timeLabel, toView } from './model';

const NOW = new Date(2026, 11, 10, 15, 0);
const at = (d: number, h: number, m: number) => new Date(2026, 11, d, h, m).toISOString();

const news = (over: Partial<FeedEntry> = {}, item: Record<string, unknown> = {}): FeedEntry =>
  ({
    id: 'n1',
    feed_time: at(10, 14, 41),
    is_read: false,
    read_at: null,
    source_id: 's1',
    sender_id: null,
    source_name: 'Chicago Tribune',
    source_kind: 'outlet',
    item: {
      platform: 'news',
      title: 'Lead',
      url: 'https://t.test/a',
      description: 'Sub',
      image_url: 'https://t.test/i.jpg',
      ...item,
    },
    ...over,
  }) as FeedEntry;

describe('clockTime and dayLabel', () => {
  it('formats a short clock time', () => {
    expect(clockTime(new Date(2026, 0, 1, 14, 41))).toBe('2:41p');
    expect(clockTime(new Date(2026, 0, 1, 0, 5))).toBe('12:05a');
    expect(clockTime(new Date(2026, 0, 1, 10, 0))).toBe('10:00a');
    expect(clockTime(new Date(2026, 0, 1, 12, 30))).toBe('12:30p');
  });

  it('names earlier days only', () => {
    expect(dayLabel(new Date(2026, 11, 10, 1), NOW)).toBeNull();
    expect(dayLabel(new Date(2026, 11, 9, 23), NOW)).toBe('Yesterday');
    expect(dayLabel(new Date(2026, 11, 8, 9), NOW)).toBe('Tuesday, December 8');
    expect(dayLabel(new Date(2025, 11, 10, 9), NOW)).not.toBeNull();
  });
});

describe('timeLabel', () => {
  it('keeps the clock time for today', () => {
    expect(timeLabel(new Date(2026, 11, 10, 0, 5), NOW)).toBe('12:05a');
    expect(timeLabel(new Date(2026, 11, 10, 14, 41), NOW)).toBe('2:41p');
  });

  it('counts local calendar days, not 24-hour windows', () => {
    const early = new Date(2026, 11, 10, 1, 0);
    expect(timeLabel(new Date(2026, 11, 9, 23, 0), early)).toBe('Yesterday');
    expect(timeLabel(new Date(2026, 11, 9, 0, 1), NOW)).toBe('Yesterday');
    expect(timeLabel(new Date(2026, 11, 8, 23, 59), NOW)).toBe('2 days ago');
    expect(timeLabel(new Date(2026, 11, 4, 9, 0), NOW)).toBe('6 days ago');
  });

  it('switches to a short date from seven days on, adding the year only for other years', () => {
    expect(timeLabel(new Date(2026, 11, 3, 9, 0), NOW)).toBe('Dec 3');
    expect(timeLabel(new Date(2026, 0, 2, 9, 0), NOW)).toBe('Jan 2');
    expect(timeLabel(new Date(2025, 11, 4, 9, 0), NOW)).toBe('Dec 4, 2025');
  });

  it('counts calendar days across a daylight-saving change', () => {
    const now = new Date(2026, 2, 10, 12, 0);
    expect(timeLabel(new Date(2026, 2, 7, 12, 0), now)).toBe('3 days ago');
    expect(timeLabel(new Date(2026, 2, 8, 12, 0), now)).toBe('2 days ago');
  });

  it('shows the clock time for an item dated in the future', () => {
    expect(timeLabel(new Date(2026, 11, 11, 9, 0), NOW)).toBe('9:00a');
  });
});

describe('toView', () => {
  it('labels older cards with the day', () => {
    const view = toView(news({ feed_time: at(7, 14, 41) }), NOW);
    expect(view.model.time).toBe('3 days ago');
    expect(toView(news({ feed_time: at(9, 8, 0) }), NOW).model.time).toBe('Yesterday');
  });

  it('makes the first article with an image the lead card', () => {
    const view = toView(news(), NOW, true);
    expect(view.model).toEqual({
      kind: 'article',
      read: false,
      time: '2:41p',
      source: 'Chicago Tribune',
      headline: 'Lead',
      dek: 'Sub',
      image: { src: 'https://t.test/i.jpg', alt: '' },
      variant: 'lead',
      logo: { name: 'Chicago Tribune', src: null },
    });
    expect(view.sourceKey).toBe('source:s1');
    expect(view.day).toBeNull();
    expect(view.url).toBe('https://t.test/a');
  });

  it('draws other articles compact, with no image area when there is no image', () => {
    expect(toView(news(), NOW).model.variant).toBe('compact');
    const plain = toView(news({}, { image_url: null, description: null }), NOW, true).model;
    expect(plain.image).toBeUndefined();
    expect(plain.variant).toBe('compact');
    expect(plain.dek).toBeUndefined();
  });

  it('maps a newsletter by its sender', () => {
    const view = toView(
      news(
        { source_id: null, sender_id: 'n9', source_name: 'Platformer', is_read: true },
        { platform: 'newsletter', image_url: null },
      ),
      NOW,
    );
    expect(view.model.kind).toBe('newsletter');
    expect(view.model.logo).toEqual({ name: 'Platformer' });
    expect(view.model.read).toBe(true);
    expect(view.sourceKey).toBe('sender:n9');
  });

  it('maps a Bluesky post with its handle and link card', () => {
    const entry = news(
      { source_id: null, source_name: 'one.test', feed_time: at(9, 9, 0) },
      {
        platform: 'bluesky',
        author_handle: 'one.test',
        embed: { kind: 'external', uri: 'https://www.nbc.test/x', title: 'Card' },
      },
    );
    const view = toView(entry, NOW);
    expect(view.model).toMatchObject({
      kind: 'bluesky',
      handle: '@one.test',
      dek: undefined,
      link: { host: 'nbc.test', title: 'Card' },
    });
    expect(view.day).toBe('Yesterday');
    expect(view.model.logo).toBeUndefined();
    expect(sourceKey(entry)).toBe('bluesky:one.test');
  });

  it('keeps a Bluesky post without a usable link card plain', () => {
    const noCard = news({ source_id: null }, { platform: 'bluesky', author_handle: 'a' });
    expect(toView(noCard, NOW).model.link).toBeUndefined();
    const badUri = news(
      { source_id: null },
      {
        platform: 'bluesky',
        author_handle: 'a',
        embed: { kind: 'external', uri: 'nope', title: 'T' },
      },
    );
    expect(toView(badUri, NOW).model.link).toEqual({ host: 'nope', title: 'T' });
  });

  it('gives an outlet its Bluesky picture as the logo (spec 038)', () => {
    const view = toView(news({ source_avatar_url: 'https://cdn.bsky.app/t.jpg' }), NOW);
    expect(view.model.logo).toEqual({ name: 'Chicago Tribune', src: 'https://cdn.bsky.app/t.jpg' });
  });
});

describe('toView newsletter pictures (spec 044)', () => {
  const letter = (featured: unknown): FeedEntry =>
    news(
      {
        id: 'l1',
        source_id: null,
        sender_id: 'n1',
        source_name: 'Money Stuff',
        source_kind: 'newsletter',
        featured_images: featured,
      } as unknown as Partial<FeedEntry>,
      { platform: 'newsletter', image_url: null },
    );
  const pic = (url: string | null, storage_path: string | null = null) => ({
    url,
    storage_path,
    width: 600,
    height: 300,
  });

  it('maps pictures with an address, and makes the first such letter the lead', () => {
    const entry = letter([
      pic('https://a.test/1.jpg'),
      pic(null, 'me/i/1'),
      pic('https://a.test/2.jpg'),
    ]);
    const lead = toView(entry, NOW, true).model;
    expect(lead.images).toEqual([
      { src: 'https://a.test/1.jpg', alt: '' },
      { src: 'https://a.test/2.jpg', alt: '' },
    ]);
    expect(lead.variant).toBe('lead');
    expect(toView(entry, NOW, false).model.variant).toBe('compact');
  });

  it('has no pictures and no lead without featured_images', () => {
    for (const featured of [null, undefined, [pic(null, 'me/i/1')]]) {
      const model = toView(letter(featured), NOW, true).model;
      expect(model.images).toBeUndefined();
      expect(model.variant).toBe('compact');
    }
  });
});

describe('day headings in ranked order (spec 093)', () => {
  it('groups by the ranking time, or today when that is later, and keeps the real time', () => {
    const lifted = toView(news({ feed_time: at(9, 20, 0), rank_time: at(10, 6, 0) }), NOW);
    expect(lifted.day).toBeNull();
    expect(lifted.model.time).toBe('Yesterday');
    expect(lifted.feedTime).toBe(at(9, 20, 0));
    const ahead = toView(news({ feed_time: at(10, 14, 0), rank_time: at(11, 1, 0) }), NOW);
    expect(ahead.day).toBeNull();
    const older = toView(news({ feed_time: at(8, 9, 0), rank_time: at(9, 3, 0) }), NOW);
    expect(older.day).toBe('Yesterday');
  });
});
