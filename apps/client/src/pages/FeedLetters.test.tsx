import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { display, NOW, renderAt, where } from '../../tests/app';
import { demoFeedApi, demoTopicsApi, type DemoFeedApi } from '../data/demoApi';
import { BLOCK_ATTR } from '../ereader/useFeedPager';
import { setWide } from '../test-setup';
import { FeedScreen } from './Feed';

vi.mock('@capacitor/browser', () => ({ Browser: { open: vi.fn() } }));

const ARTS = '01000000';
const routes = <Route path="/feed/*" element={<FeedScreen />} />;
const start = (path = '/feed', feed: DemoFeedApi = demoFeedApi(NOW), eink = false) =>
  renderAt({
    path,
    routes,
    feed,
    topics: demoTopicsApi(feed),
    ...(eink ? { display: display({ theme: 'eink' }) } : {}),
  });
const loaded = () => screen.findAllByRole('article');
const list = () => document.querySelector('.nr-feed__scroll') as HTMLDivElement;
const rows = () =>
  [...document.querySelectorAll('[data-row]')].map((r) => r.getAttribute('data-row')!);
const headings = (level: number) =>
  screen.queryAllByRole('heading', { level }).map((h) => h.textContent);
const openAll = () => fireEvent.click(screen.getByRole('button', { name: 'All newsletters' }));
/** Every newsletter of the sample is about the arts, as some stories are. */
const artsLetters = () => {
  const feed = demoFeedApi(NOW);
  for (let n = 1; n <= 8; n += 1)
    feed.patch(`demo-letter-${n}`, (e) => {
      e.topics = [ARTS];
    });
  return feed;
};

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
});
afterEach(() => {
  setWide(false);
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('feed: all newsletters (spec 139)', () => {
  it('opens from the feed as one list of newsletters, and Back returns to the same place', async () => {
    start();
    await loaded();
    list().scrollTop = 640;
    openAll();
    expect(where()).toBe('/feed?show=newsletters');
    await screen.findByRole('heading', { level: 1, name: 'Newsletters' });
    await loaded();
    expect(rows().every((id) => id.startsWith('demo-letter-'))).toBe(true);
    expect(rows()).toHaveLength(8);
    expect(headings(2)).not.toContain('Articles');
    expect(screen.queryByRole('navigation', { name: 'Topics' })).toBeNull();
    list().scrollTop = 0;
    fireEvent.click(screen.getByRole('button', { name: 'Back to Feed' }));
    expect(where()).toBe('/feed');
    expect(headings(2)).toEqual(['Newsletters 3 unread', 'Articles']);
    expect(list().scrollTop).toBe(640);
    await act(async () => undefined);
  });

  it('has no All newsletters row when every newsletter is already listed', async () => {
    const feed = demoFeedApi(NOW);
    await feed.setHidden('demo-letter-8', true);
    start('/feed', feed);
    await loaded();
    expect(rows()).toContain('line:demo-letter-7');
    expect(screen.queryByRole('button', { name: 'All newsletters' })).toBeNull();
  });
});

describe('feed: a topic in two parts (spec 139)', () => {
  it('has newsletters, then its articles by day', async () => {
    start(`/feed?topic=${ARTS}`, artsLetters());
    await loaded();
    expect(headings(2)).toEqual([expect.stringMatching(/^Newsletters \d unread$/), 'Articles']);
    expect(headings(3)[0]).toBe('Earlier');
    expect(headings(3)).toContain('Today');
    expect(screen.queryByRole('navigation', { name: 'Topics' })).toBeNull();
  });

  it('opens its own newsletters, named after it, and comes back to the same place', async () => {
    start(`/feed?topic=${ARTS}`, artsLetters());
    await loaded();
    list().scrollTop = 320;
    openAll();
    expect(where()).toBe(`/feed?show=newsletters&topic=${ARTS}`);
    await screen.findByRole('heading', { level: 1, name: 'Newsletters' });
    await loaded();
    expect(screen.getByText('Arts and culture', { selector: '.nr-feed__meta span' })).toBeVisible();
    expect(screen.queryByRole('button', { name: /^Follow/ })).toBeNull();
    expect(rows().every((id) => id.startsWith('demo-letter-'))).toBe(true);
    list().scrollTop = 0;
    fireEvent.click(screen.getByRole('button', { name: 'Back to Arts and culture' }));
    expect(where()).toBe(`/feed?topic=${ARTS}`);
    await screen.findByRole('heading', { level: 1, name: 'Arts and culture' });
    await waitFor(() => expect(list().scrollTop).toBe(320));
    // The place is used once: another visit starts at the top.
    fireEvent.click(screen.getByRole('button', { name: 'Back to Feed' }));
    await screen.findByRole('heading', { level: 1, name: 'Feed' });
    await act(async () => undefined);
  });

  it('comes back to the same page in E-reader', async () => {
    const rect = (top: number, height: number) =>
      ({ top, bottom: top + height, left: 0, right: 400, width: 400, height }) as DOMRect;
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(function (
      this: HTMLElement,
    ) {
      return this.classList.contains('nr-feed__scroll') ? 500 : 0;
    });
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      if (!this.hasAttribute(BLOCK_ATTR)) return rect(0, 500);
      const blocks = [...this.parentElement!.querySelectorAll(`:scope > [${BLOCK_ATTR}]`)];
      return rect(blocks.indexOf(this) * 200, 200);
    });
    start(`/feed?topic=${ARTS}`, artsLetters(), true);
    const bar = await screen.findByRole('navigation', { name: 'Feed pages' });
    while (!screen.queryByRole('button', { name: 'All newsletters' }))
      fireEvent.click(within(bar).getByRole('button', { name: 'Older' }));
    const page = within(bar).getByText(/^Page /).textContent;
    expect(page).not.toBe('Page 1');
    openAll();
    fireEvent.click(await screen.findByRole('button', { name: 'Back to Arts and culture' }));
    await waitFor(() =>
      expect(
        within(screen.getByRole('navigation', { name: 'Feed pages' })).getByText(/^Page /),
      ).toHaveTextContent(page!),
    );
  });
});
