import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { display, NOW, renderAt, where } from '../../tests/app';
import { demoFeedApi } from '../data/demoApi';
import { FeedError, type FeedApi } from '../data/feedApi';
import { BLOCK_ATTR } from '../ereader/useFeedPager';
import { setCoarse, setWide } from '../test-setup';
import { FeedScreen } from './Feed';

// Spec 141: cards of what is trending on Bluesky, and the list each opens.
const MOON = 'Sample Moon Launch';
const LIST = `/feed/trend/demo-trend-1`;
const routes = <Route path="/feed/*" element={<FeedScreen />} />;
const start = ({
  path = '/feed',
  over = {} as Partial<FeedApi>,
  hidden = [] as string[],
  eink = false,
} = {}) => {
  const feed = { ...demoFeedApi(NOW, new Set(hidden), true), ...over };
  return renderAt({
    path,
    routes,
    feed,
    ...(eink ? { display: display({ theme: 'eink' }) } : {}),
  });
};
const card = (name = MOON) => screen.findByRole('region', { name });
const list = () => document.querySelector<HTMLElement>('.nr-trendlist')!;
const inList = () => within(list());
const shown = () =>
  [...list().querySelectorAll('[data-row]')].map((r) => r.getAttribute('data-row'));

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  vi.stubGlobal('open', vi.fn());
});
afterEach(() => {
  setWide(false);
  setCoarse(false);
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('trend cards in the feed', () => {
  it('ends Latest with a card of 3 articles, outlets the reader follows first', async () => {
    const { feed } = start();
    const latest = await screen.findByRole('region', { name: 'Latest' });
    const moon = await within(latest).findByRole('region', { name: MOON });
    expect([...latest.querySelectorAll('[data-row]')].at(-1)).toContainElement(moon);
    expect(within(moon).getAllByRole('article')).toHaveLength(3);
    expect(within(moon).getByText('Trending on Bluesky')).toBeInTheDocument();
    expect(within(moon).getByRole('button', { name: 'All 9 articles' })).toBeInTheDocument();
    // One card a section, and an article has no second card of its own.
    expect(await card('Bus Lane Vote')).toBeInTheDocument();
    const { items } = (await feed.trends())[0]!;
    for (const id of items) expect(document.querySelector(`[data-row="${id}"]`)).toBeNull();
  });

  it('has no line to the whole list when the card shows every article', async () => {
    start();
    const small = await card('Museum Reopening');
    expect(within(small).getAllByRole('article')).toHaveLength(2);
    expect(within(small).queryByRole('button', { name: /^All/ })).toBeNull();
  });

  it('opens an article from its headline, and marks it read', async () => {
    start();
    const first = within(await card()).getAllByRole('article')[0]!;
    fireEvent.click(first.querySelector('.nr-feed-item__open, button')!);
    expect(window.open).toHaveBeenCalled();
    await waitFor(() => expect(first).toHaveAttribute('data-read', 'true'));
  });

  it('shows the feed without cards when what is trending can’t be read', async () => {
    start({ over: { trends: () => Promise.reject(new FeedError('down', false)) } });
    await screen.findByRole('region', { name: 'Latest' });
    expect(screen.queryByText('Trending on Bluesky')).toBeNull();
  });

  it('never waits for what is trending (SC-006)', async () => {
    start({ over: { trends: () => new Promise(() => undefined) } });
    expect(await screen.findByRole('region', { name: 'Latest' })).toBeInTheDocument();
    expect(screen.queryByText('Trending on Bluesky')).toBeNull();
  });

  it('hides an article from its card, and brings it back with Undo', async () => {
    const setHidden = vi.fn(async () => undefined);
    start({ over: { setHidden } });
    const moon = await card();
    const first = moon.querySelector('.nr-feed-item__open')!.textContent;
    fireEvent.contextMenu(moon.querySelector('.nr-feed-item__open')!);
    fireEvent.click(screen.getByRole('button', { name: 'Hide' }));
    await within(moon).findByRole('button', { name: 'All 8 articles' });
    expect(moon.querySelector('.nr-feed-item__open')!.textContent).not.toBe(first);
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await within(moon).findByRole('button', { name: 'All 9 articles' });
    expect(moon.querySelector('.nr-feed-item__open')!.textContent).toBe(first);
    expect(setHidden).toHaveBeenLastCalledWith(expect.any(String), false);
  });
});

describe('a trend’s list', () => {
  it('opens from the name and from the last row, over the feed on a phone, and goes back', async () => {
    start();
    fireEvent.click(within(await card()).getByRole('button', { name: /^Trending on Bluesky/ }));
    expect(where()).toBe(LIST);
    expect(screen.getByRole('heading', { level: 1, name: MOON })).toBeInTheDocument();
    await waitFor(() => expect(shown()).toHaveLength(9));
    expect(inList().getByText('9 articles')).toBeInTheDocument();
    expect(
      inList()
        .getAllByRole('heading', { level: 2 })
        .map((h) => h.textContent),
    ).toEqual(['Outlets you follow', 'Other outlets']);
    fireEvent.click(inList().getByRole('button', { name: 'Back to Feed' }));
    expect(where()).toBe('/feed');
    fireEvent.click(within(await card()).getByRole('button', { name: 'All 9 articles' }));
    expect(where()).toBe(LIST);
  });

  it('is beside the feed on a computer, one heading level down', async () => {
    setWide(true);
    start({ path: LIST });
    expect(await screen.findByRole('heading', { level: 2, name: MOON })).toBeInTheDocument();
    expect(inList().getAllByRole('heading', { level: 3 })).toHaveLength(2);
    expect(await screen.findByRole('region', { name: 'Latest' })).toBeInTheDocument();
  });

  it('hides an article from its menu, here and on the card', async () => {
    setWide(true);
    start({ path: LIST });
    await waitFor(() => expect(shown()).toHaveLength(9));
    fireEvent.click(inList().getAllByRole('button', { name: /^More actions/ })[0]!);
    fireEvent.click(screen.getByRole('button', { name: 'Hide' }));
    await waitFor(() => expect(shown()).toHaveLength(8));
    expect(
      within(await card()).getByRole('button', { name: 'All 8 articles' }),
    ).toBeInTheDocument();
  });

  it('has no headings when every outlet is one the reader follows', async () => {
    const api = demoFeedApi(NOW, new Set(), true);
    const own = (await api.trend('demo-trend-1'))!;
    const entries = own.entries.filter((e) => !e.hidden).slice(0, 1);
    start({ path: LIST, over: { trend: async () => ({ ...own, entries }) } });
    await screen.findByRole('heading', { level: 1, name: MOON });
    expect(inList().queryByRole('heading', { level: 2 })).toBeNull();
    expect(inList().getByText('1 article')).toBeInTheDocument();
  });

  it('says so when it can’t load, and tries again', async () => {
    const api = demoFeedApi(NOW, new Set(), true);
    const trend = vi.fn(api.trend).mockRejectedValueOnce(new FeedError('down', false));
    start({ path: LIST, over: { trend } });
    expect(await screen.findByText('Couldn’t load the articles')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(shown()).toHaveLength(9));
  });

  it('has a plain title when it can’t load a trend with no card', async () => {
    start({ path: '/feed/trend/x', over: { trend: () => Promise.reject(new Error('down')) } });
    expect(await screen.findByText('Couldn’t load the articles')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Trending on Bluesky' })).toBeInTheDocument();
  });

  it('says a trend that is gone has no articles', async () => {
    start({ path: '/feed/trend/gone' });
    expect(await screen.findByText('No articles')).toBeInTheDocument();
  });

  it('drops an answer that comes after the reader left', async () => {
    const answers: ((ok: boolean) => void)[] = [];
    const trend = () =>
      new Promise<null>((resolve, reject) => {
        answers.push((ok) => (ok ? resolve(null) : reject(new FeedError('x', false))));
      });
    for (const ok of [true, false]) {
      const view = start({ path: LIST, over: { trend } });
      await waitFor(() => expect(answers.length).toBeGreaterThan(0));
      view.unmount();
      await act(async () => answers.splice(0).forEach((answer) => answer(ok)));
    }
    expect(document.querySelector('.nr-trendlist')).toBeNull();
  });
});

describe('a trend’s pages in E-reader', () => {
  const rect = (top: number, height: number) =>
    ({
      top,
      bottom: top + height,
      left: 0,
      right: 400,
      width: 400,
      height,
      x: 0,
      y: top,
    }) as DOMRect;
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return this.classList.contains('nr-feed__scroll') ? 500 : 0;
    });
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      if (!this.hasAttribute(BLOCK_ATTR)) return rect(0, 500);
      const all = [...this.parentElement!.querySelectorAll(`:scope > [${BLOCK_ATTR}]`)];
      return rect(all.indexOf(this) * 200, 200);
    });
  });
  const bar = () => screen.getByRole('navigation', { name: 'Trend pages' });
  const pageIs = (n: number) =>
    waitFor(() => expect(within(bar()).getByText(`Page ${n}`)).toBeInTheDocument());
  const scroller = () => list().querySelector<HTMLElement>('.nr-feed__scroll')!;

  it('turns with the buttons, keys, edge taps and swipes', async () => {
    start({ path: LIST, eink: true });
    await waitFor(() => expect(shown()).toHaveLength(2));
    fireEvent.click(within(bar()).getByRole('button', { name: 'Next' }));
    await pageIs(2);
    fireEvent.click(within(bar()).getByRole('button', { name: 'Previous' }));
    await pageIs(1);
    fireEvent.keyDown(window, { key: 'PageDown' });
    await pageIs(2);
    fireEvent.keyDown(window, { key: 'PageUp', altKey: true });
    fireEvent.keyDown(window, { key: 'a' });
    await pageIs(2);
    fireEvent.click(scroller(), { clientX: 10, detail: 1 });
    await pageIs(1);
    fireEvent.click(scroller(), { clientX: 200, detail: 1 });
    await pageIs(1);
    const swipe = (from: number, to: number) => {
      fireEvent.touchStart(scroller(), { touches: [{ clientX: from, clientY: 100 }] });
      fireEvent.touchEnd(scroller(), { changedTouches: [{ clientX: to, clientY: 100 }] });
    };
    swipe(300, 100);
    await pageIs(2);
    swipe(300, 290);
    fireEvent.touchEnd(scroller(), { changedTouches: [{ clientX: 0, clientY: 100 }] });
    await pageIs(2);
  });

  it('leaves the keys to an open menu, and a tap on More to the menu', async () => {
    setWide(true);
    start({ path: LIST, eink: true });
    await waitFor(() => expect(shown()).toHaveLength(2));
    fireEvent.click(inList().getAllByRole('button', { name: /^More/ })[0]!, {
      clientX: 395,
      detail: 1,
    });
    fireEvent.keyDown(await screen.findByRole('button', { name: 'Hide' }), { key: 'PageDown' });
    await pageIs(1);
  });

  it('turns beside the feed only from inside, where the feed’s pages stay', async () => {
    setWide(true);
    start({ path: LIST, eink: true });
    await waitFor(() => expect(shown()).toHaveLength(2));
    fireEvent.keyDown(window, { key: 'PageDown' });
    await pageIs(1);
    fireEvent.keyDown(within(bar()).getByRole('button', { name: 'Next' }), { key: 'PageDown' });
    await pageIs(2);
  });
});
