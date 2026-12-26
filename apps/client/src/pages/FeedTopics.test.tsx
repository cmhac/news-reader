import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { display, NOW, renderAt } from '../../tests/app';
import { demoFeedApi, demoTopicsApi } from '../data/demoApi';
import type { TopicsApi } from '../data/topicsApi';
import { setWide } from '../test-setup';
import { FeedScreen } from './Feed';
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
  });

  it('sits above the page bar in E-reader', async () => {
    start('/feed', {}, 'eink');
    const bar = await screen.findByRole('navigation', { name: 'Topics' });
    expect(bar).toHaveClass('nr-topicbar--pages');
  });

  it('is hidden in a single-source feed and when the reader has no topics', async () => {
    start('/feed', { counts: async () => [] });
    await screen.findAllByRole('article');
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
    const one = [{ code: '11000000', name: 'Politics', items: 1 }];
    const view = start('/feed?topic=11000000', { counts: async () => one });
    expect(await screen.findByText('1 item in your feed · newest first')).toBeInTheDocument();
    view.unmount();
    start('/feed?topic=11000000', {
      counts: async () => [{ code: '15000000', name: 'Sport', items: 3 }],
    });
    expect(await screen.findByText('newest first')).toBeInTheDocument();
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
