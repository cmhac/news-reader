import { useCallback, useEffect, useRef, useState } from 'react';
import type { FeedEntry } from '@news-reader/contracts';
import { folds, type FeedApi, type Filter, type SourceCount } from '../data/feedApi';
import type { BarPick } from '../data/topicsApi';
import type { FeedMemory } from '../feed/feedMemory';
import type { Feed } from '../feed/useFeed';
import { composeBar } from '../topics/composeBar';
import type { TopicBarStore } from '../topics/topicBarStore';
import type { TopicBarState } from '../topics/useTopicBar';
import { layOut, moveItem, quietTopics, type Layout, type LayoutInput } from './layout';
import { isLetter } from './groups';

/** Enough of a topic's newest articles to find a few among folded cards. */
const OLDER_PAGE = 20;
/** The feed is shown as one list when the topics take longer than this. */
export const TOPICS_WAIT_MS = 5000;

/** A layout and what it was worked out from. */
export interface Made {
  /** A new number each time the sections are worked out. */
  id: number;
  /** Null when the topics couldn't be loaded: the feed is then one list. */
  layout: Layout | null;
  /** Which opening of the feed it is for, which load its rows came from, and the outlets followed. */
  openings: number;
  load: number;
  outlets: string;
}

export interface FeedLayout {
  /** False until the feed can be drawn. */
  ready: boolean;
  layout: Layout | null;
  /** Checks for new items, then works the sections out again. */
  refresh: () => Promise<void>;
  /** Which working-out this is; null before the first. */
  id: number | null;
  /** The reader moved this item to another topic. Returns what puts it back. */
  moved: (entry: FeedEntry) => () => void;
}

/** Numbers the layouts, so a place in one is never used in another. */
let mades = 0;

const followedOutlets = (counts: readonly SourceCount[]): string =>
  counts
    .filter((c) => c.kind === 'outlet' && !c.hidden)
    .map((c) => c.key)
    .sort()
    .join(' ');

export interface FeedLayoutOptions {
  api: FeedApi;
  store: TopicBarStore;
  filter: Filter;
  feed: Feed;
  /** Null while the reader's topics are loading. */
  bar: TopicBarState | null;
  memory: FeedMemory;
}

/**
 * The main feed's sections (spec 137 FR-020). They are worked out when the feed is opened,
 * refreshed or gets other outlets, and stay as they are at any other time.
 */
export function useFeedLayout(options: FeedLayoutOptions): FeedLayout {
  const { store, filter, feed, bar, memory } = options;
  const [made, setMade] = useState<Made | null>(memory.made);
  const now = useRef(options);
  now.current = options;
  const run = useRef(0);
  /** Grows when the sections should be worked out from rows that are only now on their way in. */
  const [asked, setAsked] = useState(0);

  /**
   * Asks what is trending, beside the feed itself. The feed never waits for the answer (spec 141
   * SC-006): one that comes after the sections are made is for the next time.
   */
  const askTrends = useCallback(() => {
    const { api, memory: held } = now.current;
    api.trends().then(
      (trends) => {
        held.trends = trends;
      },
      () => {
        held.trends = [];
      },
    );
  }, []);

  const make = useCallback(async (tooLate = false) => {
    run.current += 1;
    const mine = run.current;
    const { api } = now.current;
    if (!folds(now.current.filter) || now.current.feed.status !== 'ready') return;
    const { bar } = now.current;
    const late = tooLate || bar === null;
    const { openings, ...store } = now.current.store.snapshot();
    // Both are here once there is a bar.
    const picks = store.picks as readonly BarPick[];
    const followed = store.followed as readonly string[];
    const input = (): LayoutInput => {
      const { entries } = now.current.feed;
      const tabs = composeBar(followed, picks).map((t) => ({
        ...t,
        followed: followed.includes(t.topic),
      }));
      return {
        at: Date.now(),
        entries: entries.filter((e) => !isLetter(e)),
        topics: tabs,
      };
    };
    let layout: Layout | null = null;
    if (!late && !bar.failed) {
      const from = input();
      const older = new Map(
        await Promise.all(
          quietTopics(from).map(async (topic) => {
            const page = await api
              .page({ kind: 'all', topic }, undefined, { limit: OLDER_PAGE })
              .catch(() => ({ entries: [] as FeedEntry[] }));
            const stories = page.entries.filter((e) => e.story_folded !== true);
            return [topic, stories] as const;
          }),
        ),
      );
      if (mine !== run.current) return;
      const { trends } = now.current.memory;
      layout = layOut({ ...from, older, trends });
      const cards = new Set(layout.trends.map((t) => t.id));
      now.current.feed.hold(trends.filter((t) => cards.has(t.id)).flatMap((t) => t.entries));
      const shown = new Set(layout.sections.flatMap((s) => s.items));
      now.current.feed.add([...older.values()].flat().filter((e) => shown.has(e.id)));
    }
    const { load, counts } = now.current.feed;
    mades += 1;
    const next = {
      id: mades,
      layout,
      openings: openings + Number(late),
      load,
      outlets: followedOutlets(counts),
    };
    now.current.memory.made = next;
    setMade(next);
  }, []);

  const main = folds(filter) && feed.status === 'ready';
  const outlets = followedOutlets(feed.counts);
  const { openings, opened, opening } = store.snapshot();
  const settled = bar !== null && opened && !opening;
  const usable = made !== null && made.load === feed.load && made.outlets === outlets;
  const reopened = usable && made.openings !== openings;

  const wanted = folds(filter) && !(usable && !reopened);
  useEffect(() => {
    if (wanted) askTrends();
  }, [wanted, askTrends]);

  useEffect(() => {
    if (!main || !settled || (usable && !reopened)) return;
    let live = true;
    // Back after a while: what was on screen stays until the new items are here.
    if (reopened) void now.current.feed.check().then(() => live && setAsked((n) => n + 1));
    else void make();
    return () => {
      live = false;
      run.current += 1;
    };
  }, [main, settled, usable, reopened, openings, feed.load, outlets, make]);

  useEffect(() => {
    if (asked > 0) void make();
  }, [asked, make]);

  // The topics are taking too long. When they do come they wait for the next opening, so nothing
  // moves under the reader.
  const waiting = main && !settled && !usable;
  useEffect(() => {
    if (!waiting) return;
    const timer = window.setTimeout(() => void make(true), TOPICS_WAIT_MS);
    return () => window.clearTimeout(timer);
  }, [waiting, make]);

  const refresh = useCallback(async () => {
    askTrends();
    await now.current.feed.refresh();
    // Asks for the topics again only when there are none.
    await now.current.store.open();
    setAsked((n) => n + 1);
  }, [askTrends]);

  const moved = useCallback((entry: FeedEntry) => {
    const { memory: held } = now.current;
    const before = held.made;
    if (!before?.layout) return () => undefined;
    held.made = { ...before, layout: moveItem(before.layout, entry) };
    setMade(held.made);
    return () => {
      if (held.made?.id !== before.id) return;
      held.made = before;
      setMade(before);
    };
  }, []);

  return {
    ready: main && usable,
    layout: made?.layout ?? null,
    id: made?.id ?? null,
    refresh,
    moved,
  };
}
