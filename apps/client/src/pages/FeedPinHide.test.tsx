import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NOW, renderAt } from '../../tests/app';
import { demoFeedApi } from '../data/demoApi';
import type { FeedApi } from '../data/feedApi';
import { setCoarse, setWide } from '../test-setup';
import { FeedScreen } from './Feed';

vi.mock('@capacitor/browser', () => ({ Browser: { open: vi.fn() } }));

const routes = <Route path="/feed/*" element={<FeedScreen />} />;
const start = (feed: FeedApi = demoFeedApi(NOW)) => renderAt({ path: '/feed', routes, feed });
const pinnedGroup = () =>
  screen.getByRole('heading', { name: /Unread newsletters/ }).closest('section') as HTMLElement;

beforeEach(() => localStorage.clear());

describe('feed: pinned unread newsletters (spec 043)', () => {
  it('pins unread newsletters under a heading with their count, then labels the first day', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    start();
    await screen.findAllByRole('article');
    const heading = screen.getByRole('heading', { level: 2, name: /Unread newsletters/ });
    expect(heading).toHaveTextContent('Unread newsletters3');
    const group = within(pinnedGroup()).getAllByRole('article');
    expect(group).toHaveLength(3);
    expect(group.every((a) => a.getAttribute('data-kind') === 'newsletter')).toBe(true);
    const days = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(days[1]).toBe('Today');
    vi.useRealTimers();
  });

  it('draws no pinned heading, and no "Today" heading, when nothing is pinned', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    const feed = demoFeedApi(NOW);
    start({ ...feed, pinned: async () => [] });
    await screen.findAllByRole('article');
    expect(screen.queryByRole('heading', { name: /Unread newsletters/ })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Today' })).toBeNull();
    vi.useRealTimers();
  });
});

describe('feed: hiding items (spec 043)', () => {
  it('hides from the ⋯ button on wide layouts, with Undo', async () => {
    setWide(true);
    const feed = demoFeedApi(NOW);
    start(feed);
    await screen.findAllByRole('article');
    const title = (await feed.entry('demo-news-2'))!.item.title;
    const more = screen.getAllByRole('button', { name: `More actions for ${title}` })[0]!;
    fireEvent.click(more);
    fireEvent.click(screen.getByRole('button', { name: 'Hide' }));
    expect(screen.getByText('Hidden', { selector: '.nr-undo span' })).toBeInTheDocument();
    await waitFor(async () => expect((await feed.entry('demo-news-2'))?.item_hidden).toBe(true));
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(async () => expect((await feed.entry('demo-news-2'))?.item_hidden).toBe(false));
    expect(screen.queryByText('Hidden')).toBeNull();
  });

  it('has no ⋯ buttons on phones, and hides with a left swipe on touch screens', async () => {
    setCoarse(true);
    const feed = demoFeedApi(NOW);
    start(feed);
    const before = (await screen.findAllByRole('article')).length;
    expect(screen.queryAllByRole('button', { name: /^More actions for/ })).toHaveLength(0);
    const row = document.querySelectorAll('.nr-swipe')[0] as HTMLElement;
    Object.defineProperty(row, 'offsetWidth', { configurable: true, value: 300 });
    fireEvent.touchStart(row, { touches: [{ clientX: 250, clientY: 10 }] });
    fireEvent.touchMove(row, { touches: [{ clientX: 100, clientY: 10 }] });
    fireEvent.touchEnd(row, { touches: [] });
    expect(screen.getAllByRole('article')).toHaveLength(before - 1);
    expect(screen.getByText('Hidden', { selector: '.nr-undo span' })).toBeInTheDocument();
  });

  it('hides a pinned newsletter and Undo puts it back in the group (spec 098)', async () => {
    setCoarse(true);
    start();
    await screen.findAllByRole('article');
    expect(within(pinnedGroup()).getAllByRole('article')).toHaveLength(3);
    const row = pinnedGroup().querySelector('.nr-swipe') as HTMLElement;
    Object.defineProperty(row, 'offsetWidth', { configurable: true, value: 300 });
    fireEvent.touchStart(row, { touches: [{ clientX: 250, clientY: 10 }] });
    fireEvent.touchMove(row, { touches: [{ clientX: 100, clientY: 10 }] });
    fireEvent.touchEnd(row, { touches: [] });
    expect(within(pinnedGroup()).getAllByRole('article')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(within(pinnedGroup()).getAllByRole('article')).toHaveLength(3));
  });

  it('shows hidden items, labelled, while the switch is on, and unhides them from the menu', async () => {
    const feed = demoFeedApi(NOW);
    await feed.setHidden('demo-news-2', true);
    start(feed);
    await screen.findAllByRole('article');
    expect(document.querySelector('[data-hidden="true"]')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Sources ▾' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Show hidden items' }));
    const hidden = await waitFor(() => {
      const found = document.querySelector('[data-hidden="true"]');
      expect(found).not.toBeNull();
      return found as HTMLElement;
    });
    expect(within(hidden).getByText('Hidden')).toBeInTheDocument();
    act(() => void fireEvent.contextMenu(within(hidden).getAllByRole('button')[0]!));
    fireEvent.click(screen.getByRole('button', { name: 'Unhide' }));
    await waitFor(() => expect(document.querySelector('[data-hidden="true"]')).toBeNull());
    expect((await feed.entry('demo-news-2'))?.item_hidden).toBe(false);
  });

  it('unhides with a swipe while hidden items show on touch screens', async () => {
    setCoarse(true);
    const feed = demoFeedApi(NOW);
    await feed.setHidden('demo-news-2', true);
    start(feed);
    await screen.findAllByRole('article');
    fireEvent.click(screen.getByRole('button', { name: 'Sources ▾' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Show hidden items' }));
    const hidden = await waitFor(() => {
      const found = document.querySelector('[data-hidden="true"]');
      expect(found).not.toBeNull();
      return found as HTMLElement;
    });
    const row = hidden.closest('.nr-swipe') as HTMLElement;
    Object.defineProperty(row, 'offsetWidth', { configurable: true, value: 300 });
    fireEvent.touchStart(row, { touches: [{ clientX: 250, clientY: 10 }] });
    fireEvent.touchMove(row, { touches: [{ clientX: 100, clientY: 10 }] });
    expect(within(row).getByText('Unhide')).toBeInTheDocument();
    fireEvent.touchEnd(row, { touches: [] });
    await waitFor(() => expect(document.querySelector('[data-hidden="true"]')).toBeNull());
  });
});

describe('feed: pinned group grows while the reader is scrolled down (spec 076)', () => {
  it('keeps what the reader is looking at in place when a newsletter joins the group', async () => {
    setWide(true);
    const feed = demoFeedApi(NOW);
    let height = 1000;
    const real = feed.pinned;
    start({
      ...feed,
      pinned: async (filter) => {
        const rows = await real(filter);
        // The page grows by one card when the late newsletter is returned.
        if (rows.some((r) => r.id === 'late-letter')) height = 1150;
        return rows;
      },
    });
    await screen.findAllByRole('article');
    const list = document.querySelector('.nr-feed__scroll') as HTMLElement;
    Object.defineProperty(list, 'scrollTop', { configurable: true, writable: true, value: 300 });
    Object.defineProperty(list, 'scrollHeight', { configurable: true, get: () => height });
    // A check with nothing new redraws once, so the page height is on record.
    act(() => void window.dispatchEvent(new Event('focus')));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Refresh' })).toBeEnabled());
    expect(list.scrollTop).toBe(300);
    feed.add({
      ...((await feed.entry('demo-letter-1')) as NonNullable<
        Awaited<ReturnType<FeedApi['entry']>>
      >),
      id: 'late-letter',
      sender_id: 'late-sender',
      feed_time: '2026-12-01T08:00:00.000Z',
      is_read: false,
    });
    act(() => void window.dispatchEvent(new Event('focus')));
    await waitFor(() => expect(within(pinnedGroup()).getAllByRole('article')).toHaveLength(4));
    expect(list.scrollTop).toBe(450);
  });
});
