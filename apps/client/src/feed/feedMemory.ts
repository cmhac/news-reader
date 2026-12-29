import type { FeedEntry } from '@news-reader/contracts';
import type { FeedApi, FeedPage, Filter, LiveTrend, SourceCount } from '../data/feedApi';
import type { Made } from '../sections/useFeedLayout';
import type { Place } from '../pages/feedPlace';

/** The main feed as it was when the reader last saw it. */
export interface HeldRows {
  /** Which load of the feed these rows came from. */
  load: number;
  showHidden: boolean;
  entries: FeedEntry[];
  pinned: FeedEntry[];
  cursor: FeedEntry | undefined;
  hasMore: boolean;
  /** What the pages are of, and where the newsletters beside them end (spec 139). */
  pages: Filter;
  letters: FeedPage;
  counts: SourceCount[];
  updatedAt: Date | null;
}

/**
 * The main feed while another screen is open (spec 137 FR-018, FR-020): its rows, its sections and
 * where the reader was, so coming back changes nothing. It is never stored on the device.
 */
export interface FeedMemory {
  rows: HeldRows | null;
  made: Made | null;
  /** How far down the list was, and what was on screen. `page` is the first row of an E-reader page. */
  place: { made: number; top: number; rows: Place[]; page: string } | null;
  /** The same for a topic left through its All newsletters row (spec 139). */
  topicPlace: { key: string; top: number; rows: Place[]; page: string } | null;
  /** What was trending when that was last asked, and the articles on trend cards (spec 141). */
  trends: readonly LiveTrend[];
  held: FeedEntry[];
}

const memories = new WeakMap<FeedApi, { who: string | null; memory: FeedMemory }>();

/** The one memory of this reader, for as long as the app runs. Another reader gets a new one. */
export function feedMemory(api: FeedApi, who: string | null): FeedMemory {
  const have = memories.get(api);
  if (have?.who === who) return have.memory;
  const memory: FeedMemory = {
    rows: null,
    made: null,
    place: null,
    topicPlace: null,
    trends: [],
    held: [],
  };
  memories.set(api, { who, memory });
  return memory;
}
