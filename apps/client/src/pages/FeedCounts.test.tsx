import { fireEvent, screen, within } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { NOW, renderAt } from '../../tests/app';
import { demoFeedApi } from '../data/demoApi';
import type { FeedApi } from '../data/feedApi';
import { FeedScreen } from './Feed';

const routes = <Route path="/feed/*" element={<FeedScreen />} />;
const start = (path = '/feed', feed: FeedApi = demoFeedApi(NOW)) =>
  renderAt({ path, routes, feed });
const loaded = () => screen.findAllByRole('article');
const letterUnread = async (feed: FeedApi) =>
  (await feed.unreadCounts())
    .filter((c) => c.kind === 'newsletter')
    .reduce((n, c) => n + c.unread, 0);

/** Reads every newsletter entry, one at a time (the Mark all read button is gone, spec 066). */
const readNewsletters = async (feed: FeedApi) => {
  for (const c of (await feed.unreadCounts()).filter((x) => x.kind === 'newsletter')) {
    const shown = [...(await feed.pinned(c.filter)), ...(await feed.page(c.filter)).entries];
    for (const e of shown) await feed.setRead(e.id, true);
  }
};

beforeEach(() => localStorage.clear());

describe('feed: unread counts for newsletters only (spec 059, #111)', () => {
  it('counts unread newsletters in the whole feed header, never stories', async () => {
    const feed = demoFeedApi(NOW);
    const n = await letterUnread(feed);
    start('/feed', feed);
    await loaded();
    expect(
      screen.getByText(new RegExp(`^${n} unread newsletters · updated \\d`)),
    ).toBeInTheDocument();
  });

  it('shows only the update time with no unread newsletters', async () => {
    const feed = demoFeedApi(NOW);
    await readNewsletters(feed);
    start('/feed', feed);
    await loaded();
    expect(screen.getByText(/^Updated \d/)).toBeInTheDocument();
    expect(screen.queryByText(/unread/)).toBeNull();
  });

  it('says "1 unread newsletter" for one', async () => {
    const feed = demoFeedApi(NOW);
    await readNewsletters(feed);
    await feed.setRead('demo-letter-1', false);
    start('/feed', feed);
    await loaded();
    expect(screen.getByText(/^1 unread newsletter · updated \d/)).toBeInTheDocument();
  });

  it('shows no count in an outlet feed and the newsletter count in its own feed', async () => {
    const feed = demoFeedApi(NOW);
    const { unmount } = start('/feed?source=demo-outlet-1', feed);
    await loaded();
    expect(screen.getByText(/^Updated \d/)).toBeInTheDocument();
    expect(screen.queryByText(/\d+ unread/)).toBeNull();
    unmount();
    const own = (await feed.unreadCounts()).find((c) => c.key === 'sender:demo-sender-1')!;
    start('/feed?sender=demo-sender-1', feed);
    await loaded();
    expect(screen.getByText(new RegExp(`^${own.unread} unread · updated \\d`))).toBeInTheDocument();
  });

  it('gives outlets no count in the Sources panel and counts newsletters under All sources', async () => {
    const feed = demoFeedApi(NOW);
    const n = await letterUnread(feed);
    start('/feed', feed);
    await loaded();
    fireEvent.click(screen.getByRole('button', { name: 'Sources ▾' }));
    const list = screen.getByRole('listbox');
    expect(within(list).getByRole('option', { name: /All sources/ })).toHaveTextContent(
      `${n} unread newsletters`,
    );
    for (const outlet of within(list).getAllByRole('option', { name: /Outlet/ })) {
      expect(outlet).not.toHaveTextContent(/unread/);
    }
    for (const letter of within(list).getAllByRole('option', { name: /Newsletter/ })) {
      expect(letter).toHaveTextContent(/\d+ unread$/);
    }
  });
});
