import type { FeedEntry } from '@news-reader/contracts';
import {
  DEMO_LETTER_ANCHOR,
  DEMO_OUTLETS,
  DEMO_SAVED,
  DEMO_SENDERS,
  DEMO_STORY,
  DEMO_STORY_LETTER,
  DEMO_TOPICS,
  DEMO_TRENDS,
  demoEntries,
  demoTrendEntries,
} from './demoData';
import { demoPicks, demoTopicItems } from './demoTopics';
import { isFacet, TooManyTopics, type TopicNode, type TopicsApi } from './topicsApi';
import {
  PAGE_SIZE,
  PINNED_LIMIT,
  folds,
  onlyLetters,
  type FeedApi,
  type Filter,
  type SourceCount,
  type ViewOptions,
} from './feedApi';
import { byRank, newestPerSender, rankTime } from '../feed/order';
import { rankTimeOf, withRankTimes } from '../feed/rarity';
import { PREVIEW_LIMIT } from './sendersApi';
import type {
  GmailSenderMatch,
  NewsletterApi,
  Sender,
  SenderPreview,
  SenderStatus,
} from './sendersApi';
import { inTopic, topicsOf } from '../topics/entryTopics';

/** The feed held in memory, for development builds with no backend. */
export type DemoFeedApi = FeedApi & {
  add(entry: FeedEntry): void;
  /** Drops a rejected sender's newsletters, as the database rule does. */
  removeSender(id: string): void;
  /** Stored newsletters per sender. */
  letterCounts(): Record<string, number>;
  /** The reader's whole feed as shown, for the sample topic bar (spec 113). */
  shownRows(): FeedEntry[];
  /** Changes one stored entry (a sample Wrong topic or Not the same story). */
  patch(id: string, change: (entry: FeedEntry) => void): void;
};

export function demoFeedApi(
  now: Date = new Date(),
  hidden: ReadonlySet<string> = new Set(),
  trending = false,
): DemoFeedApi {
  const { entries, bodies } = demoEntries(now);
  // Ranked once from the sample items, as the database's backfill does (spec 093).
  const rows: FeedEntry[] = withRankTimes(entries).sort(byRank);
  /** Articles on trend cards from outlets the reader doesn't follow: never in the feed itself. */
  const trends = demoTrendEntries(now);
  const outside: FeedEntry[] = trending ? withRankTimes(trends.entries) : [];
  const find = (id: string) => rows.find((r) => r.id === id) ?? outside.find((r) => r.id === id);
  const setRead = (entry: FeedEntry, read: boolean) => {
    entry.is_read = read;
    entry.read_at = read ? new Date().toISOString() : null;
  };
  const isHidden = (entry: FeedEntry) =>
    outside.includes(entry) || (entry.source_id !== null && hidden.has(entry.source_id));
  // Items the reader hid one by one (spec 043).
  const hiddenItems = new Set<string>();
  // Newsletters the reader got into (spec 128).
  const started = new Set<string>();
  // Saved newsletters and when (spec 100), with the sample reader's.
  const saved = new Map<string, string>(
    DEMO_SAVED.map((s) => [s.id, new Date(now.getTime() - s.minutesAgo * 60_000).toISOString()]),
  );
  // Saved newsletters kept after the reader stopped following their sender: on Saved only.
  const kept: FeedEntry[] = [];
  const copy = (entry: FeedEntry, followed = true): FeedEntry => ({
    ...entry,
    hidden: isHidden(entry),
    item_hidden: hiddenItems.has(entry.id),
    featured_images: entry.featured_images ?? null,
    saved_at: saved.get(entry.id) ?? null,
    sender_followed: followed,
  });
  const savedRows = () =>
    [...rows.map((r) => copy(r)), ...kept.map((r) => copy(r, false))]
      .filter((r) => r.saved_at)
      .sort((a, b) =>
        a.saved_at === b.saved_at
          ? b.id.localeCompare(a.id)
          : (b.saved_at as string).localeCompare(a.saved_at as string),
      );
  /** Outlets the reader follows first, then the others, each newest first (spec 141). */
  const trendRows = (index: number) =>
    (trends.items[index] as string[])
      .map((id) => find(id) as FeedEntry)
      .filter((r) => !hiddenItems.has(r.id))
      .map((r) => copy(r))
      .sort((a, b) =>
        a.hidden === b.hidden
          ? b.feed_time.localeCompare(a.feed_time)
          : Number(a.hidden) - Number(b.hidden),
      );
  const visible = (entry: FeedEntry, options: ViewOptions = {}) =>
    options.showHidden === true || !hiddenItems.has(entry.id);
  // The whole feed leaves out hidden outlets; one outlet's feed shows it anyway.
  const matches = (entry: FeedEntry, filter: Filter) =>
    filter.kind === 'all'
      ? !isHidden(entry) &&
        (entry.source_kind === 'newsletter') === onlyLetters(filter) &&
        inTopic(entry, filter.topic) &&
        (!folds(filter) || entry.story_folded !== true)
      : filter.kind === 'source'
        ? entry.source_id === filter.id
        : entry.sender_id === filter.id;

  return {
    add(entry) {
      // Ranked when stored, from the items stored before it (spec 093).
      rows.push({ ...entry, rank_time: rankTimeOf(entry, [...rows, entry]) });
      rows.sort(byRank);
    },
    removeSender(id) {
      for (let i = rows.length - 1; i >= 0; i -= 1) {
        const row = rows[i] as FeedEntry;
        if (row.sender_id !== id) continue;
        rows.splice(i, 1);
        // Saved ones stay, on Saved only (spec 100, constitution VIII 4.1.0).
        if (saved.has(row.id)) kept.push(row);
        else delete bodies[row.id];
      }
    },
    shownRows() {
      return rows.filter((r) => !isHidden(r) && visible(r)).map((r) => copy(r));
    },
    patch(id, change) {
      const row = find(id);
      if (row) change(row);
    },
    letterCounts() {
      const counts: Record<string, number> = {};
      for (const r of rows) if (r.sender_id) counts[r.sender_id] = (counts[r.sender_id] ?? 0) + 1;
      return counts;
    },
    async page(filter, after, options) {
      const shown = rows.filter(
        (r) =>
          matches(r, filter) &&
          visible(r, options) &&
          (!after ||
            rankTime(r) < after.rankTime ||
            (rankTime(r) === after.rankTime && r.id < after.id)),
      );
      const size = options?.limit ?? PAGE_SIZE;
      return { entries: shown.slice(0, size).map((r) => copy(r)), hasMore: shown.length > size };
    },
    async pinned(filter) {
      if (filter.kind === 'source') return [];
      const letters = rows.filter(
        (r) =>
          r.source_kind === 'newsletter' &&
          visible(r) &&
          (filter.kind === 'all' ? inTopic(r, filter.topic) : r.sender_id === filter.id),
      );
      const top = newestPerSender(letters);
      return letters
        .filter((r) => !r.is_read && (top.has(r.id) || started.has(r.id)))
        .slice(0, PINNED_LIMIT)
        .map((r) => copy(r));
    },
    async setHidden(id, on) {
      if (on) hiddenItems.add(id);
      else hiddenItems.delete(id);
    },
    async unreadCounts() {
      // A newsletter counts only when the pinned group can hold it: in its sender's 2 newest
      // (spec 103) or started (spec 128).
      const top = newestPerSender(rows.filter((r) => r.source_kind === 'newsletter' && visible(r)));
      const unread = (key: (r: FeedEntry) => boolean) =>
        rows.filter(
          (r) =>
            key(r) &&
            !r.is_read &&
            visible(r) &&
            (r.source_kind !== 'newsletter' || top.has(r.id) || started.has(r.id)),
        ).length;
      const total = (key: (r: FeedEntry) => boolean) => rows.filter(key).length;
      const outlets: SourceCount[] = DEMO_OUTLETS.map((o) => ({
        key: `source:${o.id}`,
        filter: { kind: 'source', id: o.id },
        name: o.name,
        kind: 'outlet',
        unread: unread((r) => r.source_id === o.id),
        total: total((r) => r.source_id === o.id),
        hidden: hidden.has(o.id),
        avatar: o.logo,
      }));
      const senders: SourceCount[] = DEMO_SENDERS.map((s) => ({
        key: `sender:${s.id}`,
        filter: { kind: 'sender', id: s.id },
        name: s.name,
        kind: 'newsletter',
        unread: unread((r) => r.sender_id === s.id),
        total: total((r) => r.sender_id === s.id),
        hidden: false,
        avatar: null,
      }));
      return [...outlets, ...senders];
    },
    async setRead(id, read) {
      const entry = find(id);
      if (entry) setRead(entry, read);
    },
    async setStarted(id) {
      started.add(id);
    },
    async trends() {
      if (!trending) return [];
      return DEMO_TRENDS.map(({ id, name, topics }, index) => {
        const entries = trendRows(index);
        return {
          id,
          name,
          topics: [...topics],
          outlets: new Set(entries.map((e) => e.source_id)).size,
          newest: entries.map(rankTime).sort().at(-1) as string,
          items: entries.map((e) => e.id),
          entries: entries.slice(0, 6),
        };
      });
    },
    async trend(id) {
      const index = trending ? DEMO_TRENDS.findIndex((t) => t.id === id) : -1;
      const found = DEMO_TRENDS[index];
      return found ? { id, name: found.name, entries: trendRows(index) } : null;
    },
    async entry(id) {
      const entry = find(id);
      return entry ? copy(entry) : null;
    },
    async newsletterBody(id) {
      return bodies[id] ?? null;
    },
    async setSaved(id, on) {
      const row = find(id) ?? kept.find((r) => r.id === id);
      if (!row) throw new Error('Unknown item');
      if (on) {
        saved.set(id, new Date().toISOString());
        return;
      }
      saved.delete(id);
      // Unsaving a kept one deletes it: nothing else keeps it.
      const at = kept.indexOf(row);
      if (at >= 0) {
        kept.splice(at, 1);
        delete bodies[id];
      }
    },
    async savedPage(after) {
      const shown = savedRows().filter(
        (r) =>
          !after ||
          (r.saved_at as string) < after.savedAt ||
          (r.saved_at === after.savedAt && r.id < after.id),
      );
      return { entries: shown.slice(0, PAGE_SIZE), hasMore: shown.length > PAGE_SIZE };
    },
    async savedEntry(id) {
      return savedRows().find((r) => r.id === id) ?? null;
    },
    async savedCount(senderId) {
      return savedRows().filter((r) => r.sender_id === senderId).length;
    },
  };
}

const HOUR = 3_600_000;

/** Sample senders: waiting ones of every kind, the two approved feed senders, one rejected. */
export function demoSenders(now: Date): Sender[] {
  const at = (hours: number) => new Date(now.getTime() - hours * HOUR).toISOString();
  const waiting: [string, string | null, Sender['detected_as'], number][] = [
    ['casey@platformer-weekend.news', 'Platformer Weekend', 'substack', 2],
    ['newsletters@newsletters.pbs.org', 'PBS', 'address', 5],
    ['photo@mystore.cvs.com', 'CVS Photo', 'keyword', 26],
    ['news@5098814.mailchimpapp.com', 'Chicago Headline Club', 'other', 30],
    ['hello@toast-restaurants.com', 'The Royal', 'keyword', 50],
    ['team@sample.beehiiv.com', 'Sample Beehiiv Letter', 'beehiiv', 60],
    ['updates@render.com', null, 'keyword', 98],
    ['digest@city-council.example.org', 'City Council Digest', 'other', 120],
    ['fantasy@espnmail.com', 'ESPN Fantasy Games', 'other', 150],
    ['no-reply@photos.google.com', 'Google Photos', 'other', 200],
    ['info@bagel-authority.example.com', 'Chicago Bagel Authority', 'keyword', 230],
    ['farm@wombat-sanctuary.example.com.au', 'Hobby Farm & Sanctuary', 'address', 260],
  ];
  return [
    ...waiting.map(([address, display_name, detected_as, hours], i) => ({
      id: `demo-waiting-${i + 1}`,
      address,
      display_name,
      detected_as,
      status: 'pending' as const,
      first_seen_at: at(hours),
      decided_at: null,
    })),
    {
      id: DEMO_SENDERS[0].id,
      address: 'casey@platformer.news',
      display_name: DEMO_SENDERS[0].name,
      detected_as: 'substack',
      status: 'approved',
      first_seen_at: at(400),
      decided_at: at(300),
    },
    {
      id: DEMO_SENDERS[1].id,
      address: 'noreply@mail.bloombergview.com',
      display_name: DEMO_SENDERS[1].name,
      detected_as: 'other',
      status: 'approved',
      first_seen_at: at(500),
      decided_at: at(320),
    },
    {
      id: 'demo-rejected-1',
      address: 'deals@shop.example.com',
      display_name: 'Example Shop Deals',
      detected_as: 'keyword',
      status: 'rejected',
      first_seen_at: at(600),
      decided_at: at(340),
    },
  ];
}

const SAMPLE_PREVIEWS: [string, string][] = [
  [
    'Sample subject: the gifts our editors would buy again',
    'Sample first line of the email, cut to one line when it runs past the width of the panel.',
  ],
  [
    'Sample subject: a quieter space heater for small rooms',
    'Sample first line: we tested twelve heaters over three weeks to find the quietest one.',
  ],
  [
    'Sample subject: deals worth your time this weekend',
    'Sample first line: a short list of discounts we checked ourselves.',
  ],
  ['', 'Sample first line: an email that came with no subject at all.'],
  [
    'Sample subject: your kitchen tools, ranked by use',
    'Sample first line: the tools readers asked about most this year.',
  ],
];

/**
 * Sample previews for the waiting senders (spec 052): most have 5, PBS has 2 and
 * updates@render.com has none yet, so every state of the list shows in the demo.
 */
export function demoPreviews(now: Date): Record<string, SenderPreview[]> {
  const out: Record<string, SenderPreview[]> = {};
  for (const sender of demoSenders(now).filter((s) => s.status === 'pending')) {
    const count =
      sender.address === 'updates@render.com'
        ? 0
        : sender.address.endsWith('pbs.org')
          ? 2
          : PREVIEW_LIMIT;
    const seen = new Date(sender.first_seen_at).getTime();
    out[sender.id] = SAMPLE_PREVIEWS.slice(0, count).map(([subject, snippet], i) => ({
      id: `${sender.id}-preview-${i + 1}`,
      subject,
      snippet,
      received_at: new Date(seen - i * 26 * HOUR).toISOString(),
      message_id: `demo-${sender.id}-${i + 1}`,
    }));
  }
  return out;
}

/** Senders held in memory for development builds with no backend. Rejecting drops feed letters. */
export function demoNewsletterApi(
  now: Date = new Date(),
  feed: Pick<DemoFeedApi, 'removeSender' | 'letterCounts' | 'savedCount'> = demoFeedApi(now),
): NewsletterApi {
  const rows = demoSenders(now);
  const previews = demoPreviews(now);
  const find = (id: string) => rows.find((r) => r.id === id);
  const decide = (ids: string[], status: SenderStatus) => {
    for (const row of rows.filter((r) => ids.includes(r.id))) {
      if (status === 'rejected' && row.status !== 'rejected') feed.removeSender(row.id);
      row.status = status;
      row.decided_at = new Date().toISOString();
    }
  };
  return {
    async list() {
      return rows.map((r) => ({ ...r }));
    },
    async waitingCount() {
      return rows.filter((r) => r.status === 'pending').length;
    },
    async decide(ids, status) {
      decide(ids, status);
    },
    async rejectAllWaiting(ids) {
      const waiting = rows.filter((r) => ids.includes(r.id) && r.status === 'pending');
      decide(
        waiting.map((r) => r.id),
        'rejected',
      );
      return waiting.map((r) => r.id);
    },
    async storedCounts(ids) {
      const counts = feed.letterCounts();
      return Object.fromEntries(ids.map((id) => [id, counts[id] ?? 0]));
    },
    async savedCounts(ids) {
      return Object.fromEntries(
        await Promise.all(ids.map(async (id) => [id, await feed.savedCount(id)] as const)),
      );
    },
    async sender(id) {
      const row = find(id);
      return row ? { ...row } : null;
    },
    async previews(senderId) {
      const row = find(senderId);
      // Like the database: previews exist only while a sender is waiting.
      if (row?.status !== 'pending') return [];
      return (previews[senderId] ?? []).map((p) => ({ ...p }));
    },
    async firstPass() {
      // The sample reader connected Gmail long ago: its pass checked the newest emails.
      const at = new Date(now.getTime() - 9 * 86_400_000).toISOString();
      return {
        first_pass_started_at: at,
        first_pass_finished_at: at,
        first_pass_checked: 280,
        first_pass_senders: rows.length,
        first_pass_back_to: new Date(now.getTime() - 18 * 86_400_000).toISOString(),
      };
    },
    // Spec 095: a pretend Gmail with a few senders the sample reader doesn't have yet.
    searchGmail(term, known, signal) {
      return new Promise((resolve) => {
        const timer = setTimeout(() => {
          const text = term.trim().toLowerCase();
          const senders = demoGmailSenders(now).filter(
            (m) =>
              (m.address.includes(text) || (m.display_name ?? '').toLowerCase().includes(text)) &&
              !known(m.address, m.display_name),
          );
          resolve({ status: 'ok', senders });
        }, DEMO_SEARCH_MS);
        signal.addEventListener('abort', () => {
          clearTimeout(timer);
          resolve({ status: 'failed' });
        });
      });
    },
    async add(match) {
      const key = (name: string | null) => (name ?? '').trim().toLowerCase();
      const at = new Date().toISOString();
      const row = rows.find(
        (r) => r.address === match.address && key(r.display_name) === key(match.display_name),
      );
      if (row) {
        row.status = 'approved';
        row.decided_at = at;
        return { ...row };
      }
      const added: Sender = {
        id: `demo-added-${rows.length + 1}`,
        address: match.address,
        display_name: match.display_name,
        detected_as: 'other',
        status: 'approved',
        first_seen_at: at,
        decided_at: at,
      };
      rows.push(added);
      return { ...added };
    },
    async undoAdd(id) {
      const at = rows.findIndex((r) => r.id === id && r.id.startsWith('demo-added-'));
      if (at >= 0) rows.splice(at, 1);
      return at >= 0;
    },
    // Spec 089: the sample app pretends to fetch the sender's recent letters for a moment.
    fetchOnApprove(sender, signal, onStored) {
      const stored = (previews[sender.id] ?? []).length;
      return new Promise((resolve) => {
        const timer = setTimeout(() => {
          if (stored > 0) onStored(stored);
          resolve({ state: 'done', reason: null, checked: stored, stored });
        }, DEMO_FETCH_MS);
        signal.addEventListener('abort', () => {
          clearTimeout(timer);
          resolve({ state: 'stopped', reason: 'undone', checked: 0, stored: 0 });
        });
      });
    },
  };
}

/** How long the sample app's pretend Gmail search takes. */
export const DEMO_SEARCH_MS = 600;

/** Sample senders in the sample reader's Gmail that the app did not suggest (spec 095). */
export function demoGmailSenders(now: Date): GmailSenderMatch[] {
  const at = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString();
  return [
    {
      address: 'am@heatmap.news',
      display_name: 'Heatmap AM',
      newest_at: at(0),
      subjects: [
        'Sample subject: the morning’s climate news',
        'Sample subject: a new grid record',
        'Sample subject: what changed overnight',
      ],
    },
    {
      address: 'letters@harbor-weekly.example.org',
      display_name: 'Harbor Weekly',
      newest_at: at(4),
      subjects: ['Sample subject: the museums edition', 'Sample subject: tiny houses'],
    },
    {
      address: 'notes@field-notes.example.net',
      display_name: null,
      newest_at: at(9),
      subjects: ['Sample subject: field notes for the week'],
    },
  ];
}

/** How long the sample app's pretend fetch takes. */
export const DEMO_FETCH_MS = 3_000;

/** Topic labels and story groups over the sample feed (spec 113). */
export function demoTopicsApi(feed: DemoFeedApi, following: readonly string[] = []): TopicsApi {
  let followed = [...following];
  const tree: TopicNode[] = DEMO_TOPICS.map((t) => ({
    code: t.code,
    parent: t.parent,
    level: t.parent === null ? 1 : DEMO_TOPICS.some((p) => p.code === t.parent && p.parent) ? 3 : 2,
    name: t.name,
  }));
  const names = new Map(tree.map((t) => [t.code, t]));
  const corrections = new Map<string, { item: string; before: string[] }>();
  let next = 0;
  const pathTo = (code: string) => {
    const path: string[] = [];
    for (let at = names.get(code); at; at = at.parent ? names.get(at.parent) : undefined)
      path.unshift(at.code);
    return path;
  };
  return {
    async openBar() {
      return demoPicks(feed.shownRows(), followed);
    },
    async topicItems() {
      return demoTopicItems(feed.shownRows());
    },
    async followed() {
      return [...followed];
    },
    async follow(topic) {
      if (followed.length >= 10) throw new TooManyTopics();
      followed.push(topic);
    },
    async unfollow(topic) {
      followed = followed.filter((t) => t !== topic);
    },
    async orderFollowed(topics) {
      followed = [...topics];
    },
    async tree() {
      return tree;
    },
    async correct(itemId, code) {
      next += 1;
      const id = `demo-correction-${next}`;
      feed.patch(itemId, (entry) => {
        const before = topicsOf(entry);
        corrections.set(id, { item: itemId, before });
        entry.topics = [...(code ? pathTo(code) : []), ...before.filter(isFacet)];
      });
      return id;
    },
    async undoCorrection(id) {
      const fix = corrections.get(id);
      if (!fix) return;
      corrections.delete(id);
      feed.patch(fix.item, (entry) => {
        entry.topics = fix.before;
      });
    },
    async storyItems(groupId) {
      return feed.shownRows().filter((r) => r.story_group_id === groupId && !r.hidden);
    },
    async split(itemId) {
      feed.patch(itemId, (entry) => {
        entry.story_group_id = null;
        entry.story_folded = false;
      });
    },
    async unsplit() {
      // The sample keeps the split: Undo puts the card back from the screen's own copy.
    },
    async storyLetters(groupId) {
      const letter = feed.shownRows().find((r) => r.id === DEMO_STORY_LETTER);
      if (groupId !== DEMO_STORY || !letter) return [];
      return [
        {
          itemId: letter.id,
          section: 1,
          anchor: DEMO_LETTER_ANCHOR,
          sender: letter.source_name,
        },
      ];
    },
    async sectionAnchor(itemId, topic) {
      const row = feed.shownRows().find((r) => r.id === itemId);
      return row?.source_kind === 'newsletter' && inTopic(row, topic) ? DEMO_LETTER_ANCHOR : null;
    },
  };
}
