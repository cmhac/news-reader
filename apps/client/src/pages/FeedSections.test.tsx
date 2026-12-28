import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Link, Route } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { display, NOW, renderAt, where } from '../../tests/app';
import { demoFeedApi, demoTopicsApi, type DemoFeedApi } from '../data/demoApi';
import type { TopicsApi } from '../data/topicsApi';
import { TOPICS_WAIT_MS } from '../sections/useFeedLayout';
import { setCoarse, setWide } from '../test-setup';
import { AWAY_MS } from '../topics/topicBarStore';
import { FeedScreen } from './Feed';

vi.mock('@capacitor/browser', () => ({ Browser: { open: vi.fn() } }));

const HOUR = 3_600_000;
const routes = (
  <>
    <Route path="/feed/*" element={<FeedScreen />} />
    <Route path="/sources" element={<Link to="/feed">to the feed</Link>} />
  </>
);
const start = ({
  feed = demoFeedApi(NOW),
  follows = [] as string[],
  over = {} as Partial<TopicsApi>,
  path = '/feed',
  eink = false,
} = {}) => {
  const topics: TopicsApi = { ...demoTopicsApi(feed, follows), ...over };
  const view = renderAt({
    path,
    routes,
    feed,
    topics,
    ...(eink ? { display: display({ theme: 'eink' }) } : {}),
  });
  return { ...view, feed, topics };
};
const loaded = () => screen.findAllByRole('article');
/** The two parts of the feed (spec 139). */
const parts = () => screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
/** The sections of the articles; the newsletters' own Earlier is not one of them. */
const headings = () =>
  screen
    .getAllByRole('heading', { level: 3 })
    .filter((h) => !h.matches('.nr-earlier'))
    .map((h) => h.textContent);
const part = (name: string | RegExp) => screen.getByRole('region', { name });
const rowsOf = (name: string | RegExp) =>
  [...part(name).querySelectorAll('[data-row]')].map((r) => r.getAttribute('data-row'));
const list = () => document.querySelector('.nr-feed__scroll') as HTMLDivElement;

/** Another opening of the feed: the app was away for half an hour. */
const comeBack = async () => {
  const see = vi.spyOn(document, 'visibilityState', 'get');
  see.mockReturnValue('hidden');
  document.dispatchEvent(new Event('visibilitychange'));
  vi.setSystemTime(Date.now() + AWAY_MS);
  see.mockReturnValue('visible');
  await act(async () => void document.dispatchEvent(new Event('visibilitychange')));
};

/** A story newer than everything, in one topic. */
const addStory = async (feed: DemoFeedApi, id: string, topic: string, hours = -0.1) => {
  const like = (await feed.entry('demo-news-10'))!;
  const time = new Date(NOW.getTime() - hours * HOUR).toISOString();
  feed.add({
    ...like,
    id,
    feed_time: time,
    rank_time: time,
    topics: [topic],
    story_group_id: null,
    item: { ...like.item, title: `Story ${id}`, first_seen_at: time, feed_time: time },
  } as typeof like);
};

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
});
afterEach(() => {
  setWide(false);
  setCoarse(false);
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('feed sections (spec 137)', () => {
  it('goes newsletters, then articles: Latest, topics, More articles, Earlier', async () => {
    start();
    await loaded();
    expect(parts()).toEqual(['Newsletters 3 unread', 'Articles']);
    const all = headings();
    expect(all[0]).toBe('Latest');
    expect(all.slice(-2)).toEqual(['More articles', 'Earlier']);
    expect(all.length).toBeGreaterThan(4);
    expect(rowsOf('Latest')).toHaveLength(5);
  });

  it('puts followed topics right after the freshest one', async () => {
    start({ follows: ['family'] });
    await loaded();
    expect(headings()[2]).toBe('Family');
  });

  it('gives a followed topic with nothing new up to 3 stories from the past week', async () => {
    const feed = demoFeedApi(NOW);
    for (const [i, h] of [30, 40, 50, 60].entries()) await addStory(feed, `mv${i}`, '20000005', h);
    await addStory(feed, 'ancient', '20000005', 24 * 8);
    start({ feed, follows: ['movies'] });
    await loaded();
    expect(rowsOf('Movies')).toEqual(['mv0', 'mv1', 'mv2']);
    expect(rowsOf('Earlier')).toContain('mv3');
    expect(rowsOf('Earlier')).not.toContain('mv0');
  });

  it('leaves that topic out when its stories can’t load', async () => {
    const feed = demoFeedApi(NOW);
    const page = feed.page.bind(feed);
    vi.spyOn(feed, 'page').mockImplementation((f, after, o) =>
      f.kind === 'all' && f.topic ? Promise.reject(new Error('down')) : page(f, after, o),
    );
    start({ feed, follows: ['movies'] });
    await loaded();
    expect(screen.queryByRole('region', { name: 'Movies' })).toBeNull();
  });

  it('has no newsletter among the articles, whatever its topics (spec 139)', async () => {
    const feed = demoFeedApi(NOW);
    feed.patch('demo-letter-1', (e) => {
      e.topics = ['01000000'];
    });
    start({ feed });
    await loaded();
    expect(rowsOf('Arts and culture').some((id) => id?.includes('letter'))).toBe(false);
    const rows = [...document.querySelectorAll('[data-row="demo-letter-1"]')];
    expect(rows).toHaveLength(1);
    expect(rows[0]!.closest('section')).toHaveAccessibleName(/^Newsletters/);
  });

  it('keeps its order while new stories come, and works it out again on Refresh', async () => {
    setWide(true);
    const { feed } = start();
    await loaded();
    const before = headings();
    await addStory(feed, 'fresh', 'family');
    act(() => void window.dispatchEvent(new Event('focus')));
    await waitFor(() => expect(rowsOf('Latest')[0]).toBe('fresh'));
    expect(rowsOf('Latest')).toHaveLength(6);
    expect(headings()).toEqual(before);
    list().scrollTop = 500;
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    await waitFor(() => expect(rowsOf('Latest')).toHaveLength(5));
    expect(rowsOf('Latest')[0]).toBe('fresh');
    expect(list().scrollTop).toBe(0);
  });

  it('works it out again after half an hour away, showing the old order until then', async () => {
    const { feed } = start();
    await loaded();
    await addStory(feed, 'fresh', 'family');
    await comeBack();
    expect(screen.queryByRole('status', { name: 'Loading the feed' })).toBeNull();
    await waitFor(() => expect(rowsOf('Latest')).toContain('fresh'));
    await waitFor(() => expect(rowsOf('Latest')).toHaveLength(5));
  });

  it('is one list when the topics take too long, and stays one until the next opening', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    let arrive: () => void = () => undefined;
    const feed = demoFeedApi(NOW);
    const { openBar } = demoTopicsApi(feed);
    start({
      feed,
      over: {
        openBar: () => new Promise((r) => (arrive = () => void openBar().then(r))),
      },
    });
    await act(async () => void (await vi.advanceTimersByTimeAsync(100)));
    expect(screen.getByRole('status', { name: 'Loading the feed' })).toBeInTheDocument();
    await act(async () => void (await vi.advanceTimersByTimeAsync(TOPICS_WAIT_MS)));
    expect(parts()).toEqual(['Newsletters 3 unread', 'Articles']);
    expect(headings()).toEqual(['Today']);
    await act(async () => arrive());
    expect(parts()).toEqual(['Newsletters 3 unread', 'Articles']);
    expect(headings()).toEqual(['Today']);
    expect(screen.queryByRole('navigation', { name: 'Topics' })).toBeNull();
  });

  it('can be refreshed as one list while the topics are still on their way', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    setWide(true);
    const { feed } = start({ over: { openBar: () => new Promise(() => undefined) } });
    await act(async () => void (await vi.advanceTimersByTimeAsync(100)));
    await act(async () => void (await vi.advanceTimersByTimeAsync(TOPICS_WAIT_MS)));
    expect(parts()).toEqual(['Newsletters 3 unread', 'Articles']);
    expect(headings()).toEqual(['Today']);
    await addStory(feed, 'fresh', 'family');
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    await act(async () => void (await vi.advanceTimersByTimeAsync(100)));
    expect(parts()).toEqual(['Newsletters 3 unread', 'Articles']);
    expect(headings()).toEqual(['Today']);
    expect(document.querySelector('[data-row="fresh"]')).not.toBeNull();
  });

  it('checks for new items in a topic too, and drops a Refresh the reader left', async () => {
    setWide(true);
    const feed = demoFeedApi(NOW);
    const { page } = feed;
    let release: () => void = () => undefined;
    start({ feed });
    await loaded();
    vi.spyOn(feed, 'page').mockImplementationOnce(
      (...args) => new Promise((r) => (release = () => void page(...args).then(r))),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    await waitFor(() => expect(feed.page).toHaveBeenCalled());
    fireEvent.click(within(part('Family')).getByRole('button', { name: 'Family' }));
    await act(async () => release());
    await screen.findByRole('heading', { level: 1, name: 'Family' });
    await loaded();
    await addStory(feed, 'fresh', '20000780');
    fireEvent.click(await screen.findByRole('button', { name: 'Refresh' }));
    await waitFor(() => expect(document.querySelector('[data-row="fresh"]')).not.toBeNull());
  });

  it('works them out again with other outlets', async () => {
    const feed = demoFeedApi(NOW);
    start({ feed });
    await loaded();
    const counts = feed.unreadCounts.bind(feed);
    vi.spyOn(feed, 'unreadCounts').mockImplementation(async () =>
      (await counts()).map((c, i) => (i === 0 ? { ...c, hidden: !c.hidden } : c)),
    );
    const sections = vi.spyOn(feed, 'page');
    act(() => void window.dispatchEvent(new Event('focus')));
    await waitFor(() => expect(sections).toHaveBeenCalled());
    await loaded();
    expect(headings()[0]).toBe('Latest');
  });

  it('hides an earlier newsletter from its line with a swipe, after its menu', async () => {
    setCoarse(true);
    const { feed } = start();
    await loaded();
    const line = part(/^Newsletters/).querySelector('[data-row="line:demo-letter-3"] button')!;
    fireEvent.contextMenu(line);
    fireEvent.click(screen.getByRole('button', { name: 'Close the menu' }));
    const swipe = line.closest('.nr-swipe') as HTMLElement;
    Object.defineProperty(swipe, 'offsetWidth', { configurable: true, value: 300 });
    fireEvent.touchStart(swipe, { touches: [{ clientX: 250, clientY: 10 }] });
    fireEvent.touchMove(swipe, { touches: [{ clientX: 100, clientY: 10 }] });
    fireEvent.touchEnd(swipe, { touches: [] });
    await waitFor(async () => expect((await feed.entry('demo-letter-3'))?.item_hidden).toBe(true));
    // The next one takes its place.
    expect(rowsOf(/^Newsletters/)).not.toContain('line:demo-letter-3');
    expect(rowsOf(/^Newsletters/)).toContain('line:demo-letter-8');
  });
});

describe('feed sections: a topic and back (spec 137)', () => {
  it('comes back to the same place, with what was read there', async () => {
    start();
    await loaded();
    list().scrollTop = 700;
    fireEvent.click(
      within(part('Arts and culture')).getByRole('button', { name: 'Arts and culture' }),
    );
    expect(where()).toBe('/feed?topic=01000000');
    await screen.findByRole('heading', { level: 1, name: 'Arts and culture' });
    await loaded();
    list().scrollTop = 0;
    const unread = screen.getAllByRole('article').find((a) => /Unread/.test(a.textContent!))!;
    const id = unread.closest('[data-row]')!.getAttribute('data-row');
    fireEvent.contextMenu(within(unread).getAllByRole('button')[0]!);
    fireEvent.click(screen.getByRole('button', { name: 'Mark read' }));
    fireEvent.click(screen.getByRole('button', { name: /^Back/ }));
    const row = part('Arts and culture').querySelector(`[data-row="${id}"]`);
    expect(row).not.toHaveTextContent('Unread');
    expect(list().scrollTop).toBe(700);
    await act(async () => undefined);
  });

  it('comes back from another screen, but not to an order that is out of date', async () => {
    const feed = demoFeedApi(NOW);
    const topics = demoTopicsApi(feed);
    const first = renderAt({ path: '/feed', routes, feed, topics });
    await loaded();
    list().scrollTop = 700;
    first.unmount();
    const second = renderAt({ path: '/feed', routes, feed, topics });
    expect(headings()[0]).toBe('Latest');
    expect(list().scrollTop).toBe(700);
    await act(async () => undefined);
    list().scrollTop = 700;
    second.unmount();
    await comeBack();
    renderAt({ path: '/feed', routes, feed, topics });
    expect(screen.getByRole('status', { name: 'Loading the feed' })).toBeInTheDocument();
    await loaded();
    expect(list().scrollTop).toBe(0);
  });

  it('keeps the place under an open newsletter', async () => {
    const feed = demoFeedApi(NOW);
    const topics = demoTopicsApi(feed);
    const first = renderAt({ path: '/feed', routes, feed, topics });
    await loaded();
    list().scrollTop = 300;
    fireEvent.click(within(part(/^Newsletters/)).getAllByRole('button')[0]!);
    await screen.findByTitle(/^Newsletter:/);
    list().scrollTop = 0;
    first.unmount();
    renderAt({ path: '/feed', routes, feed, topics });
    expect(list().scrollTop).toBe(300);
    await act(async () => undefined);
  });
});

describe('feed sections: Wrong topic (spec 137)', () => {
  it('moves the card to its new section at once, and Undo puts it back', async () => {
    setWide(true);
    start();
    await loaded();
    const [id] = rowsOf('AI');
    const row = part('AI').querySelector(`[data-row="${id}"]`) as HTMLElement;
    fireEvent.click(within(row).getByRole('button', { name: /^More actions for/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Wrong topic…' }));
    const sheet = screen.getByRole('dialog', { name: 'Wrong topic?' });
    fireEvent.change(within(sheet).getByRole('searchbox', { name: 'Right topic' }), {
      target: { value: 'lifestyle' },
    });
    fireEvent.click(within(sheet).getAllByRole('button', { name: /^Lifestyle/ })[0]!);
    await screen.findByText('Moved to Lifestyle for you');
    const inAi = () =>
      [...document.querySelectorAll('[data-part="topic:ai"] [data-row]')].map((r) =>
        r.getAttribute('data-row'),
      );
    expect(inAi()).not.toContain(id);
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(inAi()).toContain(id));
  });

  it('leaves the new order alone when Undo comes after a Refresh', async () => {
    setWide(true);
    start();
    await loaded();
    const more = screen.getAllByRole('button', { name: /^More actions for/ });
    fireEvent.click(more[more.length - 1]!);
    fireEvent.click(screen.getByRole('button', { name: 'Wrong topic…' }));
    fireEvent.click(screen.getByRole('button', { name: 'None of these fit' }));
    await screen.findByText('Topic removed for you');
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Refresh' })).toBeEnabled());
    await act(async () => undefined);
    const before = headings();
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(screen.queryByText('Topic removed for you')).toBeNull());
    expect(headings()).toEqual(before);
  });

  it('changes nothing else when the feed is one list or was worked out again', async () => {
    setWide(true);
    const down = async () => Promise.reject(new Error('down'));
    start({ over: { openBar: down } });
    await loaded();
    expect(headings()).toEqual(['Today']);
    const more = screen.getAllByRole('button', { name: /^More actions for/ });
    fireEvent.click(more[more.length - 1]!);
    fireEvent.click(screen.getByRole('button', { name: 'Wrong topic…' }));
    fireEvent.click(screen.getByRole('button', { name: 'None of these fit' }));
    await screen.findByText('Topic removed for you');
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(screen.queryByText('Topic removed for you')).toBeNull());
    expect(headings()).toEqual(['Today']);
  });
});
