import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NOW, display, renderAt, where } from '../../tests/app';
import { demoFeedApi } from '../data/demoApi';
import { BLOCK_ATTR } from '../ereader/useFeedPager';
import { setCoarse, setScreen, setWide } from '../test-setup';
import { FeedScreen } from './Feed';

// Spec 087: in E-reader (stored eink) the feed turns pages of whole rows. jsdom has no layout, so
// every row is 200 px tall and the list 500 px: two rows a page.
const ROW = 200;
const LIST = 500;
const rect = (top: number, height: number, left = 0, width = 400) =>
  ({
    top,
    bottom: top + height,
    left,
    right: left + width,
    width,
    height,
    x: left,
    y: top,
  }) as DOMRect;

beforeEach(() => {
  // The sample feed's day, so its items are from the last 24 hours (spec 137).
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  localStorage.clear();
  vi.stubGlobal('open', vi.fn());
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    return this.classList.contains('nr-feed__scroll') ? LIST : 0;
  });
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    if (this.hasAttribute(BLOCK_ATTR)) {
      const blocks = [...(this.parentElement?.querySelectorAll(`:scope > [${BLOCK_ATTR}]`) ?? [])];
      return rect(blocks.indexOf(this) * ROW, ROW);
    }
    return rect(0, LIST);
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  setCoarse(false);
  setWide(false);
});

const routes = <Route path="/feed/*" element={<FeedScreen />} />;
const start = (theme: 'eink' | 'light' = 'eink', path = '/feed') =>
  renderAt({ path, routes, feed: demoFeedApi(NOW), display: display({ theme }) });
const rows = () =>
  [...document.querySelectorAll(`[${BLOCK_ATTR}]`)].map((b) => b.getAttribute(BLOCK_ATTR));
const bar = () => screen.getByRole('navigation', { name: 'Feed pages' });
const list = () => document.querySelector('.nr-feed__scroll') as HTMLElement;
const pageIs = (n: number) => expect(within(bar()).getByText(`Page ${n}`)).toBeInTheDocument();

describe('feed in E-reader (spec 087)', () => {
  const topicBar = () => screen.getByRole('navigation', { name: 'Topics' });
  const tab = (name: string) => within(topicBar()).getByRole('button', { name });
  const current = () => topicBar().querySelector('[aria-current]')?.textContent;

  it('has the topics between Newer and Older on a phone held sideways (spec 148)', async () => {
    setScreen([832, 384], [832, 384]);
    start();
    await screen.findByRole('navigation', { name: 'Feed pages' });
    expect(bar()).toContainElement(topicBar());
    expect(within(bar()).getByText('Page 1')).toHaveClass('nr-sr-only');
    act(() => setScreen([384, 832], [384, 832]));
    expect(bar()).not.toContainElement(topicBar());
    expect(topicBar()).toBeInTheDocument();
    pageIs(1);
    expect(within(bar()).getByText('Page 1')).toHaveClass('nr-pagebar__page');
  });

  it('shows only the rows that fit, with a page bar that turns forward and back', async () => {
    start();
    await screen.findByRole('navigation', { name: 'Feed pages' });
    pageIs(1);
    expect(rows()).toEqual(['demo-letter-1', 'demo-letter-2']);
    expect(screen.getByRole('heading', { name: 'Newsletters 3 unread' })).toBeInTheDocument();
    expect(within(bar()).getByRole('button', { name: 'Newer' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Show older items' })).toBeNull();
    fireEvent.click(within(bar()).getByRole('button', { name: 'Older' }));
    pageIs(2);
    expect(rows()).toEqual(['demo-letter-4', 'line:demo-letter-3']);
    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent('Earlier');
    const turn = (name: string, times: number) => {
      for (let n = 0; n < times; n += 1)
        fireEvent.click(within(bar()).getByRole('button', { name }));
    };
    turn('Older', 2);
    expect(rows()).toEqual(['line:demo-letter-7', 'all-letters']);
    turn('Older', 1);
    // A part's heading is on the page of its first item (specs 137, 139).
    expect(rows()[0]).toBe('demo-news-1');
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Articles');
    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent('Latest');
    turn('Newer', 4);
    pageIs(1);
  });

  it('turns on edge taps but not on keyboard clicks or taps in the middle', async () => {
    start();
    await screen.findByRole('navigation', { name: 'Feed pages' });
    const row = () => document.querySelector(`[${BLOCK_ATTR}] [data-row]`) as HTMLElement;
    fireEvent.click(row(), { clientX: 395, detail: 1 });
    pageIs(2);
    fireEvent.click(row(), { clientX: 200, detail: 1 });
    fireEvent.click(row(), { clientX: 395, detail: 0 });
    // Not on a banner or notice above the rows.
    const banner = document.createElement('p');
    list().prepend(banner);
    fireEvent.click(banner, { clientX: 395, detail: 1 });
    banner.remove();
    pageIs(2);
    // The list's own margin counts.
    fireEvent.click(list(), { clientX: 395, detail: 1 });
    pageIs(3);
    fireEvent.click(row(), { clientX: 5, detail: 1 });
    fireEvent.click(row(), { clientX: 5, detail: 1 });
    pageIs(1);
  });

  it('never turns on an item’s ⋯ button near the edge (wide layouts)', async () => {
    setWide(true);
    start();
    await screen.findByRole('navigation', { name: 'Feed pages' });
    fireEvent.click(within(bar()).getByRole('button', { name: 'Older' }));
    const more = document.querySelector(`[${BLOCK_ATTR}] .nr-feed-item__more`) as HTMLElement;
    fireEvent.click(more, { clientX: 395, detail: 1 });
    pageIs(2);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('turns on sideways swipes, without the hide swipe on touch screens', async () => {
    setCoarse(true);
    start();
    await screen.findByRole('navigation', { name: 'Feed pages' });
    expect(document.querySelector('.nr-swipe')).toBeNull();
    fireEvent.touchStart(list(), { touches: [{ clientX: 300, clientY: 100 }] });
    fireEvent.touchMove(list(), { touches: [{ clientX: 200, clientY: 105 }] });
    fireEvent.touchEnd(list(), { changedTouches: [{ clientX: 200, clientY: 105 }] });
    pageIs(2);
    // On page 2 a downward pull does not check for new items.
    fireEvent.touchStart(list(), { touches: [{ clientX: 100, clientY: 100 }] });
    fireEvent.touchMove(list(), { touches: [{ clientX: 100, clientY: 300 }] });
    expect(screen.queryByText(/Pull to check|Release to check/)).toBeNull();
    fireEvent.touchEnd(list(), { changedTouches: [{ clientX: 100, clientY: 300 }] });
    fireEvent.touchStart(list(), { touches: [{ clientX: 100, clientY: 100 }] });
    fireEvent.touchEnd(list(), { changedTouches: [{ clientX: 200, clientY: 100 }] });
    pageIs(1);
  });

  it('turns on page keys and moves focus to the first item, but not in fields or with modifiers', async () => {
    start();
    await screen.findByRole('navigation', { name: 'Feed pages' });
    fireEvent.keyDown(window, { key: 'PageDown' });
    pageIs(2);
    await waitFor(() =>
      expect(document.activeElement?.closest(`[${BLOCK_ATTR}]`)?.getAttribute(BLOCK_ATTR)).toBe(
        'demo-letter-4',
      ),
    );
    fireEvent.keyDown(window, { key: 'PageDown', ctrlKey: true });
    fireEvent.keyDown(window, { key: 'Enter' });
    const field = document.createElement('input');
    document.body.append(field);
    fireEvent.keyDown(field, { key: 'PageDown' });
    field.remove();
    pageIs(2);
    fireEvent.keyDown(window, { key: 'ArrowUp' });
    pageIs(1);
  });

  it('loads more items past the last loaded page and ends with the end note', async () => {
    start();
    await screen.findByRole('navigation', { name: 'Feed pages' });
    for (let n = 0; n < 80; n += 1) {
      const older = within(bar()).getByRole('button', { name: /Older|Loading/ });
      if ((older as HTMLButtonElement).disabled) {
        if (rows().includes('end')) break;
        await waitFor(() =>
          expect(within(bar()).getByRole('button', { name: 'Older' })).toBeEnabled(),
        );
        continue;
      }
      await act(async () => fireEvent.click(older));
    }
    expect(screen.getByText('No more items')).toBeInTheDocument();
    expect(within(bar()).getByRole('button', { name: 'Older' })).toBeDisabled();
  });

  it('has no end note while there are older items to load (spec 137)', async () => {
    vi.setSystemTime(new Date(NOW.getTime() + 48 * 3_600_000));
    const feed = demoFeedApi(NOW);
    let release = () => {};
    let held: Promise<void> | null = null;
    const page: typeof feed.page = async (f, after, o) => {
      await held;
      return feed.page(f, after, { ...o, limit: 10 });
    };
    renderAt({
      path: '/feed',
      routes,
      feed: { ...feed, page },
      display: display({ theme: 'eink' }),
    });
    await screen.findByRole('navigation', { name: 'Feed pages' });
    fireEvent.click(tab('Earlier'));
    expect(current()).toBe('Earlier');
    expect(within(bar()).getByRole('button', { name: 'Older' })).toBeEnabled();
    expect(rows()).not.toContain('end');
    // The button says so while the next ones are on their way.
    held = new Promise<void>((done) => (release = done));
    const older = () => within(bar()).getByRole('button', { name: /Older|Loading…/ });
    for (let n = 0; n < 12 && older().textContent === 'Older'; n += 1) fireEvent.click(older());
    expect(older()).toHaveTextContent('Loading…');
    expect(older()).toBeDisabled();
    await act(async () => release());
    await waitFor(() => expect(older()).toHaveTextContent('Older'));
  });

  it('keeps the page while a newsletter is open', async () => {
    start();
    await screen.findByRole('navigation', { name: 'Feed pages' });
    fireEvent.click(within(bar()).getByRole('button', { name: 'Older' }));
    pageIs(2);
    fireEvent.click(screen.getAllByRole('button', { name: /Sample newsletter issue 4/ })[0]!);
    await waitFor(() => expect(where()).toMatch(/\/feed\/letter\/demo-letter-4/));
    expect(await screen.findByText(/^Page 1 of/)).toBeInTheDocument();
    // A one-page letter: Next reads "Back to feed".
    fireEvent.click(
      within(screen.getByRole('navigation', { name: 'Newsletter pages' })).getByRole('button', {
        name: 'Back to feed',
      }),
    );
    await waitFor(() => expect(where()).toBe('/feed'));
    pageIs(2);
  });

  it('shows no page bar in Light, and none when the feed is empty', async () => {
    start('light');
    await screen.findAllByRole('article');
    expect(screen.queryByRole('navigation', { name: 'Feed pages' })).toBeNull();
    expect(rows()).toEqual([]);
  });

  it('turns to a part from the topic bar, and marks the part on the page (spec 137)', async () => {
    start();
    await screen.findByRole('navigation', { name: 'Feed pages' });
    expect(current()).toBe('Newsletters');
    fireEvent.click(tab('Family'));
    expect(rows()).toContain('demo-news-19');
    expect(current()).toBe('Family');
    fireEvent.click(tab('Latest'));
    expect(rows()[0]).toBe('demo-news-1');
    pageIs(5);
    expect(current()).toBe('Latest');
    fireEvent.click(within(bar()).getByRole('button', { name: 'Older' }));
    expect(current()).toBe('Latest');
    fireEvent.click(within(bar()).getByRole('button', { name: 'Newer' }));
    expect(current()).toBe('Latest');
    // Its first item shares a page with the last of Latest; the tab picked is still the one marked.
    const next = within(topicBar()).getAllByRole('button')[2]!;
    fireEvent.click(next);
    expect(rows()).toEqual(['demo-news-6', expect.stringMatching(/^demo-news-/)]);
    expect(current()).toBe(next.textContent);
    fireEvent.click(tab('Family'));
    fireEvent.click(tab('Family'));
    expect(current()).toBe('Family');
  });

  it('has a topic’s own feed on pages, and comes back to the page it was opened from', async () => {
    start();
    await screen.findByRole('navigation', { name: 'Feed pages' });
    fireEvent.click(tab('Family'));
    const before = rows();
    const page = within(bar()).getByText(/^Page /).textContent;
    fireEvent.click(within(list()).getByRole('button', { name: 'Family' }));
    await waitFor(() => expect(where()).toBe('/feed?topic=family'));
    await waitFor(() => expect(rows()[0]).toBe('demo-news-19'));
    fireEvent.click(within(bar()).getByRole('button', { name: 'Older' }));
    pageIs(2);
    fireEvent.click(screen.getByRole('button', { name: /^Back/ }));
    await waitFor(() => expect(rows()).toEqual(before));
    expect(within(bar()).getByText(/^Page /).textContent).toBe(page);
  });
});
