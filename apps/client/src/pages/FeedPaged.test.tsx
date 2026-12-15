import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NOW, display, renderAt, where } from '../../tests/app';
import { demoFeedApi } from '../data/demoApi';
import { BLOCK_ATTR } from '../ereader/useFeedPager';
import { setCoarse, setWide } from '../test-setup';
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
  it('shows only the rows that fit, with a page bar that turns forward and back', async () => {
    start();
    await screen.findByRole('navigation', { name: 'Feed pages' });
    pageIs(1);
    expect(rows()).toEqual(['pin:demo-letter-1', 'pin:demo-letter-2']);
    expect(screen.getByRole('heading', { name: /Unread newsletters/ })).toBeInTheDocument();
    expect(within(bar()).getByRole('button', { name: 'Newer' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Show older items' })).toBeNull();
    fireEvent.click(within(bar()).getByRole('button', { name: 'Older' }));
    pageIs(2);
    expect(rows()).toEqual(['pin:demo-letter-4', 'demo-news-1']);
    expect(document.querySelectorAll('.nr-feed__day')).toHaveLength(1);
    fireEvent.click(within(bar()).getByRole('button', { name: 'Newer' }));
    pageIs(1);
  });

  it('turns on edge taps but not on keyboard clicks or taps in the middle', async () => {
    start();
    await screen.findByRole('navigation', { name: 'Feed pages' });
    const row = () => document.querySelector(`[${BLOCK_ATTR}] article`) as HTMLElement;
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
    const more = document.querySelector(`[${BLOCK_ATTR}] .nr-feed-item__more`) as HTMLElement;
    fireEvent.click(more, { clientX: 395, detail: 1 });
    pageIs(1);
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
        'pin:demo-letter-4',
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
    expect(screen.getByText('That is everything.')).toBeInTheDocument();
    expect(within(bar()).getByRole('button', { name: 'Older' })).toBeDisabled();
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
});
