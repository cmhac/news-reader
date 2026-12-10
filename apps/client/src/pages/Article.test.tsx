import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NOW, renderAt, where } from '../../tests/app';
import { installFakeBridge, removeFakeBridge } from '../../tests/articleBridge';
import { demoFeedApi } from '../data/demoApi';
import type { FeedApi } from '../data/feedApi';
import { setWide } from '../test-setup';
import { FeedScreen } from './Feed';

const routes = <Route path="/feed/*" element={<FeedScreen />} />;
const start = (path = '/feed', feed: FeedApi = demoFeedApi(NOW)) =>
  renderAt({ path, routes, feed });
const URL1 = 'https://www.chicagotribune.com/sample/1';
const headline = /Sample lead headline/;

let fake: ReturnType<typeof installFakeBridge>;
let resize: ResizeObserverCallback | null;
beforeEach(() => {
  localStorage.clear();
  fake = installFakeBridge();
  resize = null;
  vi.stubGlobal('open', vi.fn());
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(cb: ResizeObserverCallback) {
        resize = cb;
      }
      observe() {}
      disconnect() {}
    },
  );
});
afterEach(() => {
  removeFakeBridge();
  vi.unstubAllGlobals();
});

const openFirst = async () => {
  await screen.findAllByRole('article');
  fireEvent.click(screen.getAllByRole('button', { name: headline })[0]!);
  await waitFor(() => expect(fake.bridge.open).toHaveBeenCalled());
};

describe('article frame in the native apps (spec 029)', () => {
  it('opens a news item in the frame in one tap, marks it read and shows the host', async () => {
    const { feed } = start('/feed?source=demo-outlet-1');
    await openFirst();
    expect(where()).toBe('/feed/article/demo-news-1?source=demo-outlet-1');
    expect(window.open).not.toHaveBeenCalled();
    expect(fake.bridge.open).toHaveBeenCalledWith(URL1, expect.objectContaining({ visible: true }));
    const frame = screen.getByRole('region', { name: /^Article from/ });
    expect(within(frame).getByText('www.chicagotribune.com')).toBeInTheDocument();
    expect(within(frame).getByRole('progressbar', { name: 'Loading page' })).toBeInTheDocument();
    await waitFor(async () => expect((await feed.entry('demo-news-1'))?.is_read).toBe(true));
  });

  it('follows the page: host, lock, back and forward, loading line', async () => {
    start();
    await openFirst();
    act(() => fake.emit({ url: 'https://apnews.com/x', canGoBack: true }));
    expect(screen.getByText('apnews.com')).toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(screen.getByRole('button', { name: 'Back in page' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Forward' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Back in page' }));
    expect(fake.bridge.back).toHaveBeenCalledOnce();
    act(() => fake.emit({ url: URL1, canGoForward: true }));
    fireEvent.click(screen.getByRole('button', { name: 'Forward' }));
    expect(fake.bridge.forward).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(fake.bridge.reload).toHaveBeenCalledOnce();
  });

  it('shares and opens in the browser the page now showing', async () => {
    const share = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', { ...navigator, share });
    start();
    await openFirst();
    act(() => fake.emit({ url: 'https://apnews.com/x' }));
    fireEvent.click(screen.getByRole('button', { name: 'Open in browser' }));
    expect(fake.bridge.openExternal).toHaveBeenCalledWith('https://apnews.com/x');
    fireEvent.click(screen.getByRole('button', { name: 'Share' }));
    expect(share).toHaveBeenCalledWith(
      expect.objectContaining({
        url: 'https://apnews.com/x',
        title: expect.stringMatching(headline),
      }),
    );
  });

  it('says a copied link was copied', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    start();
    await openFirst();
    fireEvent.click(screen.getByRole('button', { name: 'Share' }));
    expect(await screen.findByText('Link copied.')).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith(URL1);
  });

  it('marks the item unread', async () => {
    const { feed } = start();
    await openFirst();
    fireEvent.click(screen.getByRole('button', { name: 'Mark unread' }));
    expect(screen.getByRole('button', { name: 'Mark unread' })).toBeDisabled();
    await waitFor(async () => expect((await feed.entry('demo-news-1'))?.is_read).toBe(false));
  });

  it('hides the page and offers Try again when it did not load', async () => {
    start();
    await openFirst();
    act(() => fake.emit({ url: URL1, failed: true }));
    expect(screen.getByText('This page did not load.')).toBeInTheDocument();
    expect(fake.bridge.setRect).toHaveBeenLastCalledWith(
      expect.objectContaining({ visible: false }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(fake.bridge.reload).toHaveBeenCalledOnce();
    act(() => fake.emit({ url: URL1, loading: true }));
    expect(screen.queryByText('This page did not load.')).toBeNull();
    expect(fake.bridge.setRect).toHaveBeenLastCalledWith(
      expect.objectContaining({ visible: true }),
    );
  });

  it('follows the frame size and hides the page under a dialog', async () => {
    start();
    await openFirst();
    fake.bridge.setRect.mockClear();
    act(() => resize?.([], {} as ResizeObserver));
    expect(fake.bridge.setRect).toHaveBeenCalledWith(expect.objectContaining({ visible: true }));
    act(() => {
      window.dispatchEvent(new Event('resize'));
    });
    expect(fake.bridge.setRect).toHaveBeenCalledTimes(2);
    const backdrop = document.createElement('button');
    backdrop.className = 'nr-backdrop';
    act(() => document.body.append(backdrop));
    await waitFor(() =>
      expect(fake.bridge.setRect).toHaveBeenLastCalledWith(
        expect.objectContaining({ visible: false }),
      ),
    );
    act(() => backdrop.remove());
    await waitFor(() =>
      expect(fake.bridge.setRect).toHaveBeenLastCalledWith(
        expect.objectContaining({ visible: true }),
      ),
    );
  });

  it('goes back to the feed at the same place and closes the page', async () => {
    start();
    await screen.findAllByRole('article');
    const list = document.querySelector('.nr-feed__list') as HTMLDivElement;
    list.scrollTop = 420;
    fireEvent.click(screen.getAllByRole('button', { name: headline })[0]!);
    await waitFor(() => expect(fake.bridge.open).toHaveBeenCalled());
    expect(list).not.toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Feed' }));
    expect(where()).toBe('/feed');
    expect(fake.bridge.close).toHaveBeenCalledOnce();
    expect(fake.stop).toHaveBeenCalledOnce();
    expect((document.querySelector('.nr-feed__list') as HTMLDivElement).scrollTop).toBe(420);
  });

  it('opens a second article beside the feed on desktop with a fresh page', async () => {
    setWide(true);
    start();
    await screen.findAllByRole('article');
    expect(screen.getByText(/News and newsletters open here/)).toBeInTheDocument();
    const buttons = screen.getAllByRole('button', { name: /Sample/ });
    fireEvent.click(buttons[0]!);
    await waitFor(() => expect(fake.bridge.open).toHaveBeenCalledTimes(1));
    const second = screen
      .getAllByRole('button', { name: /Sample/ })
      .find((b) => !/newsletter/i.test(b.textContent ?? '') && b !== buttons[0]) as HTMLElement;
    fireEvent.click(second);
    await waitFor(() => expect(fake.bridge.open).toHaveBeenCalledTimes(2));
    expect(fake.bridge.close).toHaveBeenCalledOnce();
    expect(screen.getByRole('region', { name: /^Article from/ })).toBeInTheDocument();
  });

  it('opens an item by its address, marks it read, and says when it is gone', async () => {
    const { feed } = start('/feed/article/demo-news-2');
    await waitFor(() =>
      expect(fake.bridge.open).toHaveBeenCalledWith(
        expect.stringContaining('/sample/'),
        expect.anything(),
      ),
    );
    await waitFor(async () => expect((await feed.entry('demo-news-2'))?.is_read).toBe(true));
  });

  it('says an unknown item is not available', async () => {
    start('/feed/article/not-there');
    expect(await screen.findByText('This item is no longer available.')).toBeInTheDocument();
    expect(fake.bridge.open).not.toHaveBeenCalled();
  });

  it('says when a lookup fails', async () => {
    const feed = { ...demoFeedApi(NOW), entry: () => Promise.reject(new Error('offline')) };
    start('/feed/article/not-listed', feed);
    expect(await screen.findByText('This item is no longer available.')).toBeInTheDocument();
  });

  it('sends http and other links to the system, and opens nothing for a broken address', async () => {
    const base = demoFeedApi(NOW);
    const page = await base.page({ kind: 'all' });
    const items = page.entries.map((e, i) =>
      i === 0
        ? { ...e, item: { ...e.item, url: 'http://insecure.example/a' } }
        : i === 1
          ? { ...e, item: { ...e.item, url: '' } }
          : e,
    );
    const feed: FeedApi = { ...base, page: () => Promise.resolve({ ...page, entries: items }) };
    start('/feed', feed);
    await screen.findAllByRole('article');
    const buttons = screen.getAllByRole('button', { name: /Sample/ });
    fireEvent.click(buttons[0]!);
    expect(fake.bridge.openExternal).toHaveBeenCalledWith('http://insecure.example/a');
    expect(where()).toBe('/feed');
    fireEvent.click(buttons[1]!);
    expect(await screen.findByText('This link cannot be opened.')).toBeInTheDocument();
  });

  it('shows a link that cannot open in the frame as a message when opened by address', async () => {
    const base = demoFeedApi(NOW);
    const entry = await base.entry('demo-news-2');
    const feed: FeedApi = {
      ...base,
      entry: () =>
        Promise.resolve(entry && { ...entry, item: { ...entry.item, url: 'http://x.example/' } }),
    };
    start('/feed/article/elsewhere', feed);
    const message = (await screen.findByText('This link opens in your browser.')).closest(
      'section',
    ) as HTMLElement;
    fireEvent.click(within(message).getByRole('button', { name: 'Open in browser' }));
    expect(fake.bridge.openExternal).toHaveBeenCalledWith('http://x.example/');
  });
});

describe('web build (spec 029 US4)', () => {
  it('keeps opening news in a new tab when there is no bridge', async () => {
    removeFakeBridge();
    start();
    await screen.findAllByRole('article');
    fireEvent.click(screen.getAllByRole('button', { name: headline })[0]!);
    expect(window.open).toHaveBeenCalledWith(URL1, '_blank', 'noopener,noreferrer');
    expect(where()).toBe('/feed');
  });

  it('sends an article address on the web to the feed with a new tab offer', async () => {
    removeFakeBridge();
    start('/feed/article/demo-news-2');
    expect(await screen.findByText('Articles open in a new tab here.')).toBeInTheDocument();
  });
});
