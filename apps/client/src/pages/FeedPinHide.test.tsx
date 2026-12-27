import { act, renderHook, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NOW, renderAt } from '../../tests/app';
import { demoFeedApi } from '../data/demoApi';
import type { FeedApi } from '../data/feedApi';
import { setCoarse, setWide } from '../test-setup';
import { FeedScreen } from './Feed';
import { useShowHidden } from '../feed/showHidden';

vi.mock('@capacitor/browser', () => ({ Browser: { open: vi.fn() } }));

const routes = <Route path="/feed/*" element={<FeedScreen />} />;
const start = (feed: FeedApi = demoFeedApi(NOW)) => renderAt({ path: '/feed', routes, feed });
const pinnedGroup = () =>
  screen.getByRole('heading', { name: /Unread newsletters/ }).closest('section') as HTMLElement;
/** The pinned newsletters, one line each (spec 137). */
const lines = () => within(pinnedGroup()).getAllByRole('button');

beforeEach(() => {
  localStorage.clear();
  // The sample feed's day, so its items are from the last 24 hours (spec 137).
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/** What the switch in Settings does (spec 122). */
function showHiddenItems(feed: FeedApi) {
  const setting = renderHook(() => useShowHidden(feed));
  act(() => setting.result.current[1](true));
  setting.unmount();
}

describe('feed: pinned unread newsletters (spec 043)', () => {
  it('pins unread newsletters under a heading with their count, one line each, then Latest', async () => {
    start();
    await screen.findAllByRole('article');
    const heading = screen.getByRole('heading', { level: 2, name: /Unread newsletters/ });
    expect(heading).toHaveTextContent('Unread newsletters3');
    const group = lines();
    expect(group).toHaveLength(3);
    expect(group.every((line) => /^Newsletter Unread/.test(line.textContent!))).toBe(true);
    const parts = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(parts[1]).toBe('Latest');
  });

  it('draws no pinned heading, and no "Today" heading, when nothing is pinned', async () => {
    const feed = demoFeedApi(NOW);
    start({ ...feed, pinned: async () => [] });
    await screen.findAllByRole('article');
    expect(screen.queryByRole('heading', { name: /Unread newsletters/ })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Today' })).toBeNull();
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

  it('closes the Hidden popup and leaves the item hidden (spec 131)', async () => {
    setWide(true);
    const feed = demoFeedApi(NOW);
    start(feed);
    await screen.findAllByRole('article');
    const title = (await feed.entry('demo-news-2'))!.item.title;
    fireEvent.click(screen.getAllByRole('button', { name: `More actions for ${title}` })[0]!);
    fireEvent.click(screen.getByRole('button', { name: 'Hide' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByText('Hidden')).toBeNull();
    await waitFor(async () => expect((await feed.entry('demo-news-2'))?.item_hidden).toBe(true));
  });

  it('has no ⋯ buttons on phones, and hides with a left swipe on touch screens', async () => {
    setCoarse(true);
    const feed = demoFeedApi(NOW);
    start(feed);
    const before = (await screen.findAllByRole('article')).length;
    expect(screen.queryAllByRole('button', { name: /^More actions for/ })).toHaveLength(0);
    const row = screen.getAllByRole('article')[0]!.closest('.nr-swipe') as HTMLElement;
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
    expect(lines()).toHaveLength(3);
    const row = pinnedGroup().querySelector('.nr-swipe') as HTMLElement;
    Object.defineProperty(row, 'offsetWidth', { configurable: true, value: 300 });
    fireEvent.touchStart(row, { touches: [{ clientX: 250, clientY: 10 }] });
    fireEvent.touchMove(row, { touches: [{ clientX: 100, clientY: 10 }] });
    fireEvent.touchEnd(row, { touches: [] });
    expect(lines()).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(lines()).toHaveLength(3));
  });

  it('shows hidden items, labelled, while the switch is on, and unhides them from the menu', async () => {
    const feed = demoFeedApi(NOW);
    await feed.setHidden('demo-news-2', true);
    start(feed);
    await screen.findAllByRole('article');
    expect(document.querySelector('[data-hidden="true"]')).toBeNull();
    showHiddenItems(feed);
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
    showHiddenItems(feed);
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

describe('feed: a hidden newsletter in the list (spec 137)', () => {
  it('is brought back with a swipe on its line while hidden items show', async () => {
    setCoarse(true);
    const feed = demoFeedApi(NOW);
    start(feed);
    await screen.findAllByRole('article');
    showHiddenItems(feed);
    await screen.findAllByRole('article');
    const swipe = (row: HTMLElement) => {
      Object.defineProperty(row, 'offsetWidth', { configurable: true, value: 300 });
      fireEvent.touchStart(row, { touches: [{ clientX: 250, clientY: 10 }] });
      fireEvent.touchMove(row, { touches: [{ clientX: 100, clientY: 10 }] });
      fireEvent.touchEnd(row, { touches: [] });
    };
    swipe(lines()[0]!.closest('.nr-swipe') as HTMLElement);
    await waitFor(() => expect(lines()[0]).toHaveTextContent('Hidden'));
    swipe(lines()[0]!.closest('.nr-swipe') as HTMLElement);
    await waitFor(() => expect(lines()[0]).not.toHaveTextContent('Hidden'));
    expect((await feed.entry('demo-letter-1'))?.item_hidden).toBe(false);
  });
});

describe('feed: pinned group grows while the reader is scrolled down (spec 076)', () => {
  it('keeps what the reader is looking at in place when a newsletter joins the group', async () => {
    setWide(true);
    const feed = demoFeedApi(NOW);
    start(feed);
    await screen.findAllByRole('article');
    const list = document.querySelector('.nr-feed__scroll') as HTMLElement;
    Object.defineProperty(list, 'scrollTop', { configurable: true, writable: true, value: 450 });
    // At 450 the first dated card is at the top of the screen; the new letter joins above it.
    // Cards are 150 px tall, stacked in page order, and scroll with the list.
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      const row = this.closest('[data-row]');
      const at = row
        ? [...list.querySelectorAll('[data-row]')].indexOf(row) * 150 - list.scrollTop
        : 0;
      return { top: at, bottom: at + (row ? 150 : 800) } as DOMRect;
    });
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
    await waitFor(() => expect(lines()).toHaveLength(4));
    expect(list.scrollTop).toBe(600);
  });
});
