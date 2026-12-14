import { fireEvent, screen, within } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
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

  it('shows only the update time with no unread newsletters, and disables Mark all read', async () => {
    const feed = demoFeedApi(NOW);
    for (const c of await feed.unreadCounts()) {
      if (c.kind === 'newsletter') await feed.markAllRead(NOW.toISOString(), c.filter);
    }
    start('/feed', feed);
    await loaded();
    expect(screen.getByText(/^Updated \d/)).toBeInTheDocument();
    expect(screen.queryByText(/unread/)).toBeNull();
    // Unread stories remain, but Mark all read is for newsletters only (spec 064).
    expect(screen.getByRole('button', { name: 'Mark all read' })).toBeDisabled();
  });

  it('says "1 unread newsletter" for one', async () => {
    const feed = demoFeedApi(NOW);
    await feed.markAllRead(NOW.toISOString(), { kind: 'all' });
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

  it('marks only newsletters read in the whole feed, naming them, and leaves stories unread (spec 064)', async () => {
    const feed = demoFeedApi(NOW);
    const n = await letterUnread(feed);
    const storiesBefore = (await feed.unreadCounts())
      .filter((c) => c.kind !== 'newsletter')
      .reduce((sum, c) => sum + c.unread, 0);
    expect(storiesBefore).toBeGreaterThan(0);
    start('/feed', feed);
    await loaded();
    fireEvent.click(screen.getByRole('button', { name: 'Mark all read' }));
    const dialog = screen.getByRole('alertdialog');
    expect(dialog).toHaveTextContent(`Mark ${n} newsletters as read?`);
    fireEvent.click(within(dialog).getByRole('button', { name: `Mark ${n} read` }));
    expect(await screen.findByText(`${n} newsletters marked read`)).toBeInTheDocument();
    expect(await letterUnread(feed)).toBe(0);
    const storiesAfter = (await feed.unreadCounts())
      .filter((c) => c.kind !== 'newsletter')
      .reduce((sum, c) => sum + c.unread, 0);
    expect(storiesAfter).toBe(storiesBefore);
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await vi.waitFor(async () => expect(await letterUnread(feed)).toBe(n));
  });

  it('says "1 newsletter" in the singular', async () => {
    const feed = demoFeedApi(NOW);
    await feed.markAllRead(NOW.toISOString(), { kind: 'all' });
    await feed.setRead('demo-letter-1', false);
    start('/feed', feed);
    await loaded();
    fireEvent.click(screen.getByRole('button', { name: 'Mark all read' }));
    expect(screen.getByRole('alertdialog')).toHaveTextContent('Mark 1 newsletter as read?');
  });

  it('has no Mark all read in an outlet feed (spec 064)', async () => {
    start('/feed?source=demo-outlet-1');
    await loaded();
    expect(screen.queryByRole('button', { name: 'Mark all read' })).toBeNull();
  });

  it('names the number when marking one newsletter read', async () => {
    const feed = demoFeedApi(NOW);
    const own = (await feed.unreadCounts()).find((c) => c.key === 'sender:demo-sender-1')!;
    start('/feed?sender=demo-sender-1', feed);
    await loaded();
    fireEvent.click(screen.getByRole('button', { name: 'Mark all read' }));
    expect(screen.getByRole('alertdialog')).toHaveTextContent(`Mark ${own.unread} items as read?`);
    fireEvent.click(screen.getByRole('button', { name: `Mark ${own.unread} read` }));
    expect(await screen.findByText(`${own.unread} items marked read`)).toBeInTheDocument();
  });
});
