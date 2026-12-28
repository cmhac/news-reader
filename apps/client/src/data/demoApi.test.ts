import { TooManyTopics } from './topicsApi';
import type { FeedEntry } from '@news-reader/contracts';
import { describe, expect, it, vi } from 'vitest';
import {
  DEMO_FETCH_MS,
  DEMO_SEARCH_MS,
  demoFeedApi,
  demoNewsletterApi,
  demoTopicsApi,
} from './demoApi';
import { DEMO_SAVED, DEMO_SENDERS, DEMO_STORY } from './demoData';
import { PAGE_SIZE } from './feedApi';
import {} from '../feed/order';

const NOW = new Date('2026-12-10T19:00:00Z');

describe('demo feed', () => {
  it('pages articles in ranked order, labelled as samples', async () => {
    const api = demoFeedApi(NOW);
    const first = await api.page({ kind: 'all' }, undefined, { limit: 20 });
    expect(first.entries).toHaveLength(20);
    expect(first.hasMore).toBe(true);
    const times = first.entries.map((e) => e.rank_time!);
    expect([...times].sort().reverse()).toEqual(times);
    expect(first.entries.every((e) => e.item.title.startsWith('Sample'))).toBe(true);
    const last = first.entries[19]!;
    const second = await api.page({ kind: 'all' }, { rankTime: last.rank_time!, id: last.id });
    expect(second.hasMore).toBe(false);
    const kinds = [...first.entries, ...second.entries].map((e) => e.source_kind);
    expect(new Set(kinds)).toEqual(new Set(['outlet']));
  });

  it('pages newsletters on their own, of one topic when asked (spec 139)', async () => {
    const api = demoFeedApi(NOW);
    const all = (await api.page({ kind: 'all', letters: true })).entries;
    expect(all.length).toBeGreaterThan(5);
    expect(all.every((e) => e.source_kind === 'newsletter')).toBe(true);
    const lifestyle = { kind: 'all', topic: '10000000', letters: true } as const;
    const some = (await api.page(lifestyle)).entries;
    expect(some.length).toBeGreaterThan(0);
    expect(some).toEqual(all.filter((e) => e.topics?.includes('10000000')));
  });

  it('takes a smaller page when asked (spec 084)', async () => {
    const page = await demoFeedApi(NOW).page({ kind: 'source', id: 'demo-outlet-1' }, undefined, {
      limit: 2,
    });
    expect(page.entries).toHaveLength(2);
    expect(page.hasMore).toBe(true);
  });

  it('filters by outlet and sender and counts unread per source', async () => {
    const api = demoFeedApi(NOW);
    const outlet = await api.page({ kind: 'source', id: 'demo-outlet-1' });
    expect(outlet.entries.every((e) => e.source_id === 'demo-outlet-1')).toBe(true);
    const letters = await api.page({ kind: 'sender', id: 'demo-sender-1' });
    expect(letters.entries.every((e) => e.sender_id === 'demo-sender-1')).toBe(true);
    const counts = await api.unreadCounts();
    expect(counts).toHaveLength(7);
    const total = counts.reduce((n, c) => n + c.unread, 0);
    const all = [
      ...(await api.page({ kind: 'all' })).entries,
      ...(await api.page({ kind: 'all' }, { rankTime: '0', id: '' })).entries,
    ];
    expect(total).toBeGreaterThan(0);
    expect(all.length).toBeGreaterThan(0);
  });

  it('counts a newsletter as unread only when it is in the pinned group (spec 103)', async () => {
    const api = demoFeedApi(NOW);
    const counts = await api.unreadCounts();
    const pinned = await api.pinned({ kind: 'all' });
    const letters = counts.filter((c) => c.kind === 'newsletter');
    expect(letters.reduce((n, c) => n + c.unread, 0)).toBe(pinned.length);
    for (const c of letters) {
      expect(c.unread).toBe(pinned.filter((e) => `sender:${e.sender_id}` === c.key).length);
    }
  });

  it('marks read and unread', async () => {
    const api = demoFeedApi(NOW);
    await api.setRead('demo-news-1', true);
    expect((await api.entry('demo-news-1'))?.is_read).toBe(true);
    await api.setRead('demo-news-1', false);
    expect((await api.entry('demo-news-1'))?.read_at).toBeNull();
    await api.setRead('missing', true);
    expect(await api.entry('missing')).toBeNull();
  });

  it('serves newsletter bodies and counts added entries as new', async () => {
    const api = demoFeedApi(NOW);
    expect(await api.newsletterBody('demo-letter-1')).toContain('<script>');
    expect(await api.newsletterBody('demo-news-1')).toBeNull();
    const first = (await api.page({ kind: 'all' })).entries;
    const newest = first[0]!;
    // A day later than every sample, so past any credit (at most 12 hours).
    const later = '2026-12-11T19:30:00.000Z';
    api.add({ ...newest, id: 'zz', feed_time: later } as FeedEntry);
    expect((await api.page({ kind: 'all' })).entries[0]!.id).toBe('zz');
    api.add({ ...newest, id: 'zy', feed_time: later } as FeedEntry);
    const top = (await api.page({ kind: 'all' })).entries.map((e) => e.id);
    expect(top.slice(0, 2)).toEqual(['zz', 'zy']);
  });

  it('pins at most 2 newsletters per sender, the newest, read ones counting (spec 061)', async () => {
    const api = demoFeedApi(NOW);
    const first = (await api.pinned({ kind: 'all' }))[0]!;
    const sender = first.sender_id!;
    const letters = (await api.page({ kind: 'sender', id: sender })).entries.filter(
      (e) => e.source_kind === 'newsletter',
    );
    const newestTwo = letters.slice(0, 2).map((e) => e.id);
    for (const filter of [{ kind: 'all' as const }, { kind: 'sender' as const, id: sender }]) {
      const mine = (await api.pinned(filter)).filter((e) => e.sender_id === sender);
      expect(mine.length).toBeLessThanOrEqual(2);
      expect(mine.every((e) => newestTwo.includes(e.id))).toBe(true);
    }
    // Reading the newest does not promote the third one.
    await api.setRead(newestTwo[0]!, true);
    const after = (await api.pinned({ kind: 'all' })).filter((e) => e.sender_id === sender);
    expect(after.every((e) => newestTwo.includes(e.id))).toBe(true);
  });

  it('pins and counts a started newsletter beyond its sender’s 2 newest (spec 128)', async () => {
    const api = demoFeedApi(NOW);
    const older = (await api.page({ kind: 'sender', id: 'demo-sender-1' })).entries
      .slice(2)
      .find((e) => !e.is_read)!;
    const mine = async () => {
      const ids = (await api.pinned({ kind: 'all' })).map((e) => e.id);
      const count = (await api.unreadCounts()).find((c) => c.key === 'sender:demo-sender-1')!;
      return { pinned: ids.includes(older.id), unread: count.unread };
    };
    const before = await mine();
    expect(before.pinned).toBe(false);
    await api.setStarted(older.id);
    expect(await mine()).toEqual({ pinned: true, unread: before.unread + 1 });
    await api.setRead(older.id, true);
    expect(await mine()).toEqual(before);
  });

  it('pins unread newsletters, hides items and shows them on request (spec 043)', async () => {
    const api = demoFeedApi(NOW);
    const pinned = await api.pinned({ kind: 'all' });
    expect(pinned.length).toBeGreaterThan(0);
    expect(pinned.every((e) => e.source_kind === 'newsletter' && !e.is_read)).toBe(true);
    const times = pinned.map((e) => e.feed_time);
    expect([...times].sort().reverse()).toEqual(times);
    const one = pinned[0]!;
    expect(await api.pinned({ kind: 'sender', id: one.sender_id! })).toContainEqual(one);
    expect(await api.pinned({ kind: 'source', id: 'demo-outlet-1' })).toEqual([]);

    const key = `sender:${one.sender_id}`;
    const before = (await api.unreadCounts()).find((c) => c.key === key)!.unread;
    await api.setHidden(one.id, true);
    expect((await api.pinned({ kind: 'all' })).map((e) => e.id)).not.toContain(one.id);
    expect(
      (await api.page({ kind: 'sender', id: one.sender_id! })).entries.map((e) => e.id),
    ).not.toContain(one.id);
    const shown = (
      await api.page({ kind: 'sender', id: one.sender_id! }, undefined, { showHidden: true })
    ).entries;
    expect(shown.find((e) => e.id === one.id)?.item_hidden).toBe(true);
    // The hidden letter leaves the count; the sender's next older unread letter takes its place
    // among the 2 newest, so the count stays the same size as the group (spec 103).
    expect((await api.unreadCounts()).find((c) => c.key === key)!.unread).toBe(before);
    expect(await api.pinned({ kind: 'sender', id: one.sender_id! })).toHaveLength(before);
    expect((await api.entry(one.id))?.item_hidden).toBe(true);
    await api.setHidden(one.id, false);
    expect((await api.entry(one.id))?.item_hidden).toBe(false);
  });

  it('has sample saved newsletters, latest saved first, and saves and unsaves (spec 100)', async () => {
    const api = demoFeedApi(NOW);
    const first = await api.savedPage();
    expect(first.entries.map((e) => e.id)).toEqual(DEMO_SAVED.map((s) => s.id));
    expect(first.hasMore).toBe(false);
    expect(first.entries.every((e) => e.saved_at && e.sender_followed)).toBe(true);
    const times = first.entries.map((e) => e.saved_at as string);
    expect([...times].sort().reverse()).toEqual(times);

    await api.setSaved('demo-letter-1', true);
    const after = await api.savedPage();
    expect(after.entries[0]!.id).toBe('demo-letter-1');
    expect((await api.entry('demo-letter-1'))?.saved_at).toBeTruthy();
    expect((await api.savedEntry('demo-letter-1'))?.id).toBe('demo-letter-1');
    expect(await api.savedCount(after.entries[0]!.sender_id!)).toBeGreaterThan(0);

    await api.setSaved('demo-letter-1', false);
    expect((await api.entry('demo-letter-1'))?.saved_at).toBeNull();
    expect(await api.savedEntry('demo-letter-1')).toBeNull();
  });

  it('saves and unsaves news articles, listed with the newsletters (spec 108)', async () => {
    const api = demoFeedApi(NOW);
    const news = (await api.page({ kind: 'all' })).entries.find((e) => e.source_kind === 'outlet')!;
    await api.setSaved(news.id, true);
    expect((await api.savedPage()).entries[0]).toMatchObject({
      id: news.id,
      sender_followed: true,
    });
    expect((await api.entry(news.id))?.saved_at).toBeTruthy();
    await api.setSaved(news.id, false);
    expect(await api.savedEntry(news.id)).toBeNull();
    // An unknown item cannot be saved.
    await expect(api.setSaved('nope', true)).rejects.toThrow();
  });

  it('pages saved newsletters after a cursor (spec 100)', async () => {
    const api = demoFeedApi(NOW);
    const all = (await api.savedPage()).entries;
    const rest = await api.savedPage({ savedAt: all[0]!.saved_at as string, id: all[0]!.id });
    expect(rest.entries.map((e) => e.id)).toEqual(all.slice(1).map((e) => e.id));
  });

  it('keeps saved newsletters of a stopped sender out of the feed, and deletes one when unsaved (spec 100)', async () => {
    const api = demoFeedApi(NOW);
    const saved = DEMO_SAVED[0]!;
    const sender = (await api.savedEntry(saved.id))!.sender_id!;
    api.removeSender(sender);
    const kept = (await api.savedPage()).entries.find((e) => e.id === saved.id)!;
    expect(kept.sender_followed).toBe(false);
    expect(await api.entry(saved.id)).toBeNull();
    expect((await api.page({ kind: 'all' })).entries.some((e) => e.sender_id === sender)).toBe(
      false,
    );
    expect(api.letterCounts()[sender]).toBeUndefined();
    expect(await api.newsletterBody(saved.id)).toBeTruthy();
    expect(await api.savedCount(sender)).toBeGreaterThan(0);
    await api.setSaved(saved.id, false);
    expect(await api.savedEntry(saved.id)).toBeNull();
    expect(await api.newsletterBody(saved.id)).toBeNull();
  });

  it('defaults to the current time', async () => {
    expect((await demoFeedApi().page({ kind: 'all' })).entries.length).toBe(PAGE_SIZE);
  });
});

describe('demo senders', () => {
  const now = new Date('2026-12-10T19:00:00Z');

  it('has waiting senders of every kind, two approved feed senders and one rejected', async () => {
    const api = demoNewsletterApi(now);
    const rows = await api.list();
    const waiting = rows.filter((r) => r.status === 'pending');
    expect(waiting).toHaveLength(12);
    expect(new Set(waiting.map((r) => r.detected_as))).toEqual(
      new Set(['substack', 'beehiiv', 'address', 'keyword', 'other']),
    );
    expect(rows.filter((r) => r.status === 'approved').map((r) => r.id)).toEqual(
      DEMO_SENDERS.map((s) => s.id),
    );
    expect(await api.waitingCount()).toBe(12);
    expect(await api.sender(DEMO_SENDERS[1].id)).not.toHaveProperty('always_load_remote_images');
    expect(await api.sender('nobody')).toBeNull();
  });

  it('gives waiting senders sample previews: 5, 2 for PBS, none for one (spec 052)', async () => {
    const api = demoNewsletterApi(now);
    const rows = await api.list();
    const counts = Object.fromEntries(
      await Promise.all(
        rows
          .filter((r) => r.status === 'pending')
          .map(async (r) => [r.address, (await api.previews(r.id)).length] as const),
      ),
    );
    expect(counts['updates@render.com']).toBe(0);
    expect(counts['newsletters@newsletters.pbs.org']).toBe(2);
    expect(counts['casey@platformer-weekend.news']).toBe(5);
    const id = rows[0]?.id ?? '';
    const first = await api.previews(id);
    expect(first.map((p) => p.received_at)).toEqual(
      [...first.map((p) => p.received_at)].sort().reverse(),
    );
    expect(first.some((p) => p.subject === '')).toBe(true);
    expect(await api.previews('demo-rejected-1')).toEqual([]);
    expect(await api.previews('nobody')).toEqual([]);
    // A sender put back to waiting with no samples has none.
    await api.decide(['demo-rejected-1'], 'pending');
    expect(await api.previews('demo-rejected-1')).toEqual([]);
    await api.decide([id], 'approved');
    expect(await api.previews(id)).toEqual([]);
  });

  it('decides, rejects all waiting, and drops a rejected sender’s letters from the feed', async () => {
    const feed = demoFeedApi(now);
    const api = demoNewsletterApi(now, feed);
    const before = await api.storedCounts([DEMO_SENDERS[0].id, 'none']);
    expect(before[DEMO_SENDERS[0].id]).toBeGreaterThan(0);
    expect(before.none).toBe(0);
    expect(await api.savedCounts([DEMO_SENDERS[0].id, 'none'])).toEqual({
      [DEMO_SENDERS[0].id]: await feed.savedCount(DEMO_SENDERS[0].id),
      none: 0,
    });

    await api.decide(['demo-waiting-1'], 'approved');
    expect((await api.sender('demo-waiting-1'))?.status).toBe('approved');
    expect(await api.rejectAllWaiting(['demo-waiting-1', 'demo-waiting-2'])).toEqual([
      'demo-waiting-2',
    ]);
    expect(await api.waitingCount()).toBe(10);

    await api.decide([DEMO_SENDERS[0].id], 'rejected');
    await api.decide([DEMO_SENDERS[0].id], 'rejected');
    expect((await api.storedCounts([DEMO_SENDERS[0].id]))[DEMO_SENDERS[0].id]).toBe(0);
    const page = await feed.page({ kind: 'all' });
    expect(page.entries.some((e) => e.sender_id === DEMO_SENDERS[0].id)).toBe(false);
  });

  it('builds its own feed when none is given', async () => {
    const api = demoNewsletterApi();
    expect(await api.waitingCount()).toBe(12);
  });
});

describe('demo featured pictures (spec 044, spec 081)', () => {
  it('shows Money Stuff pictures with no per-sender setting, and Platformer has none to show', async () => {
    const feed = demoFeedApi(new Date(2026, 11, 10, 15, 0));
    const money = { kind: 'sender', id: DEMO_SENDERS[1].id } as const;
    const counts = async () =>
      (await feed.page(money)).entries.map((e) => e.featured_images?.length ?? 0);
    expect(await counts()).toEqual([1, 2, 3, 0]);
    const platformer = await feed.page({ kind: 'sender', id: DEMO_SENDERS[0].id });
    expect(platformer.entries.every((e) => e.featured_images === null)).toBe(true);
  });

  it('reports the sample reader’s finished first Gmail pass (spec 062)', async () => {
    const now = new Date(2026, 11, 14, 15, 0);
    const record = await demoNewsletterApi(now).firstPass();
    expect(record).toMatchObject({ first_pass_checked: 280 });
    expect(record?.first_pass_finished_at).not.toBeNull();
    expect(Date.parse(record?.first_pass_back_to ?? '')).toBeLessThan(now.getTime());
  });
});

describe('demo fetch on approve', () => {
  it('pretends to fetch an approved sender’s letters and stops on Undo (spec 089)', async () => {
    vi.useFakeTimers();
    try {
      const api = demoNewsletterApi(new Date(2026, 11, 14, 15, 0));
      const rows = await api.list();
      const withLetters = rows.find((r) => r.address === 'casey@platformer-weekend.news')!;
      const without = rows.find((r) => r.address === 'updates@render.com')!;
      const heard = vi.fn();
      const done = api.fetchOnApprove!(withLetters, new AbortController().signal, heard);
      await vi.advanceTimersByTimeAsync(DEMO_FETCH_MS);
      expect(await done).toEqual({ state: 'done', reason: null, checked: 5, stored: 5 });
      expect(heard).toHaveBeenCalledWith(5);
      const quiet = vi.fn();
      const none = api.fetchOnApprove!(without, new AbortController().signal, quiet);
      await vi.advanceTimersByTimeAsync(DEMO_FETCH_MS);
      expect((await none).stored).toBe(0);
      expect(quiet).not.toHaveBeenCalled();
      const stop = new AbortController();
      const undone = api.fetchOnApprove!(withLetters, stop.signal, quiet);
      stop.abort('undone');
      expect(await undone).toEqual({ state: 'stopped', reason: 'undone', checked: 0, stored: 0 });
      await vi.advanceTimersByTimeAsync(DEMO_FETCH_MS);
      expect(quiet).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('demo Gmail search and Add (spec 095)', () => {
  it('finds sample senders new to the reader, adds one and undoes it', async () => {
    vi.useFakeTimers();
    const api = demoNewsletterApi(new Date('2026-12-17T12:00:00Z'));
    const known = (a: string) => a === 'letters@harbor-weekly.example.org';
    const pending = api.searchGmail!(' HEAT ', known, new AbortController().signal);
    await vi.advanceTimersByTimeAsync(DEMO_SEARCH_MS);
    const found = await pending;
    expect(found.status === 'ok' && found.senders.map((m) => m.address)).toEqual([
      'am@heatmap.news',
    ]);
    const all = api.searchGmail!('e', () => false, new AbortController().signal);
    await vi.advanceTimersByTimeAsync(DEMO_SEARCH_MS);
    expect((await all).status === 'ok' && (await all)).toMatchObject({ status: 'ok' });
    const byName = api.searchGmail!('harbor', () => false, new AbortController().signal);
    await vi.advanceTimersByTimeAsync(DEMO_SEARCH_MS);
    expect(await byName).toMatchObject({ senders: [{ display_name: 'Harbor Weekly' }] });
    const stop = new AbortController();
    const stopped = api.searchGmail!('heat', known, stop.signal);
    stop.abort();
    expect(await stopped).toEqual({ status: 'failed' });
    vi.useRealTimers();

    const added = await api.add!({ address: 'am@heatmap.news', display_name: 'Heatmap AM' });
    expect(added).toMatchObject({ status: 'approved', id: expect.stringMatching(/^demo-added-/) });
    expect((await api.list()).some((r) => r.id === added.id)).toBe(true);
    expect(await api.undoAdd!(added.id)).toBe(true);
    expect(await api.undoAdd!(added.id)).toBe(false);

    const rejected = (await api.list()).find((r) => r.status === 'rejected')!;
    const again = await api.add!({
      address: rejected.address,
      display_name: rejected.display_name,
    });
    expect(again).toMatchObject({ id: rejected.id, status: 'approved' });
    const nameless = (await api.list()).find((r) => r.display_name === null)!;
    expect(await api.add!({ address: nameless.address, display_name: null })).toMatchObject({
      id: nameless.id,
    });
  });
});

describe('demo topics (spec 113)', () => {
  it('narrows the feed and pins to a topic and folds the sample story in the whole feed', async () => {
    const feed = demoFeedApi(NOW);
    const sport = await feed.page({ kind: 'all', topic: '15000000' }, undefined, { limit: 100 });
    expect(sport.entries.length).toBeGreaterThan(0);
    expect(sport.entries.every((e) => e.topics?.includes('15000000'))).toBe(true);
    const all = await feed.page({ kind: 'all' }, undefined, { limit: 100 });
    expect(all.entries.filter((e) => e.story_group_id === DEMO_STORY)).toHaveLength(1);
    const pins = await feed.pinned({ kind: 'all', topic: '04000000' });
    expect(pins.every((e) => e.topics?.includes('04000000'))).toBe(true);
  });

  it('picks and counts topics, and keeps what the reader follows (spec 121)', async () => {
    const topics = demoTopicsApi(demoFeedApi(NOW));
    const kinds = (await topics.openBar()).map((p) => p.kind);
    expect(kinds.filter((k) => k === 'busy')).toHaveLength(1);
    expect(kinds.filter((k) => k === 'common')).toHaveLength(4);
    const items = (await topics.topicItems()).map((t) => t.items);
    expect(items).toEqual([...items].sort((a, b) => b - a));
    await topics.follow('ai');
    await topics.follow('local-government');
    await topics.orderFollowed(['local-government', 'ai']);
    expect(await topics.followed()).toEqual(['local-government', 'ai']);
    const picks = await topics.openBar();
    expect(picks.filter((p) => p.kind === 'busy')).toEqual([]);
    expect(picks.filter((p) => p.kind === 'common')).toHaveLength(2);
    await topics.unfollow('ai');
    expect(await topics.followed()).toEqual(['local-government']);
    for (let n = 0; n < 9; n += 1) await topics.follow(`t${n}`);
    await expect(topics.follow('t9')).rejects.toBeInstanceOf(TooManyTopics);
    const tree = await topics.tree();
    expect(tree.find((n) => n.code === '20000621')?.level).toBe(3);
  });

  it('corrects a topic, undoes it, and splits a story', async () => {
    const feed = demoFeedApi(NOW);
    const topics = demoTopicsApi(feed);
    const before = (await feed.entry('demo-news-1'))!.topics;
    const id = await topics.correct('demo-news-1', '20000011');
    expect((await feed.entry('demo-news-1'))!.topics).toEqual(['10000000', '20000011']);
    await topics.undoCorrection(id);
    await topics.undoCorrection(id);
    expect((await feed.entry('demo-news-1'))!.topics).toEqual(before);
    await topics.correct('demo-news-1', null);
    expect((await feed.entry('demo-news-1'))!.topics).toEqual([]);
    expect(await topics.storyItems(DEMO_STORY)).toHaveLength(3);
    await topics.split('demo-news-7', DEMO_STORY);
    await topics.unsplit('demo-news-7');
    expect(await topics.storyItems(DEMO_STORY)).toHaveLength(2);
    feed.patch('missing', () => {
      throw new Error('not called');
    });
  });

  it('names the sample letter on the sample story and opens letters at their topic', async () => {
    const feed = demoFeedApi(NOW);
    const topics = demoTopicsApi(feed);
    const [letter] = await topics.storyLetters(DEMO_STORY);
    expect(letter).toMatchObject({ itemId: 'demo-letter-1', anchor: 'A link inside the email' });
    expect(await topics.storyLetters('other')).toEqual([]);
    const codes = (await feed.entry('demo-letter-1'))!.topics!;
    expect(await topics.sectionAnchor('demo-letter-1', codes[0]!)).toBe('A link inside the email');
    expect(await topics.sectionAnchor('demo-letter-1', '99999999')).toBeNull();
    expect(await topics.sectionAnchor('demo-news-1', '11000000')).toBeNull();
  });
});
