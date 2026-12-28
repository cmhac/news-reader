import AxeBuilder from '@axe-core/playwright';
import type { FeedEntry } from '@news-reader/contracts';
import { expect, test } from '@playwright/test';
import { demoEntries } from '../../src/data/demoData';
import { letterLines } from '../support-feed';
import { stubSupabase } from '../support-supabase';

// Spec 045 (issue #81): a long unbroken run of text in any part of a feed card, such as the
// 132-character links in some newsletter previews, must wrap inside the card. It must never make
// the feed wider than its column, which let the feed scroll sideways on phones and desktop.

const LONG = (tag: string) => `https://example.com/${tag}/${'x'.repeat(150)}`;
const LABEL = 'unbrokenlabel'.repeat(12);
const HOST = `${'h'.repeat(60)}.${'i'.repeat(60)}.example.com`;

function longFeed(): FeedEntry[] {
  const now = new Date();
  const { entries } = demoEntries(now, 'http://localhost:5173');
  const time = new Date(now.getTime() - 5 * 60_000).toISOString();
  const news: FeedEntry = {
    id: 'long-news',
    feed_time: time,
    is_read: false,
    read_at: null,
    source_id: 'long-outlet',
    sender_id: null,
    source_name: LABEL,
    source_kind: 'outlet',
    source_avatar_url: null,
    hidden: false,
    item: {
      id: 'long-news',
      platform: 'news',
      external_id: 'long-news',
      url: 'https://example.com/long-news',
      title: LONG('headline'),
      description: `View this post on the web at ${LONG('preview')}`,
      image_url: null,
      first_seen_at: time,
      feed_time: time,
      source_id: 'long-outlet',
    },
  };
  const letter: FeedEntry = {
    id: 'long-letter',
    feed_time: time,
    is_read: false,
    read_at: null,
    source_id: null,
    sender_id: 'long-sender',
    source_name: LABEL,
    source_kind: 'newsletter',
    hidden: false,
    topics: ['10000000'],
    item: {
      id: 'long-letter',
      platform: 'newsletter',
      external_id: 'long-letter',
      url: 'https://mail.google.com/mail/u/0/#all/long-letter',
      title: 'A newsletter whose preview starts with a long link',
      description: `View this post on the web at ${LONG('newsletter')} I was invited to talk`,
      first_seen_at: time,
      feed_time: time,
      owner_id: 'demo-reader',
      sender_id: 'long-sender',
    },
  };
  const post: FeedEntry = {
    id: 'long-post',
    feed_time: time,
    is_read: false,
    read_at: null,
    source_id: null,
    sender_id: null,
    source_name: LABEL,
    source_kind: 'bluesky',
    hidden: false,
    item: {
      id: 'long-post',
      platform: 'bluesky',
      external_id: 'long-post',
      url: 'https://bsky.app/profile/example.com/post/long',
      title: `Read this: ${LONG('post')}`,
      first_seen_at: time,
      feed_time: time,
      author_did: 'did:plc:example',
      author_handle: `${'a'.repeat(80)}.bsky.social`,
      post_kind: 'original',
      embed: { kind: 'external', uri: `https://${HOST}/story`, title: LONG('card') },
    },
  };
  const earlier: FeedEntry = {
    ...letter,
    id: 'long-earlier',
    is_read: true,
    read_at: time,
    item: { ...letter.item, id: 'long-earlier', title: 'z'.repeat(150) },
  } as FeedEntry;
  return [news, letter, earlier, post, ...entries];
}

for (const mode of ['light', 'dark', 'eink'] as const) {
  test(`long unbroken text wraps and the feed never scrolls sideways, ${mode}`, async ({
    page,
  }) => {
    // Spec 087: E-reader (eink) shows a page of whole items; a tall screen keeps them all on page 1.
    if (mode === 'eink') await page.setViewportSize({ width: 390, height: 12000 });
    await stubSupabase(page, { session: true, theme: mode, feed: longFeed() });
    await page.goto('/feed');
    const card = page.locator('.nr-feed-item').filter({ hasText: 'x'.repeat(150) });
    await expect(card).toHaveCount(3);
    await expect(card.and(page.locator('[data-kind="newsletter"]'))).toHaveCount(1);
    // An earlier newsletter's line cuts a long name and subject short instead.
    await expect(letterLines(page).filter({ hasText: LABEL })).toHaveCount(1);
    const scroller = page.locator('.nr-feed__scroll');
    const size = await scroller.evaluate((el) => ({
      scroll: el.scrollWidth,
      client: el.clientWidth,
    }));
    expect(size.scroll).toBe(size.client);
    // Every card, and every part of it, lies inside the feed column: nothing is pushed out or cut.
    const outside = await scroller.evaluate((el) => {
      const box = el.getBoundingClientRect();
      return [
        ...el.querySelectorAll<HTMLElement>(
          '.nr-feed-item, .nr-feed-item *, .nr-letterline, .nr-letterline *',
        ),
      ]
        .filter((node) => !node.classList.contains('nr-sr-only'))
        .filter((node) => {
          const r = node.getBoundingClientRect();
          return r.left < box.left - 0.5 || r.right > box.right + 0.5;
        })
        .map((node) => node.className);
    });
    expect(outside).toEqual([]);
    await expect(page.getByText(LONG('preview'), { exact: false })).toBeVisible();
    await expect(page.getByText(LONG('card'))).toBeVisible();
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  });
}
