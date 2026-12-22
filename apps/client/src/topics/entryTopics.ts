import type { FeedEntry } from '@news-reader/contracts';

type Labelled = Pick<FeedEntry, 'topics' | 'story_others'>;

/** The entry's topic and facet codes (none before the worker has labelled it). */
export function topicsOf(entry: Pick<Labelled, 'topics'>): string[] {
  return entry.topics ?? [];
}

/** Whether the entry carries `code`; every entry matches when no topic is picked. */
export function inTopic(entry: Pick<Labelled, 'topics'>, code: string | null | undefined): boolean {
  return !code || topicsOf(entry).includes(code);
}

/** How many other outlets' cards the reader can see in the entry's story group. */
export function othersOf(entry: Pick<Labelled, 'story_others'>): number {
  return entry.story_others ?? 0;
}
