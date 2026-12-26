import type { FeedEntry } from '@news-reader/contracts';
import { codesOf } from './shortTopics';

type Labelled = Pick<FeedEntry, 'topics' | 'story_others'>;

/** The entry's topic and facet codes (none before the worker has labelled it). */
export function topicsOf(entry: Pick<Labelled, 'topics'>): string[] {
  return entry.topics ?? [];
}

/** Whether the entry is in `topic`; every entry matches when no topic is picked. */
export function inTopic(
  entry: Pick<Labelled, 'topics'>,
  topic: string | null | undefined,
): boolean {
  return !topic || codesOf(topic).some((code) => topicsOf(entry).includes(code));
}

/** How many other outlets' cards the reader can see in the entry's story group. */
export function othersOf(entry: Pick<Labelled, 'story_others'>): number {
  return entry.story_others ?? 0;
}
