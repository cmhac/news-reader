import type { FeedEntry } from '@news-reader/contracts';
import type { SupabaseClient } from '@supabase/supabase-js';
import { byRank } from '../feed/order';
import { codesOf } from '../topics/shortTopics';

export const PAGE_SIZE = 30;
/** At most this many unread newsletters are pinned above the feed (spec 043 research R2). */
export const PINNED_LIMIT = 200;
/** How many ids go in one request, so its address stays short. */
const ID_CHUNK = 100;

/**
 * Which part of the feed is shown, kept in the URL as ?source=, ?sender= or ?topic=. A topic
 * narrows the whole feed in place (spec 113); it never changes the order. The whole feed and a
 * topic are articles, with their newsletters asked for separately as `letters` (spec 139).
 */
export type Filter =
  | { kind: 'all'; topic?: string; letters?: true }
  | { kind: 'source'; id: string }
  | { kind: 'sender'; id: string };

/** Only the newsletters of the whole feed or of a topic: the All newsletters feed (spec 139). */
export const onlyLetters = (filter: Filter): boolean =>
  filter.kind === 'all' && filter.letters === true;

/** The newsletters that go with a feed of articles, or null for any other feed (spec 139). */
export const lettersOf = (filter: Filter): Filter | null =>
  filter.kind === 'all' && !filter.letters ? { ...filter, letters: true } : null;

/** The topic the whole feed is narrowed to, if any (spec 113). */
export const topicOf = (filter: Filter): string | null =>
  filter.kind === 'all' ? (filter.topic ?? null) : null;

/** Where the next page starts: after this ranking time and id (spec 093). */
export interface Cursor {
  rankTime: string;
  id: string;
}

/** Where the next Saved page starts: after this saved time and id (spec 100). */
export interface SavedCursor {
  savedAt: string;
  id: string;
}

/** Spec 043: hidden items are left out unless the reader turned on Show hidden items. */
export interface ViewOptions {
  showHidden?: boolean;
  /** Spec 084: a smaller page, such as an outlet's 2 newest stories on Discover. */
  limit?: number;
}

export interface FeedPage {
  entries: FeedEntry[];
  hasMore: boolean;
}

/** One row of the source filter and the Sources screen. */
export interface SourceCount {
  /** `source:<id>`, `sender:<id>` or `bluesky:<name>`. */
  key: string;
  filter: Filter;
  name: string;
  kind: FeedEntry['source_kind'];
  unread: number;
  /** Items from this source in the reader's feed, read or not (0 for an outlet with none yet). */
  total: number;
  /** The reader hid this outlet from the whole feed (always false for senders). */
  hidden: boolean;
  /** The outlet's Bluesky profile picture (spec 038); null for senders and outlets without one. */
  avatar: string | null;
}

/** Something trending on Bluesky that several outlets cover (spec 141). */
export interface LiveTrend {
  id: string;
  name: string;
  topics: string[];
  outlets: number;
  /** Its newest article's ranking time: its place in a section. */
  newest: string;
  /** Its articles in the order a card lists them, without the ones the reader hid. */
  items: string[];
  /** The first few in full. `hidden` says the reader doesn't follow the outlet. */
  entries: FeedEntry[];
}

/** One trend with every article in full. */
export interface TrendPage {
  id: string;
  name: string;
  entries: FeedEntry[];
}

/** Everything the feed screens read or change. The Supabase and demo backends both implement it. */
export interface FeedApi {
  page(filter: Filter, after?: Cursor, options?: ViewOptions): Promise<FeedPage>;
  /** Unread, not hidden newsletters to pin above the feed, in ranked order; none in an outlet's view. */
  pinned(filter: Filter): Promise<FeedEntry[]>;
  /** Hides one item from the reader's feed, or shows it again (spec 043). */
  setHidden(id: string, hidden: boolean): Promise<void>;
  unreadCounts(): Promise<SourceCount[]>;
  setRead(id: string, read: boolean): Promise<void>;
  /** The reader got into this newsletter (spec 128): while unread it stays pinned and counted. */
  setStarted(id: string): Promise<void>;
  /** What is trending, newest first (spec 141). */
  trends(): Promise<LiveTrend[]>;
  /** One trend's articles, or null when there is no such trend. */
  trend(id: string): Promise<TrendPage | null>;
  /** Marks every unread entry up to the time read and returns the ids it marked. */
  entry(id: string): Promise<FeedEntry | null>;
  /** The stored newsletter HTML (not yet sanitised), or null when it is gone. */
  newsletterBody(id: string): Promise<string | null>;
  /** Saves one of the reader's newsletters for later, or unsaves it (spec 100). Unsaving one kept
   * from a sender the reader no longer follows deletes it (the database rule). */
  setSaved(id: string, saved: boolean): Promise<void>;
  /** The reader's saved newsletters, latest saved first, followed senders or not (spec 100). */
  savedPage(after?: SavedCursor): Promise<FeedPage>;
  /** One saved newsletter, or null when it is not saved (or gone). */
  savedEntry(id: string): Promise<FeedEntry | null>;
  /** How many of a sender's newsletters the reader saved (the stop-following note). */
  savedCount(senderId: string): Promise<number>;
}

export const filterKey = (filter: Filter): string => {
  if (filter.kind !== 'all') return `${filter.kind}:${filter.id}`;
  const all = filter.topic ? `topic:${filter.topic}` : 'all';
  return filter.letters ? `letters:${all}` : all;
};

/** The value of ?show= for the All newsletters feed. */
const SHOW_LETTERS = 'newsletters';

export const filterFromSearch = (search: string): Filter => {
  const params = new URLSearchParams(search);
  const source = params.get('source');
  if (source) return { kind: 'source', id: source };
  const sender = params.get('sender');
  if (sender) return { kind: 'sender', id: sender };
  const topic = params.get('topic');
  return {
    kind: 'all',
    ...(topic ? { topic } : {}),
    ...(params.get('show') === SHOW_LETTERS ? { letters: true as const } : {}),
  };
};

export const filterToSearch = (filter: Filter): string => {
  if (filter.kind !== 'all') return `?${filter.kind}=${encodeURIComponent(filter.id)}`;
  const parts = [
    ...(filter.letters ? [`show=${SHOW_LETTERS}`] : []),
    ...(filter.topic ? [`topic=${encodeURIComponent(filter.topic)}`] : []),
  ];
  return parts.length > 0 ? `?${parts.join('&')}` : '';
};

/**
 * Spec 113: the unfiltered main feed folds the same story from several outlets under its newest
 * card; a folded card shows only inside the fold. Outlet, sender and topic views show every card.
 */
export const folds = (filter: Filter): boolean =>
  filter.kind === 'all' && !filter.topic && !filter.letters;

export const countKey = (row: {
  source_id: string | null;
  sender_id: string | null;
  source_name: string;
}): { key: string; filter: Filter } => {
  if (row.source_id) {
    return { key: `source:${row.source_id}`, filter: { kind: 'source', id: row.source_id } };
  }
  if (row.sender_id) {
    return { key: `sender:${row.sender_id}`, filter: { kind: 'sender', id: row.sender_id } };
  }
  return { key: `bluesky:${row.source_name}`, filter: { kind: 'all' } };
};

/** A failed request. `offline` is true when the network, not the server, failed. */
export class FeedError extends Error {
  constructor(
    message: string,
    readonly offline: boolean,
  ) {
    super(message);
  }
}

const isNetwork = (message: string) => /fetch|network|load failed/i.test(message);

export function check<T>(result: { data: T; error: { message: string } | null }): T {
  if (result.error) throw new FeedError(result.error.message, isNetwork(result.error.message));
  return result.data;
}

interface CountRow {
  source_id: string | null;
  sender_id: string | null;
  source_name: string;
  source_kind: FeedEntry['source_kind'];
  unread: number;
  total: number;
  hidden?: boolean;
  avatar_url?: string | null;
}

const toThrow = (error: unknown): never => {
  const message = error instanceof Error ? error.message : String(error);
  throw error instanceof FeedError ? error : new FeedError(message, isNetwork(message));
};

/** Runs one request and turns any failure into a FeedError (offline when the network failed). */
export const run = async <T>(work: () => Promise<T>): Promise<T> => {
  try {
    return await work();
  } catch (error) {
    return toThrow(error);
  }
};

interface TrendRow {
  id: string;
  name: string;
  topics: string[] | null;
  outlets: number;
  newest: string;
  item_ids: string[];
  entries: FeedEntry[] | null;
}

const PICTURES_BUCKET = 'newsletter-images';
const SIGNED_SECONDS = 60 * 60;

/**
 * Featured pictures kept as email attachments (spec 044) get a signed address, one request per
 * page. A picture that cannot be signed is left out; remote pictures are untouched.
 */
async function signPictures(client: SupabaseClient, entries: FeedEntry[]): Promise<FeedEntry[]> {
  const paths = [
    ...new Set(
      entries.flatMap((entry) =>
        (entry.featured_images ?? []).flatMap((p) => (p.storage_path ? [p.storage_path] : [])),
      ),
    ),
  ];
  if (!paths.length) return entries;
  const signed = new Map<string, string>();
  try {
    const { data } = await client.storage
      .from(PICTURES_BUCKET)
      .createSignedUrls(paths, SIGNED_SECONDS);
    for (const row of data ?? []) {
      if (row.path && row.signedUrl && !row.error) signed.set(row.path, row.signedUrl);
    }
  } catch {
    // Signing failed: the feed still loads, without those pictures.
  }
  return entries.map((entry) => {
    if (!entry.featured_images?.some((p) => p.storage_path)) return entry;
    const pictures = entry.featured_images.flatMap((p) => {
      if (!p.storage_path) return [p];
      const url = signed.get(p.storage_path);
      return url ? [{ ...p, url }] : [];
    });
    const kept = (pictures.length ? pictures : null) as FeedEntry['featured_images'];
    return { ...entry, featured_images: kept };
  });
}

/** The feed against Supabase (PostgREST). Row-level security decides what the reader sees. */
export function supabaseFeedApi(client: SupabaseClient): FeedApi {
  const where = (filter: Filter): Record<string, string | boolean> => {
    if (filter.kind === 'source') return { source_id: filter.id };
    if (filter.kind === 'sender') return { sender_id: filter.id };
    // The whole feed leaves out outlets the reader hid; one outlet's feed shows it anyway.
    return folds(filter) ? { hidden: false, story_folded: false } : { hidden: false };
  };
  const match = (filter: Filter, options: Pick<ViewOptions, 'showHidden'> = {}) =>
    options.showHidden ? where(filter) : { ...where(filter), item_hidden: false };
  /** A page is articles or newsletters, never both (spec 139). One source's feed is all of it. */
  const ofKind = <
    Q extends {
      eq: (column: string, value: string) => Q;
      neq: (column: string, value: string) => Q;
    },
  >(
    query: Q,
    filter: Filter,
  ): Q => {
    if (filter.kind !== 'all') return query;
    return filter.letters
      ? query.eq('source_kind', 'newsletter')
      : query.neq('source_kind', 'newsletter');
  };
  /** Narrows a query to the filter's topic (spec 113): items with any of its codes. */
  const narrow = <Q extends { overlaps: (column: string, value: string[]) => Q }>(
    query: Q,
    filter: Filter,
  ): Q => {
    const topic = topicOf(filter);
    return topic ? query.overlaps('topics', [...codesOf(topic)]) : query;
  };
  const owner = async () => {
    const { data } = await client.auth.getSession();
    const id = data.session?.user.id;
    if (!id) throw new FeedError('Not signed in', false);
    return id;
  };

  return {
    page: (filter, after, options) =>
      run(async () => {
        const size = options?.limit ?? PAGE_SIZE;
        let query = ofKind(
          narrow(client.from('feed_items').select('*').match(match(filter, options)), filter),
          filter,
        );
        if (after) {
          query = query.or(
            `rank_time.lt."${after.rankTime}",and(rank_time.eq."${after.rankTime}",id.lt.${after.id})`,
          );
        }
        // Ranked order (spec 093): feed time plus a credit for sources that post rarely.
        const rows = check(
          await query
            .order('rank_time', { ascending: false })
            .order('id', { ascending: false })
            .limit(size + 1),
        ) as FeedEntry[];
        const entries = await signPictures(client, rows.slice(0, size));
        return { entries, hasMore: rows.length > size };
      }),
    unreadCounts: () =>
      run(async () => {
        const rows = check(await client.rpc('feed_unread_counts')) as CountRow[];
        return rows.map((row) => ({
          ...countKey(row),
          name: row.source_name,
          kind: row.source_kind,
          unread: Number(row.unread),
          total: Number(row.total),
          hidden: row.hidden === true,
          avatar: row.avatar_url ?? null,
        }));
      }),
    pinned: (filter) =>
      run(async () => {
        if (filter.kind === 'source') return [];
        // The database decides which are pinned (spec 128), by the rule the unread counts use too.
        const ids = check(await client.rpc('pinned_newsletter_ids')) as string[];
        const letters: Record<string, string | boolean> = { is_read: false, item_hidden: false };
        if (filter.kind === 'sender') letters.sender_id = filter.id;
        const rows: FeedEntry[] = [];
        for (let i = 0; i < ids.length; i += ID_CHUNK) {
          rows.push(
            ...(check(
              await narrow(client.from('feed_items').select('*'), filter)
                .match(letters)
                .in('id', ids.slice(i, i + ID_CHUNK)),
            ) as FeedEntry[]),
          );
        }
        // Shown in ranked order (spec 093). Sorted here, not by the server: ordering newsletters
        // by rank_time made the database walk every news item's ranking (seconds on 100,000).
        const shown = rows.sort(byRank);
        // Pinned letters show their featured pictures too (spec 044), stored ones signed.
        return signPictures(client, shown);
      }),
    setHidden: (id, hidden) =>
      run(async () => {
        if (hidden) {
          check(
            await client
              .from('reader_hidden_items')
              .upsert(
                { owner_id: await owner(), item_id: id },
                { onConflict: 'owner_id,item_id', ignoreDuplicates: true },
              ),
          );
        } else {
          check(await client.from('reader_hidden_items').delete().eq('item_id', id));
        }
      }),
    setRead: (id, read) =>
      run(async () => {
        if (read) {
          check(
            await client
              .from('reader_item_state')
              .upsert(
                { owner_id: await owner(), item_id: id },
                { onConflict: 'owner_id,item_id', ignoreDuplicates: true },
              ),
          );
        } else {
          check(await client.from('reader_item_state').delete().eq('item_id', id));
        }
      }),
    setStarted: (id) =>
      run(async () => {
        check(
          await client
            .from('reader_started_items')
            .upsert(
              { owner_id: await owner(), item_id: id },
              { onConflict: 'owner_id,item_id', ignoreDuplicates: true },
            ),
        );
      }),
    trends: () =>
      run(async () => {
        const rows = check(await client.rpc('feed_trends')) as TrendRow[];
        return rows.map(({ id, name, topics, outlets, newest, item_ids, entries }) => ({
          id,
          name,
          topics: topics ?? [],
          outlets,
          newest,
          items: item_ids,
          entries: entries ?? [],
        }));
      }),
    trend: (id) =>
      run(async () => {
        const rows = check(await client.rpc('trend_entries', { p_trend: id })) as TrendPage[];
        return rows[0] ?? null;
      }),
    entry: (id) =>
      run(async () => {
        const rows = check(await client.from('feed_items').select('*').eq('id', id)) as FeedEntry[];
        return (await signPictures(client, rows))[0] ?? null;
      }),
    setSaved: (id, saved) =>
      run(async () => {
        if (saved) {
          check(
            await client
              .from('reader_saved_items')
              .upsert(
                { owner_id: await owner(), item_id: id },
                { onConflict: 'owner_id,item_id', ignoreDuplicates: true },
              ),
          );
        } else {
          check(await client.from('reader_saved_items').delete().eq('item_id', id));
        }
      }),
    savedPage: (after) =>
      run(async () => {
        let query = client.from('saved_items').select('*');
        if (after) {
          query = query.or(
            `saved_at.lt."${after.savedAt}",and(saved_at.eq."${after.savedAt}",id.lt.${after.id})`,
          );
        }
        const rows = check(
          await query
            .order('saved_at', { ascending: false })
            .order('id', { ascending: false })
            .limit(PAGE_SIZE + 1),
        ) as FeedEntry[];
        const entries = await signPictures(client, rows.slice(0, PAGE_SIZE));
        return { entries, hasMore: rows.length > PAGE_SIZE };
      }),
    savedEntry: (id) =>
      run(async () => {
        const rows = check(
          await client.from('saved_items').select('*').eq('id', id),
        ) as FeedEntry[];
        return rows[0] ?? null;
      }),
    savedCount: (senderId) =>
      run(async () => {
        const result = await client
          .from('saved_items')
          .select('id', { count: 'exact', head: true })
          .eq('sender_id', senderId);
        check(result);
        return result.count ?? 0;
      }),
    newsletterBody: (id) =>
      run(async () => {
        const rows = check(
          await client.from('newsletter_bodies').select('html').eq('item_id', id),
        ) as { html: string }[];
        return rows[0]?.html ?? null;
      }),
  };
}
