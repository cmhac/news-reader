import type { FeedEntry } from '@news-reader/contracts';
import { useRef } from 'react';

/**
 * The open newsletter's entry, kept after the list behind it drops it (spec 127): a read pinned
 * newsletter leaving its group, say, or one unsaved on the Saved page. The list's copy wins while
 * it has one.
 */
export function useHeldEntry(
  id: string | undefined,
  entry: FeedEntry | undefined,
): FeedEntry | undefined {
  const held = useRef<FeedEntry | undefined>(undefined);
  if (entry) held.current = entry;
  return held.current?.id === id ? held.current : undefined;
}
