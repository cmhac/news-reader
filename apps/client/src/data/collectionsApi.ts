import type { FeedEntry } from '@news-reader/contracts';
import type { SupabaseClient } from '@supabase/supabase-js';
import { FeedError, PAGE_SIZE, check, run, type FeedApi, type FeedPage } from './feedApi';

/** The longest name a collection can have (spec 110 data-model.md reader_collections.name). */
export const NAME_MAX = 40;
/** The default collection: every saved item. Not stored; no named collection can use it. */
export const ALL_NAME = 'All';
/** The reading queue's name (spec 149). No new collection can use it. */
export const QUEUE_NAME = 'Queue';

/** One named collection, as the Saved list shows it. */
export interface CollectionSummary {
  id: string;
  name: string;
  count: number;
  /** The newest entry, for the row's picture; null when empty. */
  cover: FeedEntry | null;
  lastAddedAt: string;
}

/** All: how many items are saved, and the newest four for its picture grid. */
export interface SavedSummary {
  count: number;
  covers: FeedEntry[];
}

/** Where the next page of a collection starts: after this added time and id. */
export interface CollectionCursor {
  addedAt: string;
  id: string;
}

/** The reader already has a collection with this name (or chose "All" or "Queue"). */
export class CollectionNameTaken extends FeedError {
  constructor(readonly name: string) {
    super(`You already have a collection called ${name}`, false);
  }
}

/** Spec 110: the reader's named collections of saved items. All is the saved list itself. */
export interface CollectionsApi {
  /** Named collections, most recently added-to first. */
  list(): Promise<CollectionSummary[]>;
  /** All's row: the saved count and newest four. */
  savedSummary(): Promise<SavedSummary>;
  /** Makes an empty collection. The name is trimmed; a taken one throws CollectionNameTaken. */
  create(name: string): Promise<CollectionSummary>;
  rename(id: string, name: string): Promise<void>;
  /** Deletes the collection; its items stay saved. */
  remove(id: string): Promise<void>;
  /** One collection's items, latest added first. */
  page(id: string, after?: CollectionCursor): Promise<FeedPage>;
  /** The ids of the collections an item is in. */
  memberships(itemId: string): Promise<string[]>;
  /** Adds an item, saving it first when it is not saved. */
  add(id: string, itemId: string): Promise<void>;
  /** Adds several saved items at once (Add saved items). */
  addMany(id: string, itemIds: string[]): Promise<void>;
  /** Takes an item out of one collection; it stays saved. */
  take(id: string, itemId: string): Promise<void>;
}

/** A trimmed name, or the reason it cannot be used (spec 110 FR-002). */
export function checkName(
  raw: string,
  others: readonly { id: string; name: string }[],
  self?: string,
): { name: string; error: string | null } {
  const name = raw.trim();
  if (!name) return { name, error: 'Enter a name' };
  if (name.length > NAME_MAX) return { name, error: `Use ${NAME_MAX} characters or fewer` };
  const lower = name.toLowerCase();
  const queue = QUEUE_NAME.toLowerCase();
  if (
    lower === ALL_NAME.toLowerCase() ||
    // A collection that had the name before the queue did may keep it.
    (lower === queue && others.find((o) => o.id === self)?.name.toLowerCase() !== queue) ||
    others.some((o) => o.id !== self && o.name.toLowerCase() === lower)
  )
    return { name, error: new CollectionNameTaken(name).message };
  return { name, error: null };
}

interface SummaryRow {
  id: string;
  name: string;
  last_added_at: string;
  item_count: number | string;
  cover: FeedEntry | null;
}

const toSummary = (row: SummaryRow): CollectionSummary => ({
  id: row.id,
  name: row.name,
  count: Number(row.item_count),
  cover: row.cover,
  lastAddedAt: row.last_added_at,
});

/** A Supabase error code, for the unique-name rule. */
const taken = (result: { error: { code?: string } | null }, name: string) => {
  if (result.error?.code === '23505' || result.error?.code === '23514')
    throw new CollectionNameTaken(name);
};

/** Collections against Supabase (PostgREST). Row-level security keeps them the reader's own. */
export function supabaseCollectionsApi(client: SupabaseClient): CollectionsApi {
  const owner = async () => {
    const { data } = await client.auth.getSession();
    const id = data.session?.user.id;
    if (!id) throw new FeedError('Not signed in', false);
    return id;
  };
  return {
    list: () =>
      run(async () => {
        const rows = check(
          await client
            .from('collection_summaries')
            .select('id, name, last_added_at, item_count, cover')
            .order('last_added_at', { ascending: false })
            .order('id', { ascending: false }),
        ) as SummaryRow[];
        return rows.map(toSummary);
      }),
    savedSummary: () =>
      run(async () => {
        const result = await client
          .from('saved_items')
          .select('*', { count: 'exact' })
          .order('saved_at', { ascending: false })
          .order('id', { ascending: false })
          .limit(4);
        const covers = check(result) as FeedEntry[];
        return { count: result.count ?? covers.length, covers };
      }),
    create: (name) =>
      run(async () => {
        const trimmed = name.trim();
        const result = await client
          .from('reader_collections')
          .insert({ owner_id: await owner(), name: trimmed })
          .select('id, name, last_added_at');
        taken(result, trimmed);
        const [row] = check(result) as { id: string; name: string; last_added_at: string }[];
        if (!row) throw new FeedError('Couldn’t save. Try again.', false);
        return {
          id: row.id,
          name: row.name,
          count: 0,
          cover: null,
          lastAddedAt: row.last_added_at,
        };
      }),
    rename: (id, name) =>
      run(async () => {
        const trimmed = name.trim();
        const result = await client
          .from('reader_collections')
          .update({ name: trimmed })
          .eq('id', id);
        taken(result, trimmed);
        check(result);
      }),
    remove: (id) =>
      run(async () => {
        check(await client.from('reader_collections').delete().eq('id', id));
      }),
    page: (id, after) =>
      run(async () => {
        let query = client.from('collection_entries').select('*').eq('collection_id', id);
        if (after) {
          query = query.or(
            `added_at.lt."${after.addedAt}",and(added_at.eq."${after.addedAt}",id.lt.${after.id})`,
          );
        }
        const rows = check(
          await query
            .order('added_at', { ascending: false })
            .order('id', { ascending: false })
            .limit(PAGE_SIZE + 1),
        ) as FeedEntry[];
        return { entries: rows.slice(0, PAGE_SIZE), hasMore: rows.length > PAGE_SIZE };
      }),
    memberships: (itemId) =>
      run(async () => {
        const rows = check(
          await client
            .from('reader_collection_items')
            .select('collection_id')
            .eq('item_id', itemId),
        ) as { collection_id: string }[];
        return rows.map((r) => r.collection_id);
      }),
    add: (id, itemId) =>
      run(async () => {
        check(await client.rpc('add_to_collection', { p_collection: id, p_item: itemId }));
      }),
    addMany: (id, itemIds) =>
      run(async () => {
        if (!itemIds.length) return;
        const me = await owner();
        check(
          await client.from('reader_collection_items').upsert(
            itemIds.map((item_id) => ({ collection_id: id, owner_id: me, item_id })),
            { onConflict: 'collection_id,item_id', ignoreDuplicates: true },
          ),
        );
      }),
    take: (id, itemId) =>
      run(async () => {
        check(
          await client
            .from('reader_collection_items')
            .delete()
            .eq('collection_id', id)
            .eq('item_id', itemId),
        );
      }),
  };
}

/** Sample collections for the demo app: names and the saved items filed in each. */
export const DEMO_COLLECTIONS: readonly { id: string; name: string; items: readonly string[] }[] = [
  { id: 'demo-collection-1', name: 'Long reads', items: ['demo-letter-4', 'demo-letter-3'] },
  { id: 'demo-collection-2', name: 'Weekend', items: ['demo-letter-7'] },
];

type SavedFeed = Pick<FeedApi, 'savedPage' | 'savedEntry' | 'setSaved'>;

/**
 * Collections held in memory over the demo feed's saved list. Unsaving an item takes it out of
 * every collection, as the database's cascade does: the feed's setSaved is wrapped for that.
 */
export function demoCollectionsApi(
  feed: SavedFeed,
  now: () => Date = () => new Date(),
  seed: typeof DEMO_COLLECTIONS = DEMO_COLLECTIONS,
): CollectionsApi {
  interface Held {
    id: string;
    name: string;
    created: number;
    lastAdded: number;
    items: { id: string; at: number }[];
  }
  let tick = now().getTime() - 60 * 60_000;
  const stamp = () => {
    tick = Math.max(tick + 1, now().getTime());
    return tick;
  };
  const held: Held[] = seed.map((c, i) => {
    const base = now().getTime() - (i + 1) * 3 * 60 * 60_000;
    return {
      id: c.id,
      name: c.name,
      created: base,
      lastAdded: base,
      items: c.items.map((id, k) => ({ id, at: base - k * 60_000 })),
    };
  });
  let made = 0;
  const unsave = feed.setSaved.bind(feed);
  feed.setSaved = async (id, on) => {
    await unsave(id, on);
    if (!on) for (const c of held) c.items = c.items.filter((i) => i.id !== id);
  };
  const get = (id: string) => {
    const c = held.find((h) => h.id === id);
    if (!c) throw new FeedError('Unknown collection', false);
    return c;
  };
  /** A collection's items still saved, latest added first, as feed entries. */
  const entries = async (c: Held) => {
    const out: FeedEntry[] = [];
    for (const item of [...c.items].sort((a, b) => b.at - a.at)) {
      const entry = await feed.savedEntry(item.id);
      if (entry)
        out.push({ ...entry, collection_id: c.id, added_at: new Date(item.at).toISOString() });
      else c.items = c.items.filter((i) => i.id !== item.id);
    }
    return out;
  };
  const allSaved = async () => {
    const all: FeedEntry[] = [];
    let page = await feed.savedPage();
    all.push(...page.entries);
    while (page.hasMore) {
      const last = all[all.length - 1] as FeedEntry;
      page = await feed.savedPage({ savedAt: last.saved_at as string, id: last.id });
      all.push(...page.entries);
    }
    return all;
  };
  const summary = async (c: Held): Promise<CollectionSummary> => {
    const list = await entries(c);
    return {
      id: c.id,
      name: c.name,
      count: list.length,
      cover: list[0] ?? null,
      lastAddedAt: new Date(c.lastAdded).toISOString(),
    };
  };
  const nameFree = (name: string, self?: string) => {
    const { error } = checkName(name, held, self);
    if (error) throw new CollectionNameTaken(name.trim());
  };
  const file = (c: Held, itemId: string) => {
    if (c.items.some((i) => i.id === itemId)) return;
    const at = stamp();
    c.items.push({ id: itemId, at });
    c.lastAdded = at;
  };
  return {
    async list() {
      // Every stamp is distinct, so times alone give the order.
      const sorted = [...held].sort((a, b) => b.lastAdded - a.lastAdded);
      return Promise.all(sorted.map(summary));
    },
    async savedSummary() {
      const all = await allSaved();
      return { count: all.length, covers: all.slice(0, 4) };
    },
    async create(name) {
      nameFree(name);
      made += 1;
      const at = stamp();
      const c: Held = {
        id: `demo-collection-new-${made}`,
        name: name.trim(),
        created: at,
        lastAdded: at,
        items: [],
      };
      held.push(c);
      return summary(c);
    },
    async rename(id, name) {
      nameFree(name, id);
      get(id).name = name.trim();
    },
    async remove(id) {
      get(id);
      held.splice(
        held.findIndex((h) => h.id === id),
        1,
      );
    },
    async page(id, after) {
      const list = (await entries(get(id))).filter(
        (e) =>
          !after ||
          (e.added_at as string) < after.addedAt ||
          (e.added_at === after.addedAt && e.id < after.id),
      );
      return { entries: list.slice(0, PAGE_SIZE), hasMore: list.length > PAGE_SIZE };
    },
    async memberships(itemId) {
      const saved = await feed.savedEntry(itemId);
      if (!saved) return [];
      return held.filter((c) => c.items.some((i) => i.id === itemId)).map((c) => c.id);
    },
    async add(id, itemId) {
      const c = get(id);
      if (!(await feed.savedEntry(itemId))) await unsave(itemId, true);
      file(c, itemId);
    },
    async addMany(id, itemIds) {
      const c = get(id);
      for (const itemId of itemIds) if (await feed.savedEntry(itemId)) file(c, itemId);
    },
    async take(id, itemId) {
      const c = get(id);
      c.items = c.items.filter((i) => i.id !== itemId);
    },
  };
}
