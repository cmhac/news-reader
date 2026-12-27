import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { display, NOW, renderAt } from '../../tests/app';
import { demoFeedApi, demoTopicsApi } from '../data/demoApi';
import type { TopicsApi } from '../data/topicsApi';
import { setWide } from '../test-setup';
import { FeedScreen } from './Feed';
import { FOLLOW_FULL } from '../topics/EditTopicsSheet';
import { SHORT_TOPICS } from '../topics/shortTopics';
import { NOT_SAVED } from './StopFollowing';

vi.mock('@capacitor/browser', () => ({ Browser: { open: vi.fn() } }));

const routes = <Route path="/feed/*" element={<FeedScreen />} />;
const where = () => screen.getByTestId('where').textContent;
const topicBar = () => screen.getByRole('navigation', { name: 'Topics' });
const start = (path = '/feed', over: Partial<TopicsApi> = {}, theme?: 'eink') => {
  const feed = demoFeedApi(NOW);
  const topics = { ...demoTopicsApi(feed), ...over };
  return renderAt({
    path,
    routes,
    feed,
    topics,
    ...(theme ? { display: display({ theme }) } : {}),
  });
};

beforeEach(() => localStorage.clear());
afterEach(() => setWide(false));

describe('feed: topic bar (spec 113 US1)', () => {
  it('shows the topics on the phone above the tabs and narrows the feed in place', async () => {
    start();
    await screen.findAllByRole('article');
    const bar = await screen.findByRole('navigation', { name: 'Topics' });
    expect(bar).toHaveClass('nr-topicbar--bottom');
    const tabs = within(bar).getAllByRole('tab');
    expect(tabs[0]).toHaveTextContent('All');
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(within(bar).getByRole('tab', { name: 'Politics' }));
    await waitFor(() => expect(where()).toBe('/feed?topic=11000000'));
    await waitFor(() =>
      expect(screen.getByText(/^\d+ items? in your feed · newest first$/)).toBeInTheDocument(),
    );
    // Spec 120: the heading names the topic and the small line no longer repeats it.
    expect(screen.getByRole('heading', { level: 1, name: 'Politics' })).toBeInTheDocument();
    expect(screen.queryByText(/^Politics · /)).toBeNull();
    await waitFor(() =>
      expect(within(topicBar()).getByRole('tab', { name: 'Politics' })).toHaveAttribute(
        'aria-selected',
        'true',
      ),
    );
    expect(within(topicBar()).queryByRole('button', { name: 'All topics' })).toBeNull();
    expect(screen.queryByText(/Same story from/)).toBeNull();
    fireEvent.click(within(topicBar()).getByRole('tab', { name: 'All' }));
    await waitFor(() => expect(where()).toBe('/feed'));
    expect(screen.getByRole('heading', { level: 1, name: 'Feed' })).toBeInTheDocument();
  });

  it('puts the picked topic’s name in the heading and takes it back off (spec 120)', async () => {
    start();
    await screen.findAllByRole('article');
    expect(screen.getByRole('heading', { level: 1, name: 'Feed' })).toBeInTheDocument();
    fireEvent.click(
      within(await screen.findByRole('navigation', { name: 'Topics' })).getByRole('tab', {
        name: 'Politics',
      }),
    );
    await screen.findByRole('heading', { level: 1, name: 'Politics' });
    const other = within(topicBar())
      .getAllByRole('tab')
      .find((t) => !/^(All|Politics)$/.test(t.textContent ?? ''))!;
    const name = other.textContent!;
    fireEvent.click(other);
    await screen.findByRole('heading', { level: 1, name });
    // The list keeps its spoken name.
    expect(screen.getByRole('region', { name: 'Feed' })).toBeInTheDocument();
  });

  it('names the topic from a link in the heading (spec 120)', async () => {
    start('/feed?topic=11000000');
    await screen.findAllByRole('article');
    await screen.findByRole('heading', { level: 1, name: 'Politics' });
    expect(screen.getByText(/^\d+ items? in your feed · newest first$/)).toBeInTheDocument();
  });

  it('sits under the header on computers', async () => {
    setWide(true);
    start('/feed?topic=11000000');
    const bar = await screen.findByRole('navigation', { name: 'Topics' });
    expect(bar).toHaveClass('nr-topicbar--top');
    fireEvent.click(within(bar).getByRole('button', { name: 'Edit topics' }));
    expect(await screen.findByRole('dialog', { name: 'Topics' })).toBeInTheDocument();
  });

  it('sits above the page bar in E-reader', async () => {
    start('/feed', {}, 'eink');
    const bar = await screen.findByRole('navigation', { name: 'Topics' });
    expect(bar).toHaveClass('nr-topicbar--pages');
  });

  it('is hidden in a single-source feed, and keeps Edit topics when nothing loads', async () => {
    const down = async () => Promise.reject(new Error('down'));
    const view = start('/feed', { openBar: down, followed: down, topicItems: down, tree: down });
    const bar = await screen.findByRole('navigation', { name: 'Topics' });
    expect(within(bar).getAllByRole('tab')).toHaveLength(1);
    expect(within(bar).getByRole('button', { name: 'Edit topics' })).toBeInTheDocument();
    view.unmount();
    start('/feed?source=chicago-tribune');
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByRole('navigation', { name: 'Topics' })).toBeNull();
  });

  it('leaves Wrong topic… out of the menu until the topic list has loaded', async () => {
    setWide(true);
    start('/feed', { tree: () => new Promise(() => undefined) });
    await screen.findAllByRole('article');
    const more = screen.getAllByRole('button', { name: /^More actions for/ });
    fireEvent.click(more[more.length - 1]!);
    expect(screen.queryByRole('button', { name: 'Wrong topic…' })).toBeNull();
  });
});

describe('feed: topic header count (spec 113 US1)', () => {
  it('says one item in the singular, and leaves the count out while it is unknown', async () => {
    const one = [{ topic: '11000000', items: 1, recent: 1 }];
    const view = start('/feed?topic=11000000', { topicItems: async () => one });
    expect(await screen.findByText('1 item in your feed · newest first')).toBeInTheDocument();
    view.unmount();
    start('/feed?topic=11000000', {
      topicItems: async () => [{ topic: '15000000', items: 3, recent: 3 }],
    });
    expect(await screen.findByText('Newest first')).toBeInTheDocument();
  });

  it('says a busy topic is busier than usual, with its items from the last 2 days (spec 121)', async () => {
    const items = [{ topic: 'local-government', items: 20, recent: 12 }];
    const view = start('/feed?topic=local-government', { topicItems: async () => items });
    expect(await screen.findByText('Busier than usual · 12 items in 2 days')).toBeInTheDocument();
    view.unmount();
    start('/feed?topic=local-government', { topicItems: async () => [] });
    expect(await screen.findByText('Busier than usual')).toBeInTheDocument();
  });
});

describe('feed: a topic with no items (spec 121)', () => {
  const none = { ...demoFeedApi(NOW), page: async () => ({ entries: [], hasMore: false }) };
  const open = (topics: TopicsApi) =>
    renderAt({ path: '/feed?topic=movies', routes, feed: none, topics });

  it('says the topic has no items, not that the reader has seen everything', async () => {
    open(demoTopicsApi(none));
    expect(
      await screen.findByRole('heading', { name: 'No items in Movies right now' }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Nothing new since/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Check now' })).toBeInTheDocument();
  });

  it('names a built-in topic at once, while the topic list loads (spec 130)', async () => {
    const never = () => new Promise<never>(() => undefined);
    open({ ...demoTopicsApi(none), tree: never, openBar: never, followed: never });
    expect(
      await screen.findByRole('heading', { name: 'No items in Movies right now' }),
    ).toBeInTheDocument();
  });

  it('keeps its skeleton until a main topic’s name arrives (spec 130)', async () => {
    const never = () => new Promise<never>(() => undefined);
    renderAt({
      path: '/feed?topic=99999999',
      routes,
      feed: none,
      topics: { ...demoTopicsApi(none), tree: never },
    });
    await act(async () => void (await new Promise((r) => setTimeout(r, 30))));
    expect(screen.getByRole('status', { name: 'Loading the feed' })).toBeInTheDocument();
    expect(screen.queryByText(/this topic/)).toBeNull();
  });
});

describe('feed: Follow beside the heading (spec 121)', () => {
  it('follows and unfollows the open topic, and the bar shows it at once', async () => {
    start('/feed?topic=ai');
    fireEvent.click(await screen.findByRole('button', { name: 'Follow AI' }));
    expect(await screen.findByRole('button', { name: 'Following AI' })).toBeInTheDocument();
    expect(within(topicBar()).getAllByRole('tab')[1]).toHaveTextContent('AI');
    fireEvent.click(screen.getByRole('button', { name: 'Following AI' }));
    expect(await screen.findByRole('button', { name: 'Follow AI' })).toBeInTheDocument();
  });

  it('is left out of All, and of a topic nobody can follow', async () => {
    const view = start('/feed');
    await screen.findByRole('navigation', { name: 'Topics' });
    expect(screen.queryByRole('button', { name: /^Follow/ })).toBeNull();
    view.unmount();
    start('/feed?topic=nope');
    await screen.findByRole('navigation', { name: 'Topics' });
    expect(screen.queryByRole('button', { name: /^Follow/ })).toBeNull();
  });

  it('says when it was not saved, and when the reader follows 10 already', async () => {
    const view = start('/feed?topic=ai', { follow: () => Promise.reject(new Error('down')) });
    fireEvent.click(await screen.findByRole('button', { name: 'Follow AI' }));
    expect(await screen.findByText(NOT_SAVED)).toBeInTheDocument();
    view.unmount();
    const ten = SHORT_TOPICS.filter((t) => t.id !== 'ai').slice(0, 10);
    start('/feed?topic=ai', { followed: async () => ten.map((t) => t.id) });
    fireEvent.click(await screen.findByRole('button', { name: 'Follow AI' }));
    expect(await screen.findByText(FOLLOW_FULL)).toBeInTheDocument();
  });
});

describe('feed: Edit topics (spec 121)', () => {
  it('opens the sheet from the end of the bar, and a name opens that topic', async () => {
    start();
    fireEvent.click(await screen.findByRole('button', { name: 'Edit topics' }));
    const sheet = screen.getByRole('dialog', { name: 'Topics' });
    fireEvent.click(await within(sheet).findByRole('button', { name: 'Sport' }));
    await waitFor(() => expect(where()).toBe('/feed?topic=15000000'));
    expect(screen.queryByRole('dialog')).toBeNull();
    screen.getByRole('button', { name: 'Edit topics' }).focus();
    fireEvent.click(screen.getByRole('button', { name: 'Edit topics' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: 'Edit topics' })).toHaveFocus();
  });
});

describe('feed: story folds (spec 113 US3)', () => {
  it('folds the same story under its lead and takes an item out with Not the same story', async () => {
    setWide(true);
    start();
    await screen.findAllByRole('article');
    const toggle = await screen.findByRole('button', { name: /^Same story from 2 more outlets/ });
    const before = screen.getAllByRole('article').length;
    fireEvent.click(toggle);
    const more = await within(toggle.closest('.nr-fold') as HTMLElement).findAllByRole('button', {
      name: /^More actions for/,
    });
    fireEvent.click(more[0]!);
    fireEvent.click(screen.getByRole('button', { name: 'Not the same story' }));
    expect(await screen.findByText('Taken out of the story for you')).toBeInTheDocument();
    await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(before + 1));
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(screen.queryByText('Taken out of the story for you')).toBeNull());
  });

  it('closes the topic Undo popup and keeps the change (spec 131)', async () => {
    setWide(true);
    start();
    await screen.findAllByRole('article');
    const toggle = await screen.findByRole('button', { name: /^Same story from 2 more outlets/ });
    const before = screen.getAllByRole('article').length;
    fireEvent.click(toggle);
    const more = await within(toggle.closest('.nr-fold') as HTMLElement).findAllByRole('button', {
      name: /^More actions for/,
    });
    fireEvent.click(more[0]!);
    fireEvent.click(screen.getByRole('button', { name: 'Not the same story' }));
    await screen.findByText('Taken out of the story for you');
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByText('Taken out of the story for you')).toBeNull();
    await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(before + 1));
  });

  it('says when Not the same story was not saved', async () => {
    setWide(true);
    start('/feed', { split: async () => Promise.reject(new Error('down')) });
    const toggle = await screen.findByRole('button', { name: /Same story from/ });
    fireEvent.click(toggle);
    const more = await within(toggle.closest('.nr-fold') as HTMLElement).findAllByRole('button', {
      name: /^More actions for/,
    });
    fireEvent.click(more[0]!);
    fireEvent.click(screen.getByRole('button', { name: 'Not the same story' }));
    expect(await screen.findByText(NOT_SAVED)).toBeInTheDocument();
  });
});

describe('feed: Wrong topic (spec 113 US4)', () => {
  const openSheet = async () => {
    setWide(true);
    await screen.findAllByRole('article');
    await screen.findByRole('navigation', { name: 'Topics' });
    const more = screen.getAllByRole('button', { name: /^More actions for/ });
    fireEvent.click(more[more.length - 1]!);
    fireEvent.click(screen.getByRole('button', { name: 'Wrong topic…' }));
    return screen.getByRole('dialog', { name: 'Wrong topic?' });
  };

  it('moves an item to the picked topic for this reader, with Undo', async () => {
    const correct = vi.fn();
    const undo = vi.fn();
    const feed = demoFeedApi(NOW);
    const topics = demoTopicsApi(feed);
    renderAt({
      path: '/feed',
      routes,
      feed,
      topics: {
        ...topics,
        correct: async (id, code) => {
          correct(id, code);
          return topics.correct(id, code);
        },
        undoCorrection: async (id) => {
          undo(id);
          return topics.undoCorrection(id);
        },
      },
    });
    const sheet = await openSheet();
    fireEvent.change(within(sheet).getByRole('searchbox', { name: 'Right topic' }), {
      target: { value: 'weather stat' },
    });
    fireEvent.click(within(sheet).getByRole('button', { name: /^Weather statistic/ }));
    expect(await screen.findByText('Moved to Weather statistic for you')).toBeInTheDocument();
    expect(correct).toHaveBeenCalledWith(expect.any(String), '20001130');
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(undo).toHaveBeenCalled());
  });

  it('removes the topic with None of these fit, and closes without a change', async () => {
    start();
    let sheet = await openSheet();
    fireEvent.keyDown(sheet, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    sheet = await openSheet();
    fireEvent.click(within(sheet).getByRole('button', { name: 'None of these fit' }));
    expect(await screen.findByText('Topic removed for you')).toBeInTheDocument();
  });

  it('lets the Undo go after six seconds', async () => {
    start();
    const sheet = await openSheet();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      fireEvent.click(within(sheet).getByRole('button', { name: 'None of these fit' }));
      expect(await screen.findByText('Topic removed for you')).toBeInTheDocument();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(6100);
      });
      await waitFor(() => expect(screen.queryByText('Topic removed for you')).toBeNull());
    } finally {
      vi.useRealTimers();
    }
  });

  it('says when a fix or its Undo was not saved', async () => {
    start('/feed', {
      undoCorrection: async () => Promise.reject(new Error('down')),
    });
    const sheet = await openSheet();
    fireEvent.click(within(sheet).getByRole('button', { name: 'None of these fit' }));
    await screen.findByText('Topic removed for you');
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(await screen.findByText(NOT_SAVED)).toBeInTheDocument();
  });

  it('says when the fix itself was not saved', async () => {
    start('/feed', { correct: async () => Promise.reject(new Error('down')) });
    const sheet = await openSheet();
    fireEvent.click(within(sheet).getByRole('button', { name: 'None of these fit' }));
    expect(await screen.findByText(NOT_SAVED)).toBeInTheDocument();
  });
});

describe('feed: newsletters and topics (spec 113 FR-018, FR-019, FR-028)', () => {
  it('names the reader’s newsletter on a story and opens it at that section', async () => {
    setWide(true);
    start();
    const toggle = await screen.findByRole('button', {
      name: 'Same story from 2 more outlets · 1 newsletter',
    });
    fireEvent.click(toggle);
    const fold = toggle.closest('.nr-fold') as HTMLElement;
    fireEvent.click(await within(fold).findByRole('button', { name: /A link inside the email/ }));
    await waitFor(() => expect(where()).toBe('/feed/letter/demo-letter-1'));
  });

  it('asks where a newsletter opened from a topic starts, and offers Wrong topic… there', async () => {
    setWide(true);
    const sectionAnchor = vi.fn(async () => 'A link inside the email');
    start('/feed/letter/demo-letter-1?topic=10000000', { sectionAnchor });
    await waitFor(() => expect(sectionAnchor).toHaveBeenCalledWith('demo-letter-1', '10000000'));
    await screen.findByTitle(/^Newsletter:/);
    fireEvent.click(await screen.findByRole('button', { name: 'More actions' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Wrong topic…' }));
    expect(screen.getByRole('dialog', { name: 'Wrong topic?' })).toBeInTheDocument();
  });

  it('opens at the top when finding the section fails', async () => {
    setWide(true);
    const sectionAnchor = vi.fn(async () => Promise.reject(new Error('down')));
    const { unmount } = start('/feed/letter/demo-letter-1?topic=10000000', { sectionAnchor });
    await waitFor(() => expect(sectionAnchor).toHaveBeenCalled());
    expect(await screen.findByTitle(/^Newsletter:/)).toBeInTheDocument();
    unmount();
  });
});

describe('feed: topic heading while loading (spec 130)', () => {
  it('draws a skeleton, not "Feed", until the topic names arrive', () => {
    start('/feed?topic=11000000', { tree: () => new Promise<never>(() => undefined) });
    expect(screen.getByRole('heading', { level: 1, name: 'Loading' })).toBeInTheDocument();
  });
});
