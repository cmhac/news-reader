export interface FeedItem {
  id: string;
  title: string;
  source: string;
  publishedAt: string;
  url: string;
}

/** Seed data until the data contract lands. Newest first, never ranked. */
export const items: FeedItem[] = [
  {
    id: '1',
    title: 'Placeholder story one',
    source: 'Example Times',
    publishedAt: '2026-12-08T12:00:00Z',
    url: 'https://example.com/1',
  },
  {
    id: '2',
    title: 'Placeholder story two',
    source: 'Example Post',
    publishedAt: '2026-12-08T10:30:00Z',
    url: 'https://example.com/2',
  },
  {
    id: '3',
    title: 'Placeholder story three',
    source: 'Example Wire',
    publishedAt: '2026-12-07T22:15:00Z',
    url: 'https://example.com/3',
  },
];

export const newestFirst = (list: FeedItem[]): FeedItem[] =>
  [...list].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));

export const findItem = (id: string): FeedItem | undefined => items.find((i) => i.id === id);
