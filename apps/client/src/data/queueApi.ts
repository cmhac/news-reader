import type { FeedEntry } from '@news-reader/contracts';
import type { SupabaseClient } from '@supabase/supabase-js';
import { FeedError, check, run, type FeedApi } from './feedApi';

/** Where an item was in the queue, to put it back there. */
export interface QueuePlace {
  place: number;
  queuedAt: string;
}

/** The reader's queue (spec 149): what to read next, in order. Reading or hiding removes an item. */
export interface QueueApi {
  /** Everything in the queue, next one first. */
  list(): Promise<FeedEntry[]>;
  /** Adds an item at the end, or at `at` (Undo). One that is there already stays as it is. */
  add(itemId: string, at?: QueuePlace): Promise<void>;
  remove(itemId: string): Promise<void>;
  /** Saves a new order. */
  reorder(itemIds: readonly string[]): Promise<void>;
}

/** The queue against Supabase (PostgREST). Row-level security keeps it the reader's own. */
export function supabaseQueueApi(client: SupabaseClient): QueueApi {
  return {
    list: () =>
      run(
        async () =>
          check(
            await client
              .from('queue_entries')
              .select('*')
              .order('queue_place')
              .order('queued_at')
              .order('id'),
          ) as FeedEntry[],
      ),
    add: (itemId, at) =>
      run(async () => {
        const { data } = await client.auth.getSession();
        const owner = data.session?.user.id;
        if (!owner) throw new FeedError('Not signed in', false);
        check(
          await client.from('reader_queue_items').upsert(
            {
              owner_id: owner,
              item_id: itemId,
              ...(at ? { place: at.place, added_at: at.queuedAt } : {}),
            },
            { onConflict: 'owner_id,item_id', ignoreDuplicates: true },
          ),
        );
      }),
    remove: (itemId) =>
      run(async () => {
        check(await client.from('reader_queue_items').delete().eq('item_id', itemId));
      }),
    reorder: (itemIds) =>
      run(async () => {
        check(await client.rpc('reorder_queue', { p_items: itemIds }));
      }),
  };
}

/** What is in the sample queue with `?demo=queue`: news and newsletters, next one first. */
export const DEMO_QUEUE: readonly string[] = [
  'demo-news-2',
  'demo-letter-1',
  'demo-news-6',
  'demo-letter-4',
  'demo-news-9',
];

type QueueFeed = Pick<FeedApi, 'entry' | 'savedEntry' | 'setRead' | 'setHidden'>;

/**
 * The queue held in memory over the sample feed. Reading or hiding an item takes it out, as the
 * database's triggers do: the feed's setRead and setHidden are wrapped for that.
 */
export function demoQueueApi(
  feed: QueueFeed,
  now: () => Date = () => new Date(),
  seed: readonly string[] = [],
): QueueApi {
  interface Held extends QueuePlace {
    id: string;
  }
  let held: Held[] = seed.map((id, i) => ({
    id,
    place: i + 1,
    queuedAt: new Date(now().getTime() - (seed.length - i) * 60_000).toISOString(),
  }));
  const drop = (id: string) => {
    held = held.filter((h) => h.id !== id);
  };
  const entryOf = async (id: string) => (await feed.entry(id)) ?? (await feed.savedEntry(id));
  const setRead = feed.setRead.bind(feed);
  feed.setRead = async (id, read) => {
    // Marking a read item read again changes nothing, so it stays.
    const looked = entryOf(id);
    await setRead(id, read);
    if (read && (await looked)?.is_read !== true) drop(id);
  };
  const setHidden = feed.setHidden.bind(feed);
  feed.setHidden = async (id, hidden) => {
    await setHidden(id, hidden);
    if (hidden) drop(id);
  };
  return {
    async list() {
      const out: FeedEntry[] = [];
      for (const h of [...held].sort((a, b) => a.place - b.place)) {
        const entry = await entryOf(h.id);
        // Its sender was stopped, so the item is gone.
        if (entry) out.push({ ...entry, queue_place: h.place, queued_at: h.queuedAt });
        else drop(h.id);
      }
      return out;
    },
    async add(id, at) {
      if (held.some((h) => h.id === id)) return;
      const end = Math.max(0, ...held.map((h) => h.place)) + 1;
      held.push({ id, ...(at ?? { place: end, queuedAt: now().toISOString() }) });
    },
    async remove(id) {
      drop(id);
    },
    async reorder(ids) {
      const place = new Map(ids.map((id, i) => [id, i]));
      const at = (h: Held) => place.get(h.id) ?? ids.length + h.place;
      held.sort((a, b) => at(a) - at(b));
      held = held.map((h, i) => ({ ...h, place: i + 1 }));
    },
  };
}
