import type { FeedEntry } from '@news-reader/contracts';
import { DEMO_OUTLETS, DEMO_SENDERS, demoEntries } from './demoData';
import { PAGE_SIZE, type FeedApi, type Filter, type SourceCount } from './feedApi';

const newestFirst = (a: FeedEntry, b: FeedEntry) =>
  b.feed_time.localeCompare(a.feed_time) || b.id.localeCompare(a.id);

/** The feed held in memory, for development builds with no backend. */
export function demoFeedApi(
  now: Date = new Date(),
  hidden: ReadonlySet<string> = new Set(),
): FeedApi & { add(entry: FeedEntry): void } {
  const { entries, bodies } = demoEntries(now);
  const rows = entries.sort(newestFirst);
  const find = (id: string) => rows.find((r) => r.id === id);
  const setRead = (entry: FeedEntry, read: boolean) => {
    entry.is_read = read;
    entry.read_at = read ? new Date().toISOString() : null;
  };
  const isHidden = (entry: FeedEntry) => entry.source_id !== null && hidden.has(entry.source_id);
  const copy = (entry: FeedEntry): FeedEntry => ({ ...entry, hidden: isHidden(entry) });
  // The whole feed leaves out hidden outlets; one outlet's feed shows it anyway.
  const matches = (entry: FeedEntry, filter: Filter) =>
    filter.kind === 'all'
      ? !isHidden(entry)
      : filter.kind === 'source'
        ? entry.source_id === filter.id
        : entry.sender_id === filter.id;

  return {
    add(entry) {
      rows.push(entry);
      rows.sort(newestFirst);
    },
    async page(filter, after) {
      const shown = rows.filter(
        (r) =>
          matches(r, filter) &&
          (!after ||
            r.feed_time < after.feedTime ||
            (r.feed_time === after.feedTime && r.id < after.id)),
      );
      return { entries: shown.slice(0, PAGE_SIZE).map(copy), hasMore: shown.length > PAGE_SIZE };
    },
    async newSince(filter, feedTime) {
      return rows.filter((r) => matches(r, filter) && r.feed_time > feedTime).length;
    },
    async unreadCounts() {
      const unread = (key: (r: FeedEntry) => boolean) =>
        rows.filter((r) => key(r) && !r.is_read).length;
      const total = (key: (r: FeedEntry) => boolean) => rows.filter(key).length;
      const outlets: SourceCount[] = DEMO_OUTLETS.map((o) => ({
        key: `source:${o.id}`,
        filter: { kind: 'source', id: o.id },
        name: o.name,
        kind: 'outlet',
        unread: unread((r) => r.source_id === o.id),
        total: total((r) => r.source_id === o.id),
        hidden: hidden.has(o.id),
      }));
      const senders: SourceCount[] = DEMO_SENDERS.map((s) => ({
        key: `sender:${s.id}`,
        filter: { kind: 'sender', id: s.id },
        name: s.name,
        kind: 'newsletter',
        unread: unread((r) => r.sender_id === s.id),
        total: total((r) => r.sender_id === s.id),
        hidden: false,
      }));
      return [...outlets, ...senders];
    },
    async setRead(id, read) {
      const entry = find(id);
      if (entry) setRead(entry, read);
    },
    async markAllRead(upTo, filter) {
      const marked = rows.filter((r) => !r.is_read && r.feed_time <= upTo && matches(r, filter));
      marked.forEach((r) => setRead(r, true));
      return marked.map((r) => r.id);
    },
    async markUnread(ids) {
      rows.filter((r) => ids.includes(r.id)).forEach((r) => setRead(r, false));
    },
    async entry(id) {
      const entry = find(id);
      return entry ? copy(entry) : null;
    },
    async newsletterBody(id) {
      return bodies[id] ?? null;
    },
  };
}
