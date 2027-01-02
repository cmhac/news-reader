import { Capacitor } from '@capacitor/core';
import type { FeedEntry } from '@news-reader/contracts';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NOW, display, renderAt, where } from '../../tests/app';
import { demoFeedApi } from '../data/demoApi';
import { FeedError, type FeedApi } from '../data/feedApi';
import { DEMO_QUEUE, demoQueueApi } from '../data/queueApi';
import { BLOCK_ATTR } from '../ereader/useFeedPager';
import { loadQueue } from '../feed/readQueue';
import { FeedScreen } from '../pages/Feed';
import { SavedScreen } from '../pages/Saved';
import { setCoarse, setWide } from '../test-setup';

const browser = vi.hoisted(() => ({ open: vi.fn(async () => undefined), addListener: vi.fn() }));
vi.mock('@capacitor/browser', () => ({ Browser: browser }));

const routes = (
  <>
    <Route path="/saved/*" element={<SavedScreen />} />
    <Route path="/feed/*" element={<FeedScreen />} />
  </>
);
const start = (
  seed: readonly string[] = DEMO_QUEUE,
  {
    feed = demoFeedApi(NOW),
    path = '/saved/queue',
    theme = 'light',
    shares,
  }: {
    feed?: FeedApi;
    path?: string;
    theme?: 'light' | 'eink';
    shares?: Parameters<typeof renderAt>[0]['shares'];
  } = {},
) => {
  const queue = demoQueueApi(feed, () => NOW, seed);
  const view = renderAt({ path, routes, feed, queue, shares, display: display({ theme }) });
  return { ...view, feed, queue };
};
const loaded = () => screen.findByRole('button', { name: 'Edit' });
const ids = () =>
  [...document.querySelectorAll('[data-row]')].map((r) => r.getAttribute('data-row'));
const openIn = (id: string) =>
  document.querySelector(
    `[data-row="${id}"] :is(.nr-feed-item__open, .nr-queue__open)`,
  ) as HTMLElement;
const menuOf = (id: string) => {
  fireEvent.contextMenu(openIn(id));
  return within(screen.getByRole('dialog', { name: /^Actions for/ }));
};
const pick = (id: string, name: string) =>
  fireEvent.click(menuOf(id).getByRole('button', { name }));
const [news, letter, news2] = DEMO_QUEUE as readonly [string, string, string];

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal(
    'open',
    vi.fn(() => ({})),
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  setWide(false);
  setCoarse(false);
});

describe('Queue page (spec 149 US3)', () => {
  it('has the next item as a card and the others numbered from 2', async () => {
    start();
    expect(screen.getByRole('status', { name: /Loading/ })).toBeInTheDocument();
    await loaded();
    expect(ids()).toEqual(DEMO_QUEUE);
    expect(screen.getAllByRole('article')).toHaveLength(1);
    expect(screen.queryByText('In queue')).toBeNull();
    expect([...document.querySelectorAll('.nr-queue__number')].map((n) => n.textContent)).toEqual([
      '2',
      '3',
      '4',
      '5',
    ]);
    expect(screen.getByText('5 items')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^More actions/ })).toBeNull();
  });

  it('leaves out a picture that cannot be loaded', async () => {
    start();
    await loaded();
    const picture = document.querySelector('.nr-queue__picture') as HTMLElement;
    const before = document.querySelectorAll('.nr-queue__picture').length;
    fireEvent.error(picture);
    expect(document.querySelectorAll('.nr-queue__picture')).toHaveLength(before - 1);
  });

  it('goes back to Collections, or to the feed it was opened from', async () => {
    const first = start([news], { path: '/feed' });
    fireEvent.click(await screen.findByRole('button', { name: /^In your queue/ }));
    await loaded();
    fireEvent.click(screen.getByRole('button', { name: 'Back to Feed' }));
    expect(where()).toBe('/feed');
    await act(async () => undefined);
    first.unmount();
    start();
    await loaded();
    fireEvent.click(screen.getByRole('button', { name: 'Back to Collections' }));
    expect(where()).toBe('/saved');
    await act(async () => undefined);
  });

  it('opens an article, which leaves the queue, and Undo puts it back', async () => {
    const { feed, queue } = start();
    const setRead = vi.spyOn(feed, 'setRead');
    await loaded();
    fireEvent.click(openIn(news));
    expect(window.open).toHaveBeenCalled();
    expect(setRead).toHaveBeenCalledWith(news, true);
    expect(ids()[0]).toBe(letter);
    const bar = screen.getByText('Read and removed from queue').closest('div') as HTMLElement;
    fireEvent.click(within(bar).getByRole('button', { name: 'Undo' }));
    expect(ids()).toEqual(DEMO_QUEUE);
    await waitFor(async () =>
      expect((await queue.list()).map((e) => e.id)).toEqual([...DEMO_QUEUE]),
    );
  });

  it('keeps a read mark it could not send', async () => {
    const { feed } = start();
    vi.spyOn(feed, 'setRead').mockRejectedValue(new FeedError('offline', true));
    await loaded();
    pick(news, 'Mark read');
    await waitFor(() => expect(loadQueue()).toEqual({ [news]: 'read' }));
  });

  it('marks unread what was read before, and keeps it', async () => {
    const feed = demoFeedApi(NOW);
    await feed.setRead(news2, true);
    start(DEMO_QUEUE, { feed });
    const setRead = vi.spyOn(feed, 'setRead');
    await loaded();
    pick(news2, 'Mark unread');
    expect(setRead).toHaveBeenCalledWith(news2, false);
    expect(ids()).toContain(news2);
    expect(menuOf(news2).getByRole('button', { name: 'Mark read' })).toBeInTheDocument();
  });

  it('says when a link cannot be opened', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    browser.open.mockRejectedValueOnce(new Error('no'));
    start();
    await loaded();
    fireEvent.click(openIn(news));
    expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t open this link');
  });

  it('keeps an article whose link is no web address', async () => {
    const feed = demoFeedApi(NOW);
    const { entry } = feed;
    feed.entry = async (id) => {
      const found = await entry(id);
      return found && id === news ? { ...found, item: { ...found.item, url: 'nope' } } : found;
    };
    start(DEMO_QUEUE, { feed });
    await loaded();
    fireEvent.click(openIn(news));
    expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t open this link');
    expect(ids()).toContain(news);
  });

  it('offers Open in the phone app, where there are no tabs', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    start();
    await loaded();
    expect(menuOf(news).getByRole('button', { name: 'Open' })).toBeInTheDocument();
  });

  it('removes an item from its menu or with a swipe right', async () => {
    setCoarse(true);
    start();
    await loaded();
    pick(news2, 'Remove from queue');
    expect(ids()).not.toContain(news2);
    const row = openIn(letter).closest('.nr-swipe') as HTMLElement;
    Object.defineProperty(row, 'offsetWidth', { value: 300 });
    fireEvent.touchStart(row, { touches: [{ clientX: 100, clientY: 0 }] });
    fireEvent.touchMove(row, { touches: [{ clientX: 250, clientY: 0 }] });
    fireEvent.touchEnd(row);
    expect(ids()).not.toContain(letter);
    expect(screen.getByText('Removed from queue')).toBeInTheDocument();
  });

  it('has ⋯ on every row and the queue button on the card on a computer', async () => {
    setWide(true);
    start();
    await loaded();
    expect(screen.getByText('Nothing selected')).toBeInTheDocument();
    const more = screen.getAllByRole('button', { name: /^More actions for/ });
    expect(more).toHaveLength(5);
    fireEvent.click(more[1]!);
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: /^Remove from queue:/ }));
    expect(ids()).toHaveLength(4);
  });

  it('opens the menu with the keyboard', async () => {
    start();
    await loaded();
    fireEvent.keyDown(openIn(letter), { key: 'a' });
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.keyDown(openIn(letter), { key: 'F10', shiftKey: true });
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    fireEvent.keyDown(openIn(letter), { key: 'ContextMenu' });
    fireEvent.click(menuOf(letter).getByRole('button', { name: 'Open' }));
    expect(where()).toBe(`/saved/queue/letter/${letter}`);
    await act(async () => undefined);
  });

  it('says how to add something on each device', async () => {
    const how = async (text: string, theme: 'light' | 'eink' = 'light') => {
      const { unmount } = start([], { theme });
      expect(await screen.findByText('Nothing in your queue')).toBeInTheDocument();
      expect(screen.getByText(text)).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
      unmount();
    };
    await how('Press and hold anything in your feed to add it');
    setCoarse(true);
    await how('Swipe right on anything in your feed to add it');
    await how('Press and hold anything in your feed to add it', 'eink');
    setCoarse(false);
    setWide(true);
    await how('Choose the queue button on anything in your feed');
  });

  it('reads the queue again when the window gets the focus', async () => {
    const { queue } = start();
    await loaded();
    await queue.remove(news);
    fireEvent.focus(window);
    await waitFor(() => expect(ids()).not.toContain(news));
  });

  it('offers Try again when the queue cannot be loaded', async () => {
    const feed = demoFeedApi(NOW);
    const { entry } = feed;
    feed.entry = async () => {
      throw new FeedError('offline', true);
    };
    start(DEMO_QUEUE, { feed });
    expect(await screen.findByText('Couldn’t load your queue')).toBeInTheDocument();
    expect(screen.getByText(/You’re offline/)).toBeInTheDocument();
    feed.entry = entry;
    fireEvent.click(screen.getByRole('button', { name: /Try again/ }));
    await loaded();
  });
});

describe('Queue page: saving and sharing (spec 149 FR-020)', () => {
  it('saves and unsaves without changing the queue', async () => {
    const { feed } = start();
    const setSaved = vi.spyOn(feed, 'setSaved');
    await loaded();
    pick(news, 'Save');
    expect(screen.getByText('Saved')).toBeInTheDocument();
    expect(setSaved).toHaveBeenLastCalledWith(news, true);
    pick(news, 'Unsave');
    expect(screen.getByText('Removed from All')).toBeInTheDocument();
    expect(setSaved).toHaveBeenLastCalledWith(news, false);
    expect(ids()).toEqual(DEMO_QUEUE);
  });

  it('puts a failed save back', async () => {
    const { feed } = start();
    await loaded();
    vi.spyOn(feed, 'setSaved').mockRejectedValue(new Error('no'));
    pick(news, 'Save');
    expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t save. Try again.');
    expect(menuOf(news).getByRole('button', { name: 'Save' })).toBeInTheDocument();
  });

  it('files an item in a collection, which saves it', async () => {
    start();
    await loaded();
    pick(news, 'Add to collection…');
    const sheet = within(screen.getByRole('dialog', { name: 'Add to collection' }));
    fireEvent.click(await sheet.findByRole('checkbox', { name: /Weekend/ }));
    await act(async () => undefined);
    fireEvent.click(sheet.getByRole('button', { name: 'Done' }));
    expect(menuOf(news).getByRole('button', { name: 'Unsave' })).toBeInTheDocument();
  });

  it('asks before unsaving a newsletter that only saving keeps', async () => {
    const feed = demoFeedApi(NOW);
    const { entry } = feed;
    let gone = false;
    feed.entry = async (id) => {
      const found = await entry(id);
      if (id !== letter) return found;
      return gone ? null : { ...found!, saved_at: NOW.toISOString(), sender_followed: false };
    };
    feed.savedEntry = async () => null;
    const setSaved = vi.spyOn(feed, 'setSaved').mockRejectedValueOnce(new Error('no'));
    start(DEMO_QUEUE, { feed });
    await loaded();
    const answer = async (name: RegExp) => {
      pick(letter, 'Unsave');
      await act(async () =>
        fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name })),
      );
      expect(screen.queryByRole('alertdialog')).toBeNull();
    };
    await answer(/Cancel/);
    expect(setSaved).not.toHaveBeenCalled();
    await answer(/^(?!Cancel)/);
    expect(screen.getByRole('alert')).toHaveTextContent('Couldn’t save. Try again.');
    gone = true;
    await answer(/^(?!Cancel)/);
    expect(screen.getByText('Newsletter deleted')).toBeInTheDocument();
    await waitFor(() => expect(ids()).not.toContain(letter));
  });

  it('shares an article, and says what happened', async () => {
    start();
    await loaded();
    const writeText = vi.fn(async () => undefined);
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    pick(news, 'Share');
    expect(await screen.findByText('Link copied')).toBeInTheDocument();
    writeText.mockRejectedValue(new Error('no'));
    pick(news, 'Share');
    expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t share the link');
    vi.stubGlobal('navigator', { ...navigator, share: vi.fn(async () => undefined) });
    pick(news, 'Share');
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    expect(screen.queryByText('Link copied')).toBeNull();
  });

  it('shares a newsletter by its public link, and stops', async () => {
    const shares = {
      link: vi.fn(async () => 'token' as string | null),
      create: vi.fn(async () => 'token'),
      remove: vi.fn(async () => undefined),
    } as unknown as NonNullable<Parameters<typeof renderAt>[0]['shares']>;
    start(DEMO_QUEUE, { shares });
    await loaded();
    vi.stubGlobal('navigator', {
      ...navigator,
      clipboard: { writeText: vi.fn(async () => undefined) },
    });
    const row = async (name: string) => {
      const menu = menuOf(letter);
      fireEvent.click(await menu.findByRole('button', { name }));
      await act(async () => undefined);
    };
    await row('Share public link');
    expect(screen.getByText(/link copied/i)).toBeInTheDocument();
    await row('Stop sharing');
    expect(shares.remove).toHaveBeenCalledWith(letter);
    vi.mocked(shares.remove).mockRejectedValue(new Error('no'));
    await row('Stop sharing');
    expect(screen.getByRole('alert')).toHaveTextContent('Couldn’t save. Try again.');
    vi.mocked(shares.link).mockRejectedValue(new Error('no'));
    vi.mocked(shares.create).mockRejectedValue(new Error('no'));
    await row('Share');
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });
});

describe('Queue page: an open newsletter (spec 149)', () => {
  const openLetter = async (wide = false) => {
    setWide(wide);
    const all = start();
    await loaded();
    fireEvent.click(openIn(letter));
    await screen.findByTitle(/^Newsletter:/);
    return all;
  };
  const choose = async (name: string) => {
    fireEvent.click(document.querySelector('.nr-frame .nr-action-menu__button')!);
    fireEvent.click(await screen.findByRole('menuitem', { name }));
  };

  it('leaves when it is read, and says so once the reader is back', async () => {
    await openLetter();
    await choose('Mark read');
    expect(screen.queryByText('Read and removed from queue')).toBeNull();
    expect(screen.getByTitle(/^Newsletter:/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Back to queue' }));
    expect(where()).toBe('/saved/queue');
    expect(screen.getByText('Read and removed from queue')).toBeInTheDocument();
    expect(ids()).not.toContain(letter);
  });

  it('can be taken out, saved and filed while it is open', async () => {
    await openLetter(true);
    await choose('Remove from queue');
    expect(screen.getByText('Removed from queue')).toBeInTheDocument();
    await choose('Add to queue');
    expect(ids().at(-1)).toBe(letter);
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Saved')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Save', pressed: true }));
    await waitFor(() => expect(screen.queryByText('Add to collection')).toBeNull());
    await choose('Add to collection…');
    expect(screen.getByRole('dialog', { name: 'Add to collection' })).toBeInTheDocument();
    await act(async () => undefined);
  });

  it('closes when its sender is stopped', async () => {
    const { feed } = await openLetter();
    const { entry } = feed;
    await choose('Stop following');
    feed.entry = async (id) => (id === letter ? null : entry(id));
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: /^Stop/ }));
    await waitFor(() => expect(where()).toBe('/saved/queue'));
    await waitFor(() => expect(ids()).not.toContain(letter));
  });
});

describe('Queue page: reading again and deleting (spec 149)', () => {
  const openRead = async (over: Partial<FeedEntry>) => {
    const feed = demoFeedApi(NOW);
    const { entry } = feed;
    let gone = false;
    feed.entry = async (id) => {
      const found = await entry(id);
      if (id !== letter) return found;
      return gone ? null : { ...(found as FeedEntry), ...over };
    };
    feed.savedEntry = async () => null;
    start(DEMO_QUEUE, { feed });
    await loaded();
    fireEvent.click(openIn(letter));
    await screen.findByTitle(/^Newsletter:/);
    return { remove: () => (gone = true) };
  };

  const readToEnd = async () => {
    // jsdom loads no pictures, so checking them ends at its 8 s limit.
    await act(async () => vi.advanceTimersByTimeAsync(9_000));
    const shown = screen.getByTitle(/^Newsletter:/) as HTMLIFrameElement;
    const doc = shown.contentDocument as Document;
    const el = { scrollTop: 0, scrollHeight: 400, clientHeight: 500 };
    Object.defineProperty(doc, 'scrollingElement', { configurable: true, value: el });
    await act(async () => void fireEvent.load(shown));
    await act(async () => vi.advanceTimersByTimeAsync(8_000));
  };

  it('leaves when a newsletter read before is read again', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await openRead({ is_read: true });
    await readToEnd();
    fireEvent.click(screen.getByRole('button', { name: 'Back to queue' }));
    expect(screen.getByText('Read and removed from queue')).toBeInTheDocument();
    expect(ids()).not.toContain(letter);
  });

  it('leaves when it is read again from Saved', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const feed = demoFeedApi(NOW);
    await feed.setRead('demo-letter-4', true);
    const { queue } = start(DEMO_QUEUE, { feed, path: '/saved/all' });
    const row = () =>
      document.querySelector('[data-row="demo-letter-4"] .nr-feed-item__open') as HTMLElement;
    await waitFor(() => expect(row()).toHaveAccessibleName(/queue/i));
    fireEvent.click(row());
    await screen.findByTitle(/^Newsletter:/);
    await readToEnd();
    await waitFor(async () =>
      expect((await queue.list()).map((e) => e.id)).not.toContain('demo-letter-4'),
    );
  });

  it('closes when unsaving deletes it', async () => {
    const { remove } = await openRead({ saved_at: NOW.toISOString(), sender_followed: false });
    fireEvent.click(screen.getByRole('button', { name: 'Save', pressed: true }));
    remove();
    fireEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: /^(?!Cancel)/ }),
    );
    expect(await screen.findByText('Newsletter deleted')).toBeInTheDocument();
    expect(where()).toBe('/saved/queue');
    await waitFor(() => expect(ids()).not.toContain(letter));
  });
});

describe('Queue page in Edit mode (spec 149 US4)', () => {
  it('swaps the page for short rows, and ends with Done', async () => {
    start();
    fireEvent.click(await loaded());
    expect(screen.queryByRole('article')).toBeNull();
    expect(screen.getAllByRole('listitem')).toHaveLength(5);
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.getByRole('article')).toBeInTheDocument();
  });

  it('ends with the last item, and stays ended after Undo', async () => {
    start([news]);
    fireEvent.click(await loaded());
    fireEvent.click(screen.getByRole('button', { name: /^Remove/ }));
    expect(screen.getByText('Nothing in your queue')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Queue' })).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument();
  });
});

describe('Queue page in E-reader (spec 149)', () => {
  // Every row is 200 px tall and the list 500 px: two rows a page.
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return this.classList.contains('nr-feed__scroll') ? 500 : 0;
    });
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      const at = [...document.querySelectorAll(`[${BLOCK_ATTR}]`)].indexOf(this);
      const top = Math.max(0, at) * 200;
      const height = at < 0 ? 500 : 200;
      return { top, height, bottom: top + height, left: 0, right: 400, width: 400 } as DOMRect;
    });
  });
  const pageIs = (n: number) => expect(screen.getByText(`Page ${n}`)).toBeInTheDocument();

  it('turns pages of whole rows with the buttons and the keys', async () => {
    start(DEMO_QUEUE, { theme: 'eink' });
    await loaded();
    await waitFor(() => expect(ids()).toEqual(DEMO_QUEUE.slice(0, 2)));
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(ids()).toEqual(DEMO_QUEUE.slice(2, 4));
    pageIs(2);
    fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
    pageIs(1);
    fireEvent.keyDown(window, { key: 'PageDown' });
    pageIs(2);
    fireEvent.keyDown(window, { key: 'PageUp', ctrlKey: true });
    fireEvent.keyDown(window, { key: 'a' });
    pageIs(2);
    fireEvent.keyDown(document.body, { key: 'PageUp' });
    pageIs(1);
  });

  it('follows an item moved to the next page', async () => {
    start(DEMO_QUEUE, { theme: 'eink' });
    fireEvent.click(await loaded());
    await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(2));
    const second = document.querySelectorAll('.nr-queueedit__row')[1] as HTMLElement;
    const title = second.querySelector('.nr-queueedit__title')!.textContent as string;
    fireEvent.click(within(second).getByRole('button', { name: `Move ${title} down` }));
    await waitFor(() => pageIs(2));
    expect(screen.getByRole('button', { name: `Move ${title} down` })).toHaveFocus();
  });
});
