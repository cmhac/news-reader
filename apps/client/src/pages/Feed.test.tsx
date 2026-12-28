import { Capacitor } from '@capacitor/core';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NOW, renderAt, where } from '../../tests/app';
import { demoFeedApi, demoNewsletterApi } from '../data/demoApi';
import { demoShareApi, type ShareApi } from '../data/shareApi';
import { FeedError, onlyLetters, type FeedApi } from '../data/feedApi';
import { setWide } from '../test-setup';
import { FeedScreen } from './Feed';

const browser = vi.hoisted(() => ({ open: vi.fn(async () => undefined), addListener: vi.fn() }));
vi.mock('@capacitor/browser', () => ({ Browser: browser }));

const routes = <Route path="/feed/*" element={<FeedScreen />} />;
const start = (path = '/feed', feed: FeedApi = demoFeedApi(NOW)) =>
  renderAt({ path, routes, feed });
const loaded = () => screen.findAllByRole('article');
const headline = /Sample lead headline/;
/** The first item in Latest, under the newsletters (specs 137, 139). */
const firstDated = () =>
  within(screen.getByRole('region', { name: 'Latest' })).getAllByRole('article')[0];

beforeEach(() => {
  // The sample feed's day, so its items are from the last 24 hours (spec 137).
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  localStorage.clear();
  vi.stubGlobal('open', vi.fn());
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  browser.open.mockClear();
});

describe('feed', () => {
  it('shows a skeleton, then items newest first with the unread count and update time', async () => {
    start();
    expect(screen.getByRole('status', { name: 'Loading the feed' })).toBeInTheDocument();
    const items = await loaded();
    // The last 24 hours at once; the sections show 5 items each (spec 137).
    expect(items.length).toBeGreaterThan(20);
    expect(screen.getByRole('heading', { level: 1, name: 'Feed' })).toBeInTheDocument();
    expect(screen.getByText(/\d+ unread newsletters · updated/)).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 2 }).length).toBeGreaterThan(0);
    expect(items[0]).toHaveTextContent(/Unread/);
    expect(items[0]!.closest('section')).toHaveAccessibleName('Newsletters 3 unread');
    expect(firstDated()!.closest('section')).toHaveAccessibleName('Latest');
  });

  it('opens news in a new tab and marks it read', async () => {
    const { feed } = start();
    await loaded();
    fireEvent.click(screen.getAllByRole('button', { name: headline })[0]!);
    expect(window.open).toHaveBeenCalledWith(
      expect.stringContaining('chicagotribune.com'),
      '_blank',
      'noopener,noreferrer',
    );
    await waitFor(async () => expect((await feed.entry('demo-news-1'))?.is_read).toBe(true));
  });

  it('opens news in the browser view on a phone, keeps the feed and marks it read (spec 033)', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    document.documentElement.style.setProperty('--nr-color-ground', '#000000');
    const { feed } = start();
    await loaded();
    fireEvent.click(screen.getAllByRole('button', { name: headline })[0]!);
    await waitFor(() =>
      expect(browser.open).toHaveBeenCalledWith({
        url: expect.stringContaining('chicagotribune.com'),
        toolbarColor: '#000000',
      }),
    );
    expect(window.open).not.toHaveBeenCalled();
    expect(where()).toBe('/feed');
    expect(document.querySelector('.nr-feed__list')).toBeVisible();
    await waitFor(async () => expect((await feed.entry('demo-news-1'))?.is_read).toBe(true));
    fireEvent.contextMenu(screen.getAllByRole('button', { name: headline })[0]!);
    fireEvent.click(screen.getByRole('button', { name: 'Open' }));
    await waitFor(() => expect(browser.open).toHaveBeenCalledTimes(2));
    document.documentElement.style.removeProperty('--nr-color-ground');
  });

  it('says when a phone has no browser to open news', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    browser.open.mockRejectedValueOnce(new Error('No Activity found'));
    start();
    await loaded();
    fireEvent.click(screen.getAllByRole('button', { name: headline })[0]!);
    expect(await screen.findByText('Couldn’t open this link')).toBeInTheDocument();
  });

  it('says when an item has no address it can open', async () => {
    const api = demoFeedApi(NOW);
    const page = api.page.bind(api);
    api.page = async (...args) => {
      const result = await page(...args);
      return {
        ...result,
        entries: result.entries.map((e) =>
          e.id === 'demo-news-1' ? { ...e, item: { ...e.item, url: 'not a url' } } : e,
        ),
      };
    };
    start('/feed', api);
    await loaded();
    fireEvent.click(screen.getAllByRole('button', { name: headline })[0]!);
    expect(await screen.findByText('Couldn’t open this link')).toBeInTheDocument();
    expect(window.open).not.toHaveBeenCalled();
  });

  it('opens an old article address once, marks it read and shows the feed (research R8)', async () => {
    const { feed } = start('/feed/article/demo-news-1?sender=demo-sender-1');
    await waitFor(() => expect(where()).toBe('/feed?sender=demo-sender-1'));
    await waitFor(() =>
      expect(window.open).toHaveBeenCalledWith(
        expect.stringContaining('chicagotribune.com'),
        '_blank',
        'noopener,noreferrer',
      ),
    );
    expect(window.open).toHaveBeenCalledOnce();
    await waitFor(async () => expect((await feed.entry('demo-news-1'))?.is_read).toBe(true));
  });

  it('says when an old article address names nothing', async () => {
    start('/feed/article/missing');
    expect(await screen.findByText('Couldn’t open this link')).toBeInTheDocument();
    expect(where()).toBe('/feed');
  });

  it('says when an old article address cannot be loaded', async () => {
    const api = demoFeedApi(NOW);
    api.entry = () => Promise.reject(new FeedError('offline', true));
    start('/feed/article/demo-news-1', api);
    expect(await screen.findByText('Couldn’t open this link')).toBeInTheDocument();
  });

  it('opens a newsletter in the frame on a phone, then goes back with the filter kept', async () => {
    start('/feed?sender=demo-sender-1');
    await loaded();
    fireEvent.click(screen.getAllByRole('button', { name: /Sample newsletter subject line/ })[0]!);
    expect(where()).toBe('/feed/letter/demo-letter-1?sender=demo-sender-1');
    expect(document.querySelector('.nr-feed__list')).not.toBeVisible();
    const frame = await screen.findByTitle('Newsletter: Sample newsletter subject line');
    expect(frame).toHaveAttribute(
      'sandbox',
      'allow-same-origin allow-popups allow-popups-to-escape-sandbox',
    );
    expect(frame.getAttribute('srcdoc')).not.toContain('<script');
    // Spec 081: pictures load by default, so there are no images choices.
    expect(screen.queryByRole('region', { name: 'Remote images hidden' })).toBeNull();
    // Spec 057: read state lives in the ⋯ menu.
    fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
    // Opening it does not read it (spec 128).
    fireEvent.click(screen.getByRole('menuitem', { name: 'Mark read' }));
    fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
    expect(screen.getByRole('menuitem', { name: 'Mark unread' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
    expect(screen.queryByRole('button', { name: 'Refresh' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Back to feed' }));
    expect(where()).toBe('/feed?sender=demo-sender-1');
  });

  it('opens a newsletter beside the list on a desktop and says nothing is selected otherwise', async () => {
    setWide(true);
    start();
    await loaded();
    // Issue #48: the empty pane says only "Nothing selected".
    expect(screen.getByText('Nothing selected')).toBeInTheDocument();
    expect(screen.queryByText(/Newsletters open here/)).toBeNull();
    fireEvent.click(screen.getAllByRole('button', { name: /Sample newsletter subject line/ })[0]!);
    expect(await screen.findByTitle(/Newsletter:/)).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Feed' })).toBeVisible();
    const letter = screen.getByRole('region', { name: /^Newsletter from/ });
    expect(
      within(letter).getByRole('heading', { level: 2, name: 'Sample newsletter subject line' }),
    ).toBeInTheDocument();
    expect(letter.querySelector('time.nr-letter__date')?.textContent).toMatch(
      /^[A-Z][a-z]+ \d{1,2}, \d{4}$/,
    );
  });

  it('shows the sender and subject without a date while the entry is unknown', async () => {
    const feed = demoFeedApi(NOW);
    const noEntry: FeedApi = {
      ...feed,
      entry: () => Promise.reject(new Error('x')),
      newsletterBody: () => Promise.resolve('<p>Hi</p>'),
    };
    start('/feed/letter/not-listed', noEntry);
    const letter = await screen.findByRole('region', { name: 'Newsletter from Newsletter' });
    expect(await within(letter).findByRole('heading', { level: 1 })).toHaveTextContent(
      'Newsletter',
    );
    expect(letter.querySelector('.nr-frame__sender')).toHaveTextContent('Newsletter');
    const frame = within(letter).getByTitle(/^Newsletter:/);
    const doc = new DOMParser().parseFromString(frame.getAttribute('srcdoc') ?? '', 'text/html');
    expect(doc.querySelector('.nr-letter-head__subject')?.textContent).toBe('Newsletter');
    expect(doc.querySelector('.nr-letter-head__date')).toBeNull();
  });

  it('loads a newsletter opened by its address and leaves it unread (spec 128)', async () => {
    const feed = demoFeedApi(NOW);
    const setRead = vi.spyOn(feed, 'setRead');
    start('/feed/letter/demo-letter-3', feed);
    expect(
      await screen.findByRole('region', { name: 'Newsletter from Platformer' }),
    ).toBeInTheDocument();
    expect(setRead).not.toHaveBeenCalled();
  });

  it('says when a newsletter is gone, and survives failed loads', async () => {
    const feed = demoFeedApi(NOW);
    const broken: FeedApi = {
      ...feed,
      entry: () => Promise.reject(new Error('x')),
      newsletterBody: () => Promise.reject(new Error('x')),
    };
    start('/feed/letter/nope', broken);
    expect(await screen.findByText('This newsletter is no longer available')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Newsletter from Newsletter' })).toBeInTheDocument();
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
    });
    fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Share' }));
    expect(
      await screen.findByText('Link copied. Anyone with it can read this newsletter.'),
    ).toBeInTheDocument();
  });

  it('ignores loads that finish after the frame closed', async () => {
    const feed = demoFeedApi(NOW);
    let finish: () => void = () => {};
    const slow: FeedApi = {
      ...feed,
      entry: (id) => new Promise((r) => (finish = () => void feed.entry(id).then(r))),
      newsletterBody: (id) =>
        new Promise((r) => void feed.newsletterBody(id).then((b) => setTimeout(() => r(b), 20))),
    };
    const failing: FeedApi = {
      ...slow,
      entry: () => new Promise((_, no) => setTimeout(() => no(new Error('x')), 10)),
      newsletterBody: () => new Promise((_, no) => setTimeout(() => no(new Error('x')), 10)),
    };
    const one = start('/feed/letter/demo-letter-1', slow);
    one.unmount();
    finish();
    const two = start('/feed/letter/demo-letter-1', failing);
    two.unmount();
    await act(async () => void (await new Promise((r) => setTimeout(r, 40))));
  });

  it('shares a newsletter’s public link, confirming a copied link (spec 057)', async () => {
    const copied = 'Link copied. Anyone with it can read this newsletter.';
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
    });
    start('/feed/letter/demo-letter-1');
    await screen.findByTitle(/Newsletter:/);
    const share = () => {
      fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
      fireEvent.click(screen.getByRole('menuitem', { name: 'Share public link' }));
    };
    share();
    expect(await screen.findByText(copied)).toBeInTheDocument();
    vi.stubGlobal('navigator', { ...navigator, share: vi.fn().mockResolvedValue(undefined) });
    share();
    await waitFor(() => expect(screen.queryByText(copied)).toBeNull());
  });

  it('stops following from the reading view: back to the feed, its issues gone, said (spec 057)', async () => {
    start('/feed/letter/demo-letter-1');
    await screen.findByTitle(/Newsletter:/);
    fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Stop following' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Stop following Platformer?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Stop following' }));
    expect(await screen.findByText('Stopped following Platformer')).toBeInTheDocument();
    expect(where()).toBe('/feed');
    await loaded();
    expect(screen.queryByRole('button', { name: /Sample newsletter subject line/ })).toBeNull();
  });

  it('shows the filtered empty state for a source with no items', async () => {
    start('/feed?source=demo-outlet-3');
    expect(await screen.findByText('Nothing from Miami Herald yet')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Miami Herald' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'All sources' }));
    expect(where()).toBe('/feed');
  });

  it('feed menu on a newsletter: share its public link, stop sharing, stop following (spec 057)', async () => {
    const copied = 'Link copied. Anyone with it can read this newsletter.';
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
    });
    const { shares } = start();
    await loaded();
    const issue = () => screen.getAllByRole('button', { name: /Sample newsletter issue 2/ })[0]!;
    const menu = async () => {
      fireEvent.contextMenu(issue());
      return screen.findByRole('dialog', { name: /Actions for Sample newsletter issue 2/ });
    };
    fireEvent.click(within(await menu()).getByRole('button', { name: 'Share' }));
    expect(await screen.findByText(copied)).toBeInTheDocument();
    expect(await shares.link('demo-letter-2')).toMatch(/^[0-9a-f]{64}$/);
    const shared = await menu();
    await within(shared).findByRole('button', { name: 'Stop sharing' });
    fireEvent.click(within(shared).getByRole('button', { name: 'Stop sharing' }));
    expect(await screen.findByText('Public link turned off')).toBeInTheDocument();
    expect(await shares.link('demo-letter-2')).toBeNull();
    fireEvent.click(within(await menu()).getByRole('button', { name: 'Stop following' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Stop following Money Stuff?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    fireEvent.click(within(await menu()).getByRole('button', { name: 'Stop following' }));
    fireEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {
        name: 'Stop following',
      }),
    );
    expect(await screen.findByText('Stopped following Money Stuff')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Sample newsletter issue 2/ })).toBeNull();
    expect(where()).toBe('/feed');
  });

  it('feed menu failures alert and change nothing (spec 057)', async () => {
    const shares: ShareApi = {
      link: vi.fn().mockResolvedValue('ab'.repeat(32)),
      create: vi.fn().mockRejectedValue(new Error('x')),
      remove: vi.fn().mockRejectedValue(new Error('x')),
      shared: vi.fn(),
    };
    const senders = demoNewsletterApi(NOW);
    vi.spyOn(senders, 'decide').mockRejectedValue(new Error('offline'));
    renderAt({ path: '/feed', routes, feed: demoFeedApi(NOW), shares, senders });
    await loaded();
    const menu = async () => {
      fireEvent.contextMenu(
        screen.getAllByRole('button', { name: /Sample newsletter issue 2/ })[0]!,
      );
      const dialog = await screen.findByRole('dialog');
      await within(dialog).findByRole('button', { name: 'Stop sharing' });
      return dialog;
    };
    fireEvent.click(within(await menu()).getByRole('button', { name: 'Share public link' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Couldn’t share the link. Try again.',
    );
    fireEvent.click(within(await menu()).getByRole('button', { name: 'Stop sharing' }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('Couldn’t save. Try again.'),
    );
    fireEvent.click(within(await menu()).getByRole('button', { name: 'Stop following' }));
    fireEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {
        name: 'Stop following',
      }),
    );
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(screen.getByRole('alert')).toHaveTextContent('Couldn’t save. Try again.');
    expect(
      screen.getAllByRole('button', { name: /Sample newsletter issue 2/ }).length,
    ).toBeGreaterThan(0);
  });

  it('a newsletter menu still offers Share when its link state cannot be read (spec 057)', async () => {
    const shares = demoShareApi(demoFeedApi(NOW));
    vi.spyOn(shares, 'link').mockRejectedValue(new Error('offline'));
    renderAt({ path: '/feed', routes, feed: demoFeedApi(NOW), shares });
    await loaded();
    fireEvent.contextMenu(screen.getAllByRole('button', { name: /Sample newsletter issue 2/ })[0]!);
    const dialog = screen.getByRole('dialog');
    await waitFor(() => expect(shares.link).toHaveBeenCalled());
    expect(within(dialog).getByRole('button', { name: 'Share' })).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'Stop sharing' })).toBeNull();
  });

  it('a news item’s menu has no newsletter rows and asks nothing about links (spec 057)', async () => {
    const shares = demoShareApi(demoFeedApi(NOW));
    const link = vi.spyOn(shares, 'link');
    renderAt({ path: '/feed', routes, feed: demoFeedApi(NOW), shares });
    await loaded();
    fireEvent.contextMenu(screen.getAllByRole('button', { name: headline })[0]!);
    const dialog = screen.getByRole('dialog');
    expect(
      within(dialog).queryByRole('button', { name: /Stop following|Stop sharing/ }),
    ).toBeNull();
    expect(link).not.toHaveBeenCalled();
  });

  it('names an unknown source plainly', async () => {
    start('/feed?source=gone');
    expect(await screen.findByText('Nothing from This source yet')).toBeInTheDocument();
  });

  it('offers item actions without opening: read state, open, share', async () => {
    const { feed } = start();
    await loaded();
    const lead = screen.getAllByRole('button', { name: headline })[0]!;
    fireEvent.contextMenu(lead);
    const menu = screen.getByRole('dialog', { name: /Actions for Sample lead headline/ });
    fireEvent.click(within(menu).getByRole('button', { name: 'Mark read' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    await waitFor(async () => expect((await feed.entry('demo-news-1'))?.is_read).toBe(true));
    fireEvent.contextMenu(lead);
    fireEvent.click(screen.getByRole('button', { name: 'Mark unread' }));
    fireEvent.contextMenu(lead);
    fireEvent.click(screen.getByRole('button', { name: 'Open in new tab' }));
    expect(window.open).toHaveBeenCalled();
    fireEvent.contextMenu(lead);
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'x' });
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.contextMenu(lead);
    fireEvent.click(screen.getByRole('button', { name: 'Close the menu' }));
    fireEvent.contextMenu(
      screen.getAllByRole('button', { name: /Sample newsletter subject line/ })[0]!,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Open' }));
    expect(where()).toBe('/feed/letter/demo-letter-1');
  });

  it('shares from the item menu and reports when it could not', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockRejectedValue(new Error('no')) },
    });
    start();
    await loaded();
    fireEvent.contextMenu(screen.getAllByRole('button', { name: headline })[0]!);
    fireEvent.click(screen.getByRole('button', { name: 'Share' }));
    expect(await screen.findByText('Couldn’t share the link. Try again.')).toBeInTheDocument();
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
    });
    fireEvent.contextMenu(screen.getAllByRole('button', { name: headline })[0]!);
    fireEvent.click(screen.getByRole('button', { name: 'Share' }));
    expect(await screen.findByText('Link copied')).toBeInTheDocument();
    vi.stubGlobal('navigator', { ...navigator, share: vi.fn().mockResolvedValue(undefined) });
    fireEvent.contextMenu(screen.getAllByRole('button', { name: headline })[0]!);
    fireEvent.click(screen.getByRole('button', { name: 'Share' }));
    await waitFor(() => expect(screen.queryByText('Link copied')).toBeNull());
  });

  it('has no Mark all read button, question or undo bar in any view (spec 066)', async () => {
    for (const path of ['/feed', '/feed?sender=demo-sender-1', '/feed?source=demo-outlet-1']) {
      const view = start(path);
      await loaded();
      expect(screen.queryByRole('button', { name: /mark all read/i })).toBeNull();
      expect(screen.queryByRole('alertdialog')).toBeNull();
      expect(screen.queryByText(/marked read/i)).toBeNull();
      view.unmount();
    }
  });

  /** The sample feed in short pages, two days later: the first one is enough for the last day. */
  const shortPages = () => {
    vi.setSystemTime(new Date(NOW.getTime() + 48 * 3_600_000));
    const feed = demoFeedApi(NOW);
    const page: FeedApi['page'] = (filter, after, options) =>
      feed.page(filter, after, { ...options, limit: 20 });
    return { ...feed, page };
  };

  it('loads older items with the button and says when everything is shown', async () => {
    start('/feed', shortPages());
    await loaded();
    fireEvent.click(screen.getByRole('button', { name: 'Show older items' }));
    // Wait for the end-of-list message, which appears only once every row is rendered. Forty rows
    // can take several seconds in jsdom on a busy CI runner (spec 094), so the wait is long and the
    // test's own limit is longer.
    expect(await screen.findByText('No more items', {}, { timeout: 15000 })).toBeInTheDocument();
    // Two of the 32 sample stories are folded under their lead (spec 113), and the 3 unread
    // newsletters are cards above them (spec 139).
    expect(screen.getAllByRole('article')).toHaveLength(33);
  }, 30000);

  it('loads older items as the end comes into view', async () => {
    let fire: (seen: { isIntersecting: boolean }[]) => void = () => {};
    const observe = vi.fn();
    const disconnect = vi.fn();
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(cb: typeof fire) {
          fire = cb;
        }
        observe = observe;
        disconnect = disconnect;
      },
    );
    start('/feed', shortPages());
    await loaded();
    // The rows can be drawn before the page starts watching the end of the list.
    await waitFor(() => expect(observe).toHaveBeenCalled());
    act(() => fire([{ isIntersecting: false }]));
    act(() => fire([{ isIntersecting: true }]));
    // Wait for the end-of-list message, which appears only once every row is rendered. Forty rows
    // can take several seconds in jsdom on a busy CI runner (spec 094; failed on main 3022c36 and
    // PR 172 with 30 rows), so the wait is long and the test's own limit must outlast it, or
    // vitest's default 5 s cuts it off first (CI run 48982092236 on PR 94).
    expect(await screen.findByText('No more items', {}, { timeout: 15000 })).toBeInTheDocument();
    // Two of the 32 sample stories are folded under their lead (spec 113), and the 3 unread
    // newsletters are cards above them (spec 139).
    expect(screen.getAllByRole('article')).toHaveLength(33);
    expect(disconnect).toHaveBeenCalled();
  }, 30000);

  const addFresh = async (feed: ReturnType<typeof demoFeedApi>) => {
    // A story from an outlet, a day after every sample so it outranks any credit (spec 093).
    const top = (await feed.page({ kind: 'all' })).entries.find((e) => e.source_kind === 'outlet')!;
    feed.add({
      ...top,
      id: 'fresh',
      feed_time: '2026-12-11T19:30:00.000Z',
      item: { ...top.item, title: 'Fresh one' },
    });
  };
  // The feed starts listening for focus in an effect that can run just after the rows appear, so
  // a focus fired straight after loading could be missed. Wait for its listeners first.
  const listening = (spy: ReturnType<typeof vi.spyOn>) =>
    waitFor(() => expect(spy).toHaveBeenCalledWith('offline', expect.any(Function)));
  const scrolledTo = (top: number) => {
    const list = document.querySelector('.nr-feed__scroll') as HTMLDivElement;
    Object.defineProperty(list, 'scrollTop', { configurable: true, writable: true, value: top });
    return list;
  };

  it('adds new items with no popup when scrolled down (spec 116)', async () => {
    const feed = demoFeedApi(NOW);
    const listens = vi.spyOn(window, 'addEventListener');
    start('/feed', feed);
    await loaded();
    await listening(listens);
    scrolledTo(400);
    await addFresh(feed);
    act(() => void window.dispatchEvent(new Event('focus')));
    await waitFor(() => expect(firstDated()).toHaveTextContent('Fresh one'), { timeout: 4000 });
    expect(screen.queryByRole('button', { name: /new$/ })).toBeNull();
  });

  it('adds new items at once when the reader is at the top', async () => {
    const feed = demoFeedApi(NOW);
    const listens = vi.spyOn(window, 'addEventListener');
    start('/feed', feed);
    await loaded();
    await listening(listens);
    scrolledTo(0);
    await addFresh(feed);
    act(() => void window.dispatchEvent(new Event('focus')));
    // The check runs through a few promise hops; under the commit hook's parallel load 1 s was
    // sometimes not enough (spec 029), so this waits longer for the same result.
    await waitFor(() => expect(firstDated()).toHaveTextContent('Fresh one'), {
      timeout: 4000,
    });
    expect(screen.queryByRole('button', { name: /new$/ })).toBeNull();
  });

  it('returns from a newsletter to where the list was (spec 116)', async () => {
    start();
    await loaded();
    const list = scrolledTo(300);
    fireEvent.click(
      screen.getAllByRole('button', { name: /Sample newsletter subject line/ })[0] as HTMLElement,
    );
    list.scrollTop = 0;
    fireEvent.click(await screen.findByRole('button', { name: 'Back to feed' }));
    await waitFor(() => expect(list.scrollTop).toBe(300));
  });

  /**
   * Holds back the next check of the feed until released. Counts the checks made while held: each
   * reads the articles once, and the newsletters beside them (spec 139).
   */
  const heldPages = (feed: ReturnType<typeof demoFeedApi>) => {
    let waiting: (() => void)[] = [];
    const held = {
      on: false,
      calls: 0,
      release: () => {
        held.on = false;
        waiting.forEach((go) => go());
        waiting = [];
      },
    };
    const page: typeof feed.page = (f, after, o) => {
      if (!held.on) return feed.page(f, after, o);
      if (!onlyLetters(f)) held.calls += 1;
      return new Promise((resolve) => {
        waiting.push(() => void feed.page(f, after, o).then(resolve));
      });
    };
    return { held, api: { ...feed, page } };
  };

  it('checks for new items with Refresh on a desktop', async () => {
    setWide(true);
    const feed = demoFeedApi(NOW);
    const { held, api } = heldPages(feed);
    start('/feed', api);
    await loaded();
    held.on = true;
    await addFresh(feed);
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(await screen.findByRole('button', { name: 'Checking…' })).toBeDisabled();
    act(() => held.release());
    await waitFor(() => expect(firstDated()).toHaveTextContent('Fresh one'));
    expect(screen.getByRole('button', { name: 'Refresh' })).toBeEnabled();
    expect(held.calls).toBe(1);
  });

  it('pulls to refresh on touch from the top of the list only', async () => {
    const feed = demoFeedApi(NOW);
    const { held, api } = heldPages(feed);
    start('/feed', api);
    await loaded();
    held.on = true;
    expect(screen.queryByRole('button', { name: 'Refresh' })).toBeNull();
    const list = scrolledTo(300);
    // Further down the list a drag just scrolls.
    fireEvent.touchStart(list, { touches: [{ clientY: 100 }] });
    fireEvent.touchMove(list, { touches: [{ clientY: 300 }] });
    fireEvent.touchEnd(list);
    expect(held.calls).toBe(0);
    scrolledTo(0);
    // A short pull is let go without a check.
    fireEvent.touchStart(list, { touches: [{ clientY: 100 }] });
    fireEvent.touchMove(list, { touches: [{ clientY: 120 }] });
    expect(screen.getByText('Pull to check for new items')).toHaveAttribute('role', 'status');
    fireEvent.touchMove(list, { touches: [{ clientY: 80 }] });
    fireEvent.touchEnd(list);
    expect(held.calls).toBe(0);
    // A long pull checks.
    await addFresh(feed);
    fireEvent.touchStart(list, { touches: [{ clientY: 100 }] });
    fireEvent.touchMove(list, { touches: [{ clientY: 200 }] });
    expect(screen.getByText('Release to check for new items')).toBeInTheDocument();
    fireEvent.touchEnd(list);
    expect(await screen.findByText('Checking for new items…')).toBeInTheDocument();
    act(() => held.release());
    await waitFor(() => expect(firstDated()).toHaveTextContent('Fresh one'));
    expect(screen.queryByText(/check for new items|Checking for new/)).toBeNull();
  });

  describe('the pull hint hides itself after 3 seconds (spec 101)', () => {
    afterEach(() => vi.useRealTimers());
    const HINT = 'Pull to check for new items';

    it('hides while the pull is held, and shows again on a new pull', async () => {
      start('/feed', demoFeedApi(NOW));
      await loaded();
      const list = scrolledTo(0);
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      fireEvent.touchStart(list, { touches: [{ clientY: 100 }] });
      fireEvent.touchMove(list, { touches: [{ clientY: 120 }] });
      expect(screen.getByText(HINT)).toBeInTheDocument();
      act(() => void vi.advanceTimersByTime(2900));
      expect(screen.getByText(HINT)).toBeInTheDocument();
      act(() => void vi.advanceTimersByTime(200));
      expect(screen.queryByText(HINT)).toBeNull();
      // More movement in the same pull does not bring it back.
      fireEvent.touchMove(list, { touches: [{ clientY: 130 }] });
      expect(screen.queryByText(HINT)).toBeNull();
      fireEvent.touchEnd(list);
      fireEvent.touchStart(list, { touches: [{ clientY: 100 }] });
      fireEvent.touchMove(list, { touches: [{ clientY: 120 }] });
      expect(screen.getByText(HINT)).toBeInTheDocument();
      act(() => void vi.advanceTimersByTime(3000));
      expect(screen.queryByText(HINT)).toBeNull();
    });

    it('hides after a touch that never ends', async () => {
      start('/feed', demoFeedApi(NOW));
      await loaded();
      const list = scrolledTo(0);
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      fireEvent.touchStart(list, { touches: [{ clientY: 100 }] });
      fireEvent.touchMove(list, { touches: [{ clientY: 150 }] });
      fireEvent.touchCancel(list);
      act(() => void vi.advanceTimersByTime(3000));
      expect(screen.queryByText(/check for new items/)).toBeNull();
    });

    it('still checks on release past the threshold after the hint hid', async () => {
      const feed = demoFeedApi(NOW);
      const { held, api } = heldPages(feed);
      start('/feed', api);
      await loaded();
      held.on = true;
      const list = scrolledTo(0);
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      fireEvent.touchStart(list, { touches: [{ clientY: 100 }] });
      fireEvent.touchMove(list, { touches: [{ clientY: 200 }] });
      act(() => void vi.advanceTimersByTime(3000));
      expect(screen.queryByText(/check for new items/)).toBeNull();
      fireEvent.touchEnd(list);
      await act(async () => undefined);
      expect(held.calls).toBe(1);
      // The checking status is not hidden by the timer.
      expect(screen.getByText('Checking for new items…')).toBeInTheDocument();
      act(() => void vi.advanceTimersByTime(5000));
      expect(screen.getByText('Checking for new items…')).toBeInTheDocument();
      act(() => held.release());
    });
  });

  it('shows the error state and tries again', async () => {
    const feed = demoFeedApi(NOW);
    let fail = true;
    start('/feed', {
      ...feed,
      page: (f, a) => (fail ? Promise.reject(new Error('500')) : feed.page(f, a)),
    });
    expect(await screen.findByText('Couldn’t load your feed')).toBeInTheDocument();
    fail = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await loaded();
  });

  it('shows the empty state with a check button, and the offline notice', async () => {
    const feed = demoFeedApi(NOW);
    start('/feed', {
      ...feed,
      page: () => Promise.resolve({ entries: [], hasMore: false }),
      pinned: () => Promise.resolve([]),
    });
    expect(await screen.findByRole('heading', { name: /^Nothing new since / })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Check now' }));
    expect(await screen.findByRole('button', { name: 'Check now' })).toBeInTheDocument();
    // The page listens for the network from an effect, which can come after the button is drawn.
    await act(async () => undefined);
    // The browser really is offline, so a check that settles after the event keeps the notice.
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    act(() => void window.dispatchEvent(new Event('offline')));
    expect(await screen.findByText(/You’re offline/)).toBeInTheDocument();
  });
});

describe('Feed: a read newsletter leaves the pinned group without moving the page (spec 080)', () => {
  const ROW = 100;
  const rowIds = () =>
    [...document.querySelectorAll('[data-row]')].map((r) => r.getAttribute('data-row'));
  /** Rows are 100 px tall, stacked in page order, and scroll with the list. */
  const layout = (list: HTMLDivElement) =>
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      if (this === list) return { top: 0, bottom: 800, height: 800 } as DOMRect;
      // A card sits where its row does.
      const row = this.closest('[data-row]');
      const at = row
        ? [...document.querySelectorAll('[data-row]')].indexOf(row) * ROW - list.scrollTop
        : 0;
      return { top: at, bottom: at + ROW, height: ROW } as DOMRect;
    });
  const markFirstPinnedRead = (name: RegExp) => {
    const group = screen.getByRole('region', { name: /^Newsletters/ });
    fireEvent.contextMenu(within(group).getAllByRole('button', { name })[0] as HTMLElement);
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Mark read' }));
  };

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('puts the rows that stay on screen back where they were when the group shrinks', async () => {
    start();
    await loaded();
    const list = document.querySelector('.nr-feed__scroll') as HTMLDivElement;
    Object.defineProperty(list, 'scrollTop', { configurable: true, writable: true, value: ROW });
    layout(list);
    const before = rowIds();
    vi.useFakeTimers({
      toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'],
    });
    markFirstPinnedRead(/Sample newsletter subject line/);
    expect(list.scrollTop).toBe(ROW);
    act(() => void vi.advanceTimersByTime(121_000));
    const after = rowIds();
    expect(after).not.toEqual(before);
    // The row first in view (index 1, a newsletter's card) is now at `moved`; the page scrolled by
    // as much.
    const moved = after.indexOf(before[1] ?? null);
    expect(moved).not.toBe(1);
    expect(list.scrollTop).toBe(ROW + (moved - 1) * ROW);
  });

  it('keeps the rows below the list where they were on screen', async () => {
    start();
    await loaded();
    const list = document.querySelector('.nr-feed__scroll') as HTMLDivElement;
    Object.defineProperty(list, 'scrollTop', {
      configurable: true,
      writable: true,
      value: 8 * ROW,
    });
    layout(list);
    const before = rowIds();
    vi.useFakeTimers({
      toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'],
    });
    markFirstPinnedRead(/Sample newsletter subject line/);
    act(() => void vi.advanceTimersByTime(121_000));
    // The read letter's card leaves the group for a line in Earlier, so the rows are as many as
    // before, less the line that no longer fits there (spec 139). The page follows the row in view.
    const moved = rowIds().indexOf(before[8] ?? null);
    expect(moved).toBeGreaterThan(-1);
    expect(list.scrollTop).toBe(moved * ROW);
  });

  it('leaves the position alone at the very top of the feed', async () => {
    start();
    await loaded();
    const list = document.querySelector('.nr-feed__scroll') as HTMLDivElement;
    expect(list.scrollTop).toBe(0);
  });
});

describe('Feed headers while loading (spec 130)', () => {
  const never = () => new Promise<never>(() => undefined);

  it('draws a skeleton for one source’s name, never "This source"', async () => {
    const feed = demoFeedApi(NOW);
    start('/feed?source=unknown', { ...feed, page: never });
    expect(screen.getByRole('heading', { level: 1, name: 'Loading' })).toBeInTheDocument();
    expect(screen.queryByText('This source')).toBeNull();
  });

  it('falls back to words once loading has finished without the name', async () => {
    start('/feed?source=unknown');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'This source' }),
    ).toBeInTheDocument();
  });
});

describe('Feed saving (spec 100)', () => {
  const menuFor = async (name: RegExp) => {
    fireEvent.contextMenu(screen.getAllByRole('button', { name })[0]!);
    return screen.findByRole('dialog', { name: /Actions for/ });
  };

  it('saves and unsaves a newsletter from its card menu', async () => {
    const feed = demoFeedApi(NOW);
    start('/feed', feed);
    await loaded();
    fireEvent.click(
      within(await menuFor(/Sample newsletter issue 2/)).getByRole('button', { name: 'Save' }),
    );
    await waitFor(async () => expect(await feed.savedEntry('demo-letter-2')).not.toBeNull());
    fireEvent.click(
      within(await menuFor(/Sample newsletter issue 2/)).getByRole('button', { name: 'Unsave' }),
    );
    await waitFor(async () => expect(await feed.savedEntry('demo-letter-2')).toBeNull());
  });

  it('alerts when saving from the menu fails', async () => {
    const feed = demoFeedApi(NOW);
    vi.spyOn(feed, 'setSaved').mockRejectedValue(new FeedError('fetch', true));
    start('/feed', feed);
    await loaded();
    fireEvent.click(
      within(await menuFor(/Sample newsletter issue 2/)).getByRole('button', { name: 'Save' }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t save. Try again.');
  });

  it('says saved newsletters stay when stopping following from the menu', async () => {
    start();
    await loaded();
    fireEvent.click(
      within(await menuFor(/Sample newsletter issue 2/)).getByRole('button', {
        name: 'Stop following',
      }),
    );
    const dialog = await screen.findByRole('alertdialog', { name: 'Stop following Money Stuff?' });
    expect(
      await within(dialog).findByText('The newsletter you saved stays in Collections'),
    ).toBeInTheDocument();
  });

  it('still asks to stop following when the saved count cannot be read', async () => {
    const feed = demoFeedApi(NOW);
    vi.spyOn(feed, 'savedCount').mockRejectedValue(new FeedError('fetch', true));
    start('/feed', feed);
    await loaded();
    fireEvent.click(
      within(await menuFor(/Sample newsletter issue 2/)).getByRole('button', {
        name: 'Stop following',
      }),
    );
    const dialog = await screen.findByRole('alertdialog', { name: 'Stop following Money Stuff?' });
    expect(within(dialog).queryByText(/Saved page/)).toBeNull();
  });

  it('ignores a saved count that arrives after the question closed', async () => {
    const feed = demoFeedApi(NOW);
    let answer: (n: number) => void = () => {};
    vi.spyOn(feed, 'savedCount').mockReturnValue(new Promise((r) => (answer = r)));
    start('/feed', feed);
    await loaded();
    fireEvent.click(
      within(await menuFor(/Sample newsletter issue 2/)).getByRole('button', {
        name: 'Stop following',
      }),
    );
    const dialog = await screen.findByRole('alertdialog', { name: 'Stop following Money Stuff?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await act(async () => answer(2));
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('a bookmark tap in the open letter updates the card menu (desktop)', async () => {
    setWide(true);
    start('/feed/letter/demo-letter-2');
    await loaded();
    await screen.findByTitle(/^Newsletter:/);
    fireEvent.click(await screen.findByRole('button', { name: 'Save', pressed: false }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Save', pressed: true })).toBeInTheDocument(),
    );
    const menu = await menuFor(/Sample newsletter issue 2/);
    expect(within(menu).getByRole('button', { name: 'Unsave' })).toBeInTheDocument();
  });
});
