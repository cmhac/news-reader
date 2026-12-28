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
  screen.getByRole('heading', { name: /^Newsletters/ }).closest('section') as HTMLElement;
/** The unread newsletters, as full cards (spec 139). */
const cards = () => within(pinnedGroup()).getAllByRole('article');
/** The earlier ones under them, one line each. */
const lineIds = () =>
  [...pinnedGroup().querySelectorAll('[data-row^="line:"]')].map((r) => r.getAttribute('data-row'));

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
  it('pins unread newsletters under a heading with their count, as full cards, then the articles', async () => {
    start();
    await screen.findAllByRole('article');
    const heading = screen.getByRole('heading', { level: 2, name: /^Newsletters/ });
    expect(heading).toHaveTextContent('Newsletters 3 unread');
    const group = cards();
    expect(group).toHaveLength(3);
    expect(group.every((card) => /Unread/.test(card.textContent!))).toBe(true);
    expect(lineIds()).toHaveLength(4);
    const parts = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(parts).toEqual(['Newsletters 3 unread', 'Articles']);
  });

  it('lists only earlier newsletters, and says so, when nothing is pinned', async () => {
    const feed = demoFeedApi(NOW);
    for (const n of [1, 2, 3, 4, 5, 6, 7, 8]) await feed.setRead(`demo-letter-${n}`, true);
    start(feed);
    await screen.findAllByRole('article');
    expect(pinnedGroup()).toHaveAccessibleName('Newsletters All read');
    expect(within(pinnedGroup()).queryAllByRole('article')).toEqual([]);
    expect(lineIds()).toHaveLength(4);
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
    expect(cards()).toHaveLength(3);
    const row = pinnedGroup().querySelector('.nr-swipe') as HTMLElement;
    Object.defineProperty(row, 'offsetWidth', { configurable: true, value: 300 });
    fireEvent.touchStart(row, { touches: [{ clientX: 250, clientY: 10 }] });
    fireEvent.touchMove(row, { touches: [{ clientX: 100, clientY: 10 }] });
    fireEvent.touchEnd(row, { touches: [] });
    expect(cards()).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(cards()).toHaveLength(3));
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
  it('is brought back with a swipe while hidden items show', async () => {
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
    swipe(cards()[0]!.closest('.nr-swipe') as HTMLElement);
    await waitFor(() => expect(cards()[0]).toHaveTextContent('Hidden'));
    swipe(cards()[0]!.closest('.nr-swipe') as HTMLElement);
    await waitFor(() => expect(cards()[0]).not.toHaveTextContent('Hidden'));
    expect((await feed.entry('demo-letter-1'))?.item_hidden).toBe(false);
    // An earlier one too, on its line (spec 139).
    const line = () => pinnedGroup().querySelector('[data-row^="line:"] .nr-swipe') as HTMLElement;
    swipe(line());
    await waitFor(() => expect(line()).toHaveTextContent('Hidden'));
    swipe(line());
    await waitFor(() => expect(line()).not.toHaveTextContent('Hidden'));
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
    await waitFor(() => expect(cards()).toHaveLength(4));
    expect(list.scrollTop).toBe(600);
  });
});
