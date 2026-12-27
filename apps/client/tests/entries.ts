import type { FeedEntry } from '@news-reader/contracts';

export const AT = Date.parse('2026-12-27T18:00:00Z');

/** A news item posted `hours` before AT, for the layout tests. */
export function story(id: string, hours: number, topics: string[] = [], image = true): FeedEntry {
  const time = new Date(AT - hours * 3_600_000).toISOString();
  return {
    id,
    feed_time: time,
    is_read: false,
    read_at: null,
    source_id: 'outlet',
    sender_id: null,
    source_name: 'The Harbor Post',
    source_kind: 'outlet',
    hidden: false,
    item: {
      id,
      platform: 'news',
      external_id: id,
      url: `https://example.com/${id}`,
      title: `Story ${id}`,
      description: null,
      image_url: image ? 'https://example.com/a.png' : null,
      first_seen_at: time,
      feed_time: time,
      source_id: 'outlet',
    },
    topics,
    story_group_id: null,
    story_others: 0,
    story_folded: false,
  } as FeedEntry;
}

/** A newsletter that came `hours` before AT. It has no picture. */
export function letter(id: string, hours: number, topics: string[] = []): FeedEntry {
  const base = story(id, hours, topics);
  return {
    ...base,
    source_id: null,
    sender_id: 'sender',
    source_name: 'Model Notes',
    source_kind: 'newsletter',
    item: {
      id,
      platform: 'newsletter',
      external_id: id,
      url: `https://mail.example.com/${id}`,
      title: `Letter ${id}`,
      description: null,
      first_seen_at: base.feed_time,
      feed_time: base.feed_time,
      owner_id: 'reader',
      sender_id: 'sender',
    },
  } as FeedEntry;
}
