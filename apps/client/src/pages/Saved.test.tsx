import { Capacitor } from '@capacitor/core';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { display, NOW, renderAt, where } from '../../tests/app';
import { demoFeedApi } from '../data/demoApi';
import { FeedError, type FeedApi } from '../data/feedApi';
import { BLOCK_ATTR } from '../ereader/useFeedPager';
import { setWide } from '../test-setup';
import { DELETED, REMOVED, SavedScreen, savedMeta } from './Saved';

const browser = vi.hoisted(() => ({ open: vi.fn(async () => undefined), addListener: vi.fn() }));
vi.mock('@capacitor/browser', () => ({ Browser: browser }));

const routes = <Route path="/saved/*" element={<SavedScreen />} />;
const start = (
  path = '/saved/all',
  feed: FeedApi = demoFeedApi(NOW),
  theme: 'system' | 'eink' = 'system',
) => renderAt({ path, routes, feed, display: display({ theme }) });
const cards = () => screen.findAllByRole('article');
const menuFor = async (name: RegExp) => {
  fireEvent.contextMenu(screen.getAllByRole('button', { name })[0]!);
  return screen.findByRole('dialog', { name: /Actions for/ });
};

/** The sample feed with Collections pages of two, to show loading older ones. */
function smallPages() {
  const feed = demoFeedApi(NOW);
  const page = feed.savedPage.bind(feed);
  feed.savedPage = async (after) => {
    const full = await page(after);
    return { entries: full.entries.slice(0, 2), hasMore: full.entries.length > 2 || full.hasMore };
  };
  return feed;
}

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  setWide(false);
});

describe('Saved page (spec 100)', () => {
  it('says how many are saved and in what order', () => {
    expect(savedMeta(3, false)).toBe('3 items · newest saves first');
    expect(savedMeta(1, false)).toBe('1 item · newest saves first');
    expect(savedMeta(1, true)).toBe('1+ items · newest saves first');
  });

  it('lists saved newsletters, latest saved first, under the title and meta line', async () => {
    start();
    expect(screen.getByRole('heading', { level: 1, name: 'All' })).toBeInTheDocument();
    const rows = await cards();
    expect(rows).toHaveLength(3);
    expect(screen.getByText('3 items · newest saves first')).toBeInTheDocument();
    const order = [...document.querySelectorAll('[data-row]')].map((r) =>
      r.getAttribute('data-row'),
    );
    expect(order).toEqual(['demo-letter-4', 'demo-letter-7', 'demo-letter-3']);
    expect(screen.getByText('No more items')).toBeInTheDocument();
  });

  it('draws every card unread, in full colour, even a read one (spec 105)', async () => {
    const feed = demoFeedApi(NOW);
    await feed.setRead('demo-letter-4', true);
    start('/saved/all', feed);
    const rows = await cards();
    expect(rows).toHaveLength(3);
    for (const r of document.querySelectorAll('.nr-feed-item'))
      expect(r.getAttribute('data-read')).toBe('false');
    // The menu still tells the truth about the stored state, and marking it works.
    const menu = await menuFor(/Sample newsletter issue 4|Issue 4/i);
    fireEvent.click(within(menu).getByRole('button', { name: /Mark unread/ }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: /Actions for/ })).toBeNull());
    for (const r of document.querySelectorAll('.nr-feed-item'))
      expect(r.getAttribute('data-read')).toBe('false');
  });

  it('shows how to save when nothing is saved', async () => {
    const feed = demoFeedApi(NOW);
    for (const id of ['demo-letter-4', 'demo-letter-7', 'demo-letter-3'])
      await feed.setSaved(id, false);
    start('/saved/all', feed);
    expect(await screen.findByRole('heading', { name: 'Nothing saved yet' })).toBeInTheDocument();
    expect(screen.getByText(/Tap the bookmark in a newsletter/)).toBeInTheDocument();
    expect(screen.getByText(/choose Save in any ⋯ menu/)).toBeInTheDocument();
    expect(screen.queryByText(/items ·/)).toBeNull();
  });

  it('offers a retry when the list fails to load', async () => {
    const feed = demoFeedApi(NOW);
    const spy = vi.spyOn(feed, 'savedPage').mockRejectedValueOnce(new FeedError('x', false));
    start('/saved/all', feed);
    fireEvent.click(await screen.findByRole('button', { name: /try again/i }));
    expect(await cards()).toHaveLength(3);
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it('loads older saved newsletters', async () => {
    start('/saved/all', smallPages());
    expect(await cards()).toHaveLength(2);
    expect(screen.getByText('2+ items · newest saves first')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Show older items' }));
    await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(3));
    expect(screen.getByText('No more items')).toBeInTheDocument();
  });

  it('opening a newsletter leaves it unread until it is finished or marked read (spec 128)', async () => {
    const feed = demoFeedApi(NOW);
    await feed.setRead('demo-letter-4', false);
    const setRead = vi.spyOn(feed, 'setRead');
    start('/saved/all/letter/demo-letter-4', feed);
    fireEvent.click(await screen.findByRole('button', { name: 'More actions' }));
    expect(setRead).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Mark read' }));
    await waitFor(() => expect(setRead).toHaveBeenCalledWith('demo-letter-4', true));
  });

  it('opens a newsletter at /saved/letter/:id and goes back to Collections', async () => {
    start();
    const [first] = await cards();
    fireEvent.click(within(first!).getAllByRole('button')[0]!);
    expect(where()).toBe('/saved/all/letter/demo-letter-4');
    await screen.findByTitle(/^Newsletter:/);
    expect(screen.getByRole('button', { name: 'Save', pressed: true })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Back to all' }));
    expect(where()).toBe('/saved/all');
    expect(screen.getByRole('region', { name: 'All' })).toBeVisible();
  });

  it('unsaving in the reading view takes the card off the list and keeps the letter open', async () => {
    setWide(true);
    start('/saved/all/letter/demo-letter-4');
    expect(await cards()).toHaveLength(3);
    fireEvent.click(await screen.findByRole('button', { name: 'Save', pressed: true }));
    await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(2));
    expect(screen.getByRole('button', { name: 'Save', pressed: false })).toBeInTheDocument();
    expect(where()).toBe('/saved/all/letter/demo-letter-4');
  });

  it('unsaves from the card menu with a status line', async () => {
    const feed = demoFeedApi(NOW);
    start('/saved/all', feed);
    await cards();
    const menu = await menuFor(/Sample newsletter issue 7/);
    expect(within(menu).queryByRole('button', { name: /Hide/ })).toBeNull();
    expect(within(menu).queryByRole('button', { name: /Stop following/ })).toBeNull();
    // Spec 110: it was in the sample Weekend collection, and the message says it left it too.
    await waitFor(() => undefined);
    fireEvent.click(within(menu).getByRole('button', { name: 'Unsave' }));
    expect(await screen.findByText('Removed from All and 1 collection')).toHaveAttribute(
      'role',
      'status',
    );
    await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(2));
    expect(await feed.savedEntry('demo-letter-7')).toBeNull();
  });

  it('alerts and keeps the card when unsaving fails', async () => {
    const feed = demoFeedApi(NOW);
    vi.spyOn(feed, 'setSaved').mockRejectedValue(new FeedError('x', true));
    start('/saved/all', feed);
    await cards();
    fireEvent.click(
      within(await menuFor(/Sample newsletter issue 7/)).getByRole('button', { name: 'Unsave' }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t save. Try again.');
    expect(screen.getAllByRole('article')).toHaveLength(3);
  });

  describe('a kept newsletter (its sender no longer followed)', () => {
    const keptFeed = async () => {
      const feed = demoFeedApi(NOW);
      const entry = (await feed.savedEntry('demo-letter-7'))!;
      feed.removeSender(entry.sender_id as string);
      return feed;
    };

    it('asks before unsaving deletes it, and Cancel keeps it', async () => {
      start('/saved/all', await keptFeed());
      await cards();
      fireEvent.click(
        within(await menuFor(/Sample newsletter issue 7/)).getByRole('button', { name: 'Unsave' }),
      );
      const dialog = await screen.findByRole('alertdialog', { name: 'Delete this newsletter?' });
      fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
      expect(screen.queryByRole('alertdialog')).toBeNull();
      expect(screen.getAllByRole('article').length).toBeGreaterThan(0);
    });

    it('deletes it on Unsave', async () => {
      const feed = await keptFeed();
      start('/saved/all', feed);
      const before = (await cards()).length;
      fireEvent.click(
        within(await menuFor(/Sample newsletter issue 7/)).getByRole('button', { name: 'Unsave' }),
      );
      const dialog = await screen.findByRole('alertdialog', { name: 'Delete this newsletter?' });
      fireEvent.click(within(dialog).getByRole('button', { name: 'Unsave' }));
      expect(await screen.findByText(DELETED)).toHaveAttribute('role', 'status');
      await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(before - 1));
      expect(await feed.savedEntry('demo-letter-7')).toBeNull();
    });

    it('alerts when deleting fails', async () => {
      const feed = await keptFeed();
      vi.spyOn(feed, 'setSaved').mockRejectedValue(new FeedError('x', false));
      start('/saved/all', feed);
      await cards();
      fireEvent.click(
        within(await menuFor(/Sample newsletter issue 7/)).getByRole('button', { name: 'Unsave' }),
      );
      const dialog = await screen.findByRole('alertdialog', { name: 'Delete this newsletter?' });
      fireEvent.click(within(dialog).getByRole('button', { name: 'Unsave' }));
      expect(await screen.findByRole('alert')).toBeInTheDocument();
      expect(screen.queryByRole('alertdialog')).toBeNull();
    });
  });

  it('renders nothing before the app is ready', () => {
    const { container } = render(
      <MemoryRouter>
        <SavedScreen />
      </MemoryRouter>,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('says it is offline when the list cannot load', async () => {
    const feed = demoFeedApi(NOW);
    vi.spyOn(feed, 'savedPage').mockRejectedValue(new FeedError('x', true));
    start('/saved/all', feed);
    expect(await screen.findByRole('button', { name: /try again/i })).toBeInTheDocument();
    expect(screen.getByText(/offline/i)).toBeInTheDocument();
  });

  it('on a wide screen shows Nothing selected beside the list', async () => {
    setWide(true);
    start();
    await cards();
    expect(screen.getByText('Nothing selected')).toBeInTheDocument();
  });

  it('loads older saved newsletters as the end comes into view', async () => {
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
    start('/saved/all', smallPages());
    expect(await cards()).toHaveLength(2);
    // The rows can be drawn before the page starts watching the end of the list.
    await waitFor(() => expect(observe).toHaveBeenCalled());
    act(() => fire([{ isIntersecting: false }]));
    // Under load the list can re-observe after its first render: fire the latest observer until it loads.
    await waitFor(() => {
      act(() => fire([{ isIntersecting: true }]));
      expect(screen.getAllByRole('article')).toHaveLength(3);
    });
    expect(disconnect).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('marks read, opens, shares and stops sharing from the card menu', async () => {
    const copied = 'Link copied. Anyone with it can read this newsletter.';
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
    });
    const { shares } = start();
    await cards();
    const menu = () => menuFor(/Sample newsletter issue 7/);
    fireEvent.click(within(await menu()).getByRole('button', { name: /Mark (un)?read/ }));
    fireEvent.click(within(await menu()).getByRole('button', { name: 'Share' }));
    expect(await screen.findByText(copied)).toBeInTheDocument();
    const shared = await menu();
    await within(shared).findByRole('button', { name: 'Stop sharing' });
    fireEvent.click(within(shared).getByRole('button', { name: 'Stop sharing' }));
    expect(await screen.findByText('Public link turned off')).toBeInTheDocument();
    expect(await shares.link('demo-letter-7')).toBeNull();
    fireEvent.click(within(await menu()).getByRole('button', { name: 'Open' }));
    expect(where()).toBe('/saved/all/letter/demo-letter-7');
  });

  it('alerts when sharing or stopping sharing fails, and ignores a failed share lookup', async () => {
    const { shares } = start();
    await cards();
    vi.spyOn(shares, 'link').mockRejectedValueOnce(new Error('offline')).mockResolvedValue('t');
    vi.spyOn(shares, 'create').mockRejectedValue(new Error('offline'));
    vi.spyOn(shares, 'remove').mockRejectedValue(new Error('offline'));
    fireEvent.click(
      within(await menuFor(/Sample newsletter issue 7/)).getByRole('button', { name: 'Share' }),
    );
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    const shared = await menuFor(/Sample newsletter issue 7/);
    fireEvent.click(await within(shared).findByRole('button', { name: 'Stop sharing' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/./);
  });

  it('a kept newsletter unsaved from its bookmark is deleted and Saved says so', async () => {
    const feed = demoFeedApi(NOW);
    const entry = (await feed.savedEntry('demo-letter-7'))!;
    feed.removeSender(entry.sender_id as string);
    start('/saved/all/letter/demo-letter-7', feed);
    fireEvent.click(await screen.findByRole('button', { name: 'Save', pressed: true }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Delete this newsletter?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Unsave' }));
    expect(await screen.findByText(DELETED)).toHaveAttribute('role', 'status');
    expect(where()).toBe('/saved/all');
    expect(await feed.savedEntry('demo-letter-7')).toBeNull();
  });

  it('stopping following from an open letter goes back to Collections, which keeps it', async () => {
    start('/saved/all/letter/demo-letter-4');
    await screen.findByTitle(/^Newsletter:/);
    fireEvent.click(await screen.findByRole('button', { name: 'More actions' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Stop following' }));
    const dialog = await screen.findByRole('alertdialog', { name: /Stop following/ });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Stop following' }));
    await waitFor(() => expect(where()).toBe('/saved/all'));
    expect(await screen.findByText(/Stopped following/)).toBeInTheDocument();
    expect(await cards()).toHaveLength(3);
  });
});

// Spec 087 paging in E-reader: jsdom has no layout, so every row is 200 px and the list 500 px.
describe('Saved news articles (spec 108)', () => {
  const saveNews = async () => {
    const feed = demoFeedApi(NOW);
    const news = (await feed.page({ kind: 'all' })).entries.find(
      (e) => e.source_kind === 'outlet',
    )!;
    await feed.setSaved(news.id, true);
    return { feed, news };
  };

  it('lists a saved news article first, with the newsletters', async () => {
    const { feed, news } = await saveNews();
    start('/saved/all', feed);
    const rows = await cards();
    expect(rows).toHaveLength(4);
    expect(document.querySelector('[data-row]')?.getAttribute('data-row')).toBe(news.id);
    expect(screen.getByText('4 items · newest saves first')).toBeInTheDocument();
  });

  it('opens the article at the publisher in a new tab and stays on Saved', async () => {
    const open = vi.fn();
    vi.stubGlobal('open', open);
    const { feed, news } = await saveNews();
    start('/saved/all', feed);
    await cards();
    fireEvent.click(document.querySelector(`[data-row="${news.id}"] button`)!);
    expect(open).toHaveBeenCalledWith(news.item.url, '_blank', 'noopener,noreferrer');
    expect(where()).toBe('/saved/all');
  });

  it('says the link cannot be opened when the address is not usable', async () => {
    const { feed, news } = await saveNews();
    const page = feed.savedPage.bind(feed);
    feed.savedPage = async (after) => {
      const full = await page(after);
      return {
        ...full,
        entries: full.entries.map((e) =>
          e.id === news.id ? { ...e, item: { ...e.item, url: 'nope' } } : e,
        ),
      };
    };
    start('/saved/all', feed);
    await cards();
    fireEvent.click(document.querySelector(`[data-row="${news.id}"] button`)!);
    expect(await screen.findByText('Couldn’t open this link')).toBeInTheDocument();
  });

  it('its menu says Unsave and Share, looks up no public link, and unsaving removes the card', async () => {
    const { feed, news } = await saveNews();
    const { shares } = start('/saved/all', feed);
    const lookup = vi.spyOn(shares, 'link');
    await cards();
    fireEvent.contextMenu(document.querySelector(`[data-row="${news.id}"] button`)!);
    const menu = await screen.findByRole('dialog', { name: /Actions for/ });
    expect(within(menu).getByRole('button', { name: 'Open in new tab' })).toBeInTheDocument();
    expect(within(menu).queryByRole('button', { name: 'Stop sharing' })).toBeNull();
    expect(lookup).not.toHaveBeenCalled();
    fireEvent.click(within(menu).getByRole('button', { name: 'Unsave' }));
    expect(await screen.findByText(REMOVED)).toBeInTheDocument();
    await waitFor(() => expect(document.querySelector(`[data-row="${news.id}"]`)).toBeNull());
  });

  it('shares the article by its link from the menu', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', { configurable: true, value: share });
    const { feed, news } = await saveNews();
    start('/saved/all', feed);
    await cards();
    fireEvent.contextMenu(document.querySelector(`[data-row="${news.id}"] button`)!);
    const menu = await screen.findByRole('dialog', { name: /Actions for/ });
    fireEvent.click(within(menu).getByRole('button', { name: 'Share' }));
    await waitFor(() => expect(share).toHaveBeenCalled());
  });

  it('says when a shared link was copied, or could not be shared', async () => {
    Object.defineProperty(navigator, 'share', { configurable: true, value: undefined });
    const write = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('no'));
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: write },
    });
    const { feed, news } = await saveNews();
    start('/saved/all', feed);
    await cards();
    const share = async () => {
      fireEvent.contextMenu(document.querySelector(`[data-row="${news.id}"] button`)!);
      const menu = await screen.findByRole('dialog', { name: /Actions for/ });
      fireEvent.click(within(menu).getByRole('button', { name: 'Share' }));
    };
    await share();
    expect(await screen.findByText('Link copied')).toBeInTheDocument();
    await share();
    expect(await screen.findByText('Couldn’t share the link. Try again.')).toBeInTheDocument();
  });

  it('alerts when the phone browser view cannot open the article', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    browser.open.mockRejectedValueOnce(new Error('no'));
    const { feed, news } = await saveNews();
    start('/saved/all', feed);
    await cards();
    fireEvent.click(document.querySelector(`[data-row="${news.id}"] button`)!);
    expect(await screen.findByText('Couldn’t open this link')).toBeInTheDocument();
    expect(browser.open).toHaveBeenCalled();
    // On a phone the menu's row says Open (the browser view), not Open in new tab.
    fireEvent.contextMenu(document.querySelector(`[data-row="${news.id}"] button`)!);
    const menu = await screen.findByRole('dialog', { name: /Actions for/ });
    expect(within(menu).getByRole('button', { name: 'Open' })).toBeInTheDocument();
  });
});

describe('Saved page in E-reader (spec 100)', () => {
  const ROW = 200;
  const LIST = 500;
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
      return this.classList.contains('nr-feed__scroll') ? LIST : 0;
    });
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      if (this.hasAttribute(BLOCK_ATTR)) {
        const blocks = [
          ...(this.parentElement?.querySelectorAll(`:scope > [${BLOCK_ATTR}]`) ?? []),
        ];
        return rect(blocks.indexOf(this) * ROW, ROW);
      }
      return rect(0, LIST);
    });
  });
  const bar = () => screen.getByRole('navigation', { name: 'Collections pages' });

  it('loads older saved newsletters when the last page turns', async () => {
    const feed = smallPages();
    const page = feed.savedPage;
    let release: () => void = () => {};
    feed.savedPage = async (after) => {
      if (after) await new Promise<void>((r) => (release = r));
      return page(after);
    };
    start('/saved/all', feed, 'eink');
    await screen.findByRole('navigation', { name: 'Collections pages' });
    fireEvent.click(within(bar()).getByRole('button', { name: 'Older' }));
    expect(await within(bar()).findByRole('button', { name: 'Loading…' })).toBeDisabled();
    await act(async () => release());
    await waitFor(() => expect(within(bar()).getByText('Page 2')).toBeInTheDocument());
  });

  it('turns pages with the page bar and keys, but not keys in a menu', async () => {
    start('/saved/all', demoFeedApi(NOW), 'eink');
    await screen.findByRole('navigation', { name: 'Collections pages' });
    expect(within(bar()).getByText('Page 1')).toBeInTheDocument();
    expect(within(bar()).getByRole('button', { name: 'Newer' })).toBeDisabled();
    fireEvent.click(within(bar()).getByRole('button', { name: 'Older' }));
    expect(within(bar()).getByText('Page 2')).toBeInTheDocument();
    fireEvent.click(within(bar()).getByRole('button', { name: 'Newer' }));
    expect(within(bar()).getByText('Page 1')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'PageDown' });
    expect(within(bar()).getByText('Page 2')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'PageUp', ctrlKey: true });
    expect(within(bar()).getByText('Page 2')).toBeInTheDocument();
    const menu = await menuFor(/Sample newsletter issue 3/);
    fireEvent.keyDown(menu, { key: 'PageUp' });
    expect(within(bar()).getByText('Page 2')).toBeInTheDocument();
  });
});
