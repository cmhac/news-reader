import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NOW, display, renderAt, where } from '../../tests/app';
import { demoFeedApi } from '../data/demoApi';
import { FeedError, type FeedApi } from '../data/feedApi';
import { DEMO_QUEUE, demoQueueApi, type QueueApi } from '../data/queueApi';
import { BLOCK_ATTR } from '../ereader/useFeedPager';
import { setCoarse, setWide } from '../test-setup';
import { FeedScreen, QUEUE_WAIT_MS } from './Feed';
import { SavedScreen } from './Saved';

const routes = (
  <>
    <Route path="/feed/*" element={<FeedScreen />} />
    <Route path="/saved/*" element={<SavedScreen />} />
  </>
);
const start = (
  seed: readonly string[] = [],
  {
    feed = demoFeedApi(NOW),
    path = '/feed',
    theme = 'light',
    over = {},
  }: {
    feed?: FeedApi;
    path?: string;
    theme?: 'light' | 'eink';
    over?: Partial<QueueApi>;
  } = {},
) => {
  const queue = { ...demoQueueApi(feed, () => NOW, seed), ...over };
  const view = renderAt({ path, routes, feed, queue, display: display({ theme }) });
  return { ...view, feed, queue };
};
const loaded = () => screen.findAllByRole('article');
const pile = () => document.querySelector('.nr-pile');
const row = (id: string) => document.querySelector(`[data-row="${id}"]`) as HTMLElement;
const cardOf = (id: string) => row(id).querySelector('.nr-feed-item__open') as HTMLElement;
const pick = (from: HTMLElement, name: string) => {
  fireEvent.contextMenu(from);
  fireEvent.click(
    within(screen.getByRole('dialog', { name: /^Actions for/ })).getByRole('button', { name }),
  );
};
const swipe = (from: HTMLElement, by: number) => {
  const el = from.closest('.nr-swipe') as HTMLElement;
  Object.defineProperty(el, 'offsetWidth', { configurable: true, value: 300 });
  fireEvent.touchStart(el, { touches: [{ clientX: 150, clientY: 0 }] });
  fireEvent.touchMove(el, { touches: [{ clientX: 150 + by, clientY: 0 }] });
  fireEvent.touchEnd(el, { changedTouches: [{ clientX: 150 + by, clientY: 0 }] });
};
const undo = () => fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
const order = async (queue: QueueApi) => (await queue.list()).map((e) => e.id);
const list = () => document.querySelector('.nr-feed__scroll') as HTMLElement;

const NEWS = 'demo-news-1';
const LETTER = 'demo-letter-1';

beforeEach(() => {
  localStorage.clear();
  // The sample feed's day, so its items are from the last 24 hours (spec 137).
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  vi.stubGlobal('open', vi.fn());
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  setWide(false);
  setCoarse(false);
});

describe('feed: queuing (spec 149 US1)', () => {
  it('adds with a swipe right, marks the card, and Undo takes it out', async () => {
    setCoarse(true);
    const { queue } = start();
    await loaded();
    expect(pile()).toBeNull();
    swipe(cardOf(NEWS), 120);
    expect(screen.getByText('Added to queue')).toBeInTheDocument();
    expect(within(row(NEWS)).getByText('In queue')).toBeInTheDocument();
    expect(pile()).toHaveTextContent('In your queue');
    await waitFor(async () => expect(await order(queue)).toEqual([NEWS]));
    undo();
    expect(pile()).toBeNull();
    expect(screen.queryByText('In queue')).toBeNull();
    await waitFor(async () => expect(await order(queue)).toEqual([]));
  });

  it('removes a queued one with the same swipe, in the lines under Earlier too', async () => {
    setCoarse(true);
    start();
    await loaded();
    const line = document.querySelector('.nr-letterline') as HTMLElement;
    swipe(line, 120);
    expect(within(line).getByText('In queue')).toBeInTheDocument();
    swipe(line, 120);
    expect(screen.getByText('Removed from queue')).toBeInTheDocument();
    expect(within(line).queryByText('In queue')).toBeNull();
    swipe(line, -120);
    expect(screen.getByText('Hidden')).toBeInTheDocument();
  });

  it('adds with the button under ⋯ on a computer', async () => {
    setWide(true);
    start();
    await loaded();
    fireEvent.click(within(row(NEWS)).getByRole('button', { name: /^Add to queue:/ }));
    expect(
      within(row(NEWS)).getByRole('button', { name: /^Remove from queue:/ }),
    ).toBeInTheDocument();
    expect(pile()).not.toBeNull();
  });

  it('adds from the menu, in a source’s own feed too, which has no Pile', async () => {
    start([], { path: '/feed?source=demo-outlet-1' });
    await loaded();
    pick(document.querySelector('.nr-feed-item__open') as HTMLElement, 'Add to queue');
    expect(screen.getByText('Added to queue')).toBeInTheDocument();
    expect(screen.getByText('In queue')).toBeInTheDocument();
    expect(pile()).toBeNull();
  });

  it('adds from an open newsletter', async () => {
    start();
    await loaded();
    fireEvent.click(cardOf(LETTER));
    await screen.findByTitle(/^Newsletter:/);
    fireEvent.click(document.querySelector('.nr-frame .nr-action-menu__button')!);
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Add to queue' }));
    expect(screen.getByText('Added to queue')).toBeInTheDocument();
  });

  it('shows one bar at a time, the newest', async () => {
    start();
    await loaded();
    pick(cardOf(NEWS), 'Hide');
    expect(screen.getByText('Hidden')).toBeInTheDocument();
    pick(cardOf(LETTER), 'Add to queue');
    expect(screen.queryByText('Hidden')).toBeNull();
    pick(cardOf(LETTER), 'Save');
    expect(screen.getByText('Saved')).toBeInTheDocument();
    expect(screen.queryByText('Added to queue')).toBeNull();
  });

  it('takes the place of the Undo of a topic fix', async () => {
    start();
    await loaded();
    const item = row('demo-news-5') ?? row(NEWS);
    pick(item.querySelector('.nr-feed-item__open') as HTMLElement, 'Wrong topic…');
    const sheet = screen.getByRole('dialog', { name: 'Wrong topic?' });
    fireEvent.change(within(sheet).getByRole('searchbox'), { target: { value: 'lifestyle' } });
    fireEvent.click(within(sheet).getAllByRole('button', { name: /^Lifestyle/ })[0]!);
    await screen.findByText('Moved to Lifestyle for you');
    pick(cardOf(LETTER), 'Add to queue');
    expect(screen.queryByText('Moved to Lifestyle for you')).toBeNull();
    expect(screen.getByText('Added to queue')).toBeInTheDocument();
  });
});

describe('feed: the Pile (spec 149 US2)', () => {
  it('is there when the feed is, and opens the queue', async () => {
    start(DEMO_QUEUE);
    await loaded();
    expect(pile()).toHaveTextContent('Next of 5');
    fireEvent.click(pile() as HTMLElement);
    expect(where()).toBe('/saved/queue');
    await act(async () => undefined);
  });

  it('never holds the feed back for more than a second', async () => {
    vi.useRealTimers();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(NOW);
    start([], { over: { list: () => new Promise(() => undefined) } });
    await act(async () => vi.advanceTimersByTimeAsync(QUEUE_WAIT_MS - 200));
    expect(screen.queryByRole('article')).toBeNull();
    await act(async () => vi.advanceTimersByTimeAsync(300));
    expect(screen.queryAllByRole('article')).not.toHaveLength(0);
    expect(pile()).toBeNull();
  });

  it('is left out when the queue cannot be loaded', async () => {
    start(DEMO_QUEUE, { over: { list: () => Promise.reject(new FeedError('down', false)) } });
    await loaded();
    expect(pile()).toBeNull();
  });

  it('follows the queue when the feed is checked for new items', async () => {
    setWide(true);
    const { queue } = start(DEMO_QUEUE);
    await loaded();
    await queue.remove(DEMO_QUEUE[0] as string);
    vi.setSystemTime(new Date(NOW.getTime() + 60_000));
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    await waitFor(() => expect(pile()).toHaveTextContent('Next of 4'));
  });

  it('never moves the rows: its height is taken out of the scroll position', async () => {
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      if (!this.classList.contains('nr-pilebox')) return 0;
      return 100 + 8 * this.querySelectorAll('.nr-pile__edge').length;
    });
    const { queue } = start();
    await loaded();
    list().scrollTop = 500;
    pick(cardOf(NEWS), 'Add to queue');
    expect(list().scrollTop).toBe(600);
    pick(cardOf(LETTER), 'Add to queue');
    expect(list().scrollTop).toBe(608);
    pick(cardOf(LETTER), 'Remove from queue');
    pick(cardOf(NEWS), 'Remove from queue');
    expect(list().scrollTop).toBe(500);
    // At the very top too, when the reader did it.
    list().scrollTop = 0;
    pick(cardOf(NEWS), 'Add to queue');
    expect(list().scrollTop).toBe(100);
    undo();
    fireEvent.focus(window);
    await act(async () => undefined);
    // One added on another device just appears.
    list().scrollTop = 0;
    await queue.add('demo-news-2');
    fireEvent.focus(window);
    await waitFor(() => expect(pile()).not.toBeNull());
    expect(list().scrollTop).toBe(0);
  });

  it('is on the first page only in E-reader', async () => {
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
    start(DEMO_QUEUE, { theme: 'eink' });
    const older = await screen.findByRole('button', { name: 'Older' });
    expect(pile()).not.toBeNull();
    await waitFor(() => expect(document.querySelectorAll(`[${BLOCK_ATTR}]`)).toHaveLength(2));
    fireEvent.click(older);
    expect(pile()).toBeNull();
  });
});

describe('feed: leaving the queue (spec 149 US3)', () => {
  it('takes out an article that is opened or marked read, with Undo', async () => {
    const { queue } = start(DEMO_QUEUE);
    await loaded();
    fireEvent.click(cardOf('demo-news-2'));
    expect(screen.getByText('Read and removed from queue')).toBeInTheDocument();
    expect(pile()).toHaveTextContent('Next of 4');
    undo();
    expect(pile()).toHaveTextContent('Next of 5');
    await waitFor(async () => expect(await order(queue)).toEqual(DEMO_QUEUE));
    pick(cardOf('demo-news-2'), 'Mark unread');
    expect(pile()).toHaveTextContent('Next of 5');
    pick(cardOf('demo-news-2'), 'Mark read');
    expect(pile()).toHaveTextContent('Next of 4');
  });

  it('waits to say so until the newsletter is closed', async () => {
    start(DEMO_QUEUE);
    await loaded();
    fireEvent.click(cardOf(LETTER));
    await screen.findByTitle(/^Newsletter:/);
    fireEvent.click(document.querySelector('.nr-frame .nr-action-menu__button')!);
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Mark read' }));
    expect(screen.queryByText('Read and removed from queue')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Back to feed' }));
    expect(screen.getByText('Read and removed from queue')).toBeInTheDocument();
  });

  it('takes out a newsletter read before that is read again', async () => {
    vi.useRealTimers();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(NOW);
    const feed = demoFeedApi(NOW);
    await feed.setRead(LETTER, true);
    start([LETTER], { feed });
    await loaded();
    fireEvent.click(row(`line:${LETTER}`).querySelector('button') as HTMLElement);
    await screen.findByTitle(/^Newsletter:/);
    // jsdom loads no pictures, so checking them ends at its 8 s limit.
    await act(async () => vi.advanceTimersByTimeAsync(9_000));
    const frame = screen.getByTitle(/^Newsletter:/) as HTMLIFrameElement;
    Object.defineProperty(frame.contentDocument, 'scrollingElement', {
      configurable: true,
      value: { scrollTop: 0, scrollHeight: 400, clientHeight: 500 },
    });
    await act(async () => void fireEvent.load(frame));
    await act(async () => vi.advanceTimersByTimeAsync(8_000));
    fireEvent.click(screen.getByRole('button', { name: 'Back to feed' }));
    expect(screen.getByText('Read and removed from queue')).toBeInTheDocument();
  });

  it('hides a queued item out of the queue, and one Undo brings back both', async () => {
    const { queue } = start(DEMO_QUEUE);
    await loaded();
    pick(cardOf('demo-news-2'), 'Hide');
    expect(pile()).toHaveTextContent('Next of 4');
    undo();
    expect(pile()).toHaveTextContent('Next of 5');
    await waitFor(() => expect(row('demo-news-2')).not.toBeNull());
    await waitFor(async () => expect(await order(queue)).toEqual(DEMO_QUEUE));
  });
});

describe('saved lists and the queue (spec 149 FR-005)', () => {
  it('has the menu row and the mark, and reading there takes it out', async () => {
    const { queue } = start([], { path: '/saved/all' });
    const [card] = await loaded();
    const open = card!.querySelector('.nr-feed-item__open') as HTMLElement;
    pick(open, 'Add to queue');
    expect(within(card!).getByText('In queue')).toBeInTheDocument();
    await waitFor(async () => expect(await order(queue)).toHaveLength(1));
    pick(open, 'Mark read');
    expect(screen.getByText('Read and removed from queue')).toBeInTheDocument();
  });

  it('has it in an open newsletter', async () => {
    start([], { path: '/saved/all/letter/demo-letter-4' });
    await screen.findByTitle(/^Newsletter:/);
    const choose = async (name: string) => {
      fireEvent.click(document.querySelector('.nr-frame .nr-action-menu__button')!);
      fireEvent.click(await screen.findByRole('menuitem', { name }));
    };
    await choose('Add to queue');
    expect(screen.getByText('Added to queue')).toBeInTheDocument();
    await choose('Remove from queue');
    expect(screen.getByText('Removed from queue')).toBeInTheDocument();
  });
});
