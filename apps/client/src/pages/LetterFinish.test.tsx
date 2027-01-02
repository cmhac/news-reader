import type { FeedEntry } from '@news-reader/contracts';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { demoFeedApi, demoNewsletterApi } from '../data/demoApi';
import { demoShareApi } from '../data/shareApi';
import type { FeedApi } from '../data/feedApi';
import { STARTED_QUEUE_KEY } from '../feed/readQueue';
import { PLACES_KEY } from '../feed/readingPlaces';
import { Letter } from './Letter';

// Spec 128: a newsletter is read once the reader has got through 80% of it, not when it opens.
const pages = vi.hoisted(() => ({ total: 10 }));
vi.mock('../ereader/letterPages', async (actual) => ({
  ...(await actual<typeof import('../ereader/letterPages')>()),
  layOutPages: vi.fn(() => ({ total: pages.total, width: 400 })),
  showPage: vi.fn(),
}));

const NOW = new Date('2026-12-10T19:00:00Z');
const ID = 'demo-letter-1';
let resized: (() => void)[] = [];
let checked: (() => void)[] = [];
let holdPictures = false;

class FakeImage {
  onload: (() => void) | null = null;
  set src(_: string) {
    if (holdPictures) checked.push(() => this.onload?.());
    else queueMicrotask(() => this.onload?.());
  }
}

beforeEach(() => {
  localStorage.clear();
  pages.total = 10;
  resized = [];
  checked = [];
  holdPictures = false;
  vi.stubGlobal('Image', FakeImage);
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private cb: () => void) {}
      observe() {
        resized.push(this.cb);
      }
      disconnect() {}
    },
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

interface Setup {
  feed?: FeedApi;
  /** Opened from the list (default) or by its address. */
  listed?: boolean;
  read?: boolean;
  paged?: boolean;
  startAt?: string;
  queued?: boolean;
  onReread?: () => void;
}

/** Opens the sample newsletter as its host does: the list's copy follows what is marked. */
const open = async ({ feed = demoFeedApi(NOW), listed = true, read, ...rest }: Setup = {}) => {
  const setStarted = vi.spyOn(feed, 'setStarted');
  if (read !== undefined) await feed.setRead(ID, read);
  let entry = listed ? ((await feed.entry(ID)) as FeedEntry) : undefined;
  const marked: boolean[] = [];
  const ui = () => (
    <Letter
      id={ID}
      api={feed}
      senders={demoNewsletterApi(NOW)}
      shares={demoShareApi(feed)}
      entry={entry}
      wide={false}
      onBack={() => undefined}
      onMarkRead={(next) => {
        marked.push(next);
        if (entry) entry = { ...entry, is_read: next };
        queueMicrotask(() => act(() => view.rerender(ui())));
      }}
      onStopped={() => undefined}
      kind="browser"
      {...rest}
    />
  );
  const view = render(ui());
  const list = (next: FeedEntry | undefined) => {
    entry = next;
    view.rerender(ui());
  };
  await act(async () => undefined);
  return { view, marked, setStarted, feed, list };
};

/** The frame, laid out as a letter `height` tall on a 500 px screen (jsdom has no layout). */
const loaded = async (height = 5000) => {
  const frame = (await screen.findByTitle(/^Newsletter:/)) as HTMLIFrameElement;
  const doc = frame.contentDocument as Document;
  const el = { scrollTop: 0, scrollHeight: height, clientHeight: 500 };
  Object.defineProperty(doc, 'scrollingElement', { configurable: true, value: el });
  await act(async () => void fireEvent.load(frame));
  const scroll = (top: number) =>
    act(async () => {
      el.scrollTop = top;
      doc.dispatchEvent(new Event('scroll'));
    });
  const touch = () => doc.dispatchEvent(new Event('touchstart'));
  return { doc, el, scroll, touch };
};
const pick = async (name: string) => {
  fireEvent.click(await screen.findByRole('button', { name: 'More actions' }));
  await act(async () => void fireEvent.click(screen.getByRole('menuitem', { name })));
};
const seconds = (n: number) => act(async () => void vi.advanceTimersByTime(n * 1000));
const fakeClock = () => vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });

describe('reading a scrolled newsletter (spec 128 US1)', () => {
  it('stays unread when opened and left before half way, and is read at half way, once', async () => {
    const { marked } = await open();
    const { scroll } = await loaded();
    expect(marked).toEqual([]);
    await scroll(1999);
    expect(marked).toEqual([]);
    await scroll(2000);
    await scroll(4000);
    expect(marked).toEqual([true]);
  });

  it('works the same when it is opened by its address', async () => {
    const { marked } = await open({ listed: false, read: false });
    const { scroll } = await loaded();
    await scroll(4000);
    expect(marked).toEqual([true]);
    fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
    expect(screen.getByRole('menuitem', { name: 'Mark unread' })).toBeInTheDocument();
  });

  it('leaves a newsletter that is already read alone', async () => {
    const { marked, setStarted } = await open({ listed: false, read: true });
    const { scroll } = await loaded();
    await scroll(4000);
    await scroll(0);
    expect(marked).toEqual([]);
    expect(setStarted).not.toHaveBeenCalled();
  });

  it('does not count the app returning to a remembered place, only moving on from it', async () => {
    localStorage.setItem(PLACES_KEY, JSON.stringify({ [ID]: [0.9, Date.now()] }));
    const { marked, setStarted } = await open();
    const { el, scroll, touch } = await loaded();
    expect(el.scrollTop).toBe(4050);
    await scroll(4050);
    touch();
    await scroll(4050);
    expect(marked).toEqual([]);
    await scroll(4060);
    expect(marked).toEqual([true]);
    // Finishing it counts as getting into it, for a later Mark unread.
    expect(setStarted).toHaveBeenCalledTimes(1);
  });

  it('measures from where the letter settled, two seconds after opening', async () => {
    localStorage.setItem(PLACES_KEY, JSON.stringify({ [ID]: [0.85, Date.now()] }));
    const { marked } = await open();
    const { el, scroll } = await loaded();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    // The settling starts with the frame, so load it again on the stepped clock.
    await act(async () => void fireEvent.load(screen.getByTitle(/^Newsletter:/)));
    el.scrollTop = 3900;
    await act(async () => void vi.advanceTimersByTime(2000));
    await scroll(3900);
    expect(marked).toEqual([]);
    await scroll(3901);
    expect(marked).toEqual([true]);
  });

  it('does not count the jump to a section, only moving on from it', async () => {
    const { marked } = await open({ startAt: 'Sample newsletter text' });
    const frame = (await screen.findByTitle(/^Newsletter:/)) as HTMLIFrameElement;
    const doc = frame.contentDocument as Document;
    doc.body.innerHTML = '<p>Sample newsletter text</p>';
    (doc.querySelector('p') as HTMLElement).scrollIntoView = () => {
      (doc.scrollingElement as Element).scrollTop = 4200;
    };
    const { scroll, el } = await loaded();
    expect(el.scrollTop).toBe(4200);
    await scroll(4200);
    expect(marked).toEqual([]);
    await scroll(4210);
    expect(marked).toEqual([true]);
  });

  it('does not count text that moves because it was laid out again', async () => {
    const { marked } = await open();
    const { el, scroll } = await loaded();
    await scroll(1000);
    // A larger screen: the browser clamps the letter to its new end.
    el.scrollHeight = 1400;
    el.clientHeight = 800;
    await scroll(600);
    expect(marked).toEqual([]);
    el.scrollHeight = 1300;
    el.scrollTop = 500;
    await act(async () => resized.forEach((cb) => cb()));
    await scroll(500);
    expect(marked).toEqual([]);
    await scroll(499);
    expect(marked).toEqual([true]);
  });

  it('counts nothing before its pictures are checked', async () => {
    holdPictures = true;
    const { marked } = await open();
    const early = await loaded();
    await early.scroll(4500);
    expect(marked).toEqual([]);
    await act(async () => checked.forEach((done) => done()));
    const late = await loaded();
    late.touch();
    await late.scroll(4499);
    expect(marked).toEqual([true]);
  });

  it('counts nothing while Find is open, then the reader’s own scrolling', async () => {
    const { marked } = await open();
    const { scroll } = await loaded();
    await pick('Find');
    await scroll(4500);
    expect(marked).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Close find' }));
    await scroll(4500);
    expect(marked).toEqual([]);
    await scroll(4490);
    expect(marked).toEqual([true]);
  });

  it('is read on opening when it no longer exists, but not when it could not be loaded', async () => {
    const feed = demoFeedApi(NOW);
    const gone = await open({ feed: { ...feed, newsletterBody: async () => null } });
    expect(gone.marked).toEqual([true]);
    gone.view.unmount();
    const failed = await open({
      feed: { ...demoFeedApi(NOW), newsletterBody: () => Promise.reject(new Error('offline')) },
    });
    expect(await screen.findByText('This newsletter is no longer available')).toBeInTheDocument();
    expect(failed.marked).toEqual([]);
    failed.view.unmount();
    const again = await open({
      feed: { ...feed, newsletterBody: async () => null },
      read: true,
    });
    expect(again.marked).toEqual([]);
  });
});

describe('a newsletter that fits on the screen (FR-003)', () => {
  const show = (state: DocumentVisibilityState) =>
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state);

  it('is read after 5 seconds on screen, not sooner', async () => {
    fakeClock();
    const { marked } = await open();
    const { scroll } = await loaded(600);
    await scroll(100);
    await seconds(4);
    expect(marked).toEqual([]);
    await seconds(1);
    expect(marked).toEqual([true]);
  });

  it('does not count time in the background, and starts again if it grows', async () => {
    fakeClock();
    const { marked } = await open();
    const { el } = await loaded(600);
    await seconds(3);
    show('hidden');
    await seconds(60);
    show('visible');
    await seconds(1);
    expect(marked).toEqual([]);
    el.scrollHeight = 5000;
    await seconds(60);
    expect(marked).toEqual([]);
    el.scrollHeight = 600;
    await seconds(4);
    expect(marked).toEqual([]);
    await seconds(1);
    expect(marked).toEqual([true]);
  });

  it('waits for the letter to load, and stays unread after Mark unread', async () => {
    fakeClock();
    const { marked } = await open();
    await seconds(10);
    expect(marked).toEqual([]);
    await loaded(500);
    await seconds(5);
    expect(marked).toEqual([true]);
    await pick('Mark unread');
    await seconds(30);
    expect(marked).toEqual([true, false]);
  });

  it('in E-reader, counts for a single page only', async () => {
    fakeClock();
    pages.total = 2;
    const two = await open({ paged: true });
    await loaded();
    await seconds(30);
    expect(two.marked).toEqual([]);
    two.view.unmount();
    pages.total = 1;
    const one = await open({ paged: true });
    await loaded();
    await seconds(5);
    expect(one.marked).toEqual([true]);
  });
});

describe('reading by pages in E-reader (FR-004)', () => {
  const turn = (name: string) =>
    act(
      async () =>
        void fireEvent.click(
          within(screen.getByRole('navigation', { name: 'Newsletter pages' })).getByRole('button', {
            name,
          }),
        ),
    );

  it('is read on turning to page 5 of 10, and started on the first turn', async () => {
    const { marked, setStarted } = await open({ paged: true });
    await loaded();
    expect(setStarted).not.toHaveBeenCalled();
    await turn('Next');
    expect(setStarted).toHaveBeenCalledWith(ID);
    for (let i = 0; i < 2; i += 1) await turn('Next');
    expect(screen.getByText('Page 4 of 10')).toBeInTheDocument();
    expect(marked).toEqual([]);
    await turn('Next');
    expect(marked).toEqual([true]);
    expect(setStarted).toHaveBeenCalledTimes(1);
  });

  it('does not count the remembered page it opens on', async () => {
    localStorage.setItem(PLACES_KEY, JSON.stringify({ [ID]: [0.9, Date.now()] }));
    const { marked } = await open({ paged: true });
    await loaded();
    expect(screen.getByText('Page 9 of 10')).toBeInTheDocument();
    expect(marked).toEqual([]);
    await turn('Previous');
    expect(marked).toEqual([true]);
  });
});

describe('started newsletters (US2, FR-007)', () => {
  it('are recorded once, after a screen of the reader’s own scrolling', async () => {
    const { setStarted } = await open();
    const { scroll } = await loaded();
    await scroll(499);
    expect(setStarted).not.toHaveBeenCalled();
    await scroll(500);
    await scroll(1500);
    expect(setStarted.mock.calls).toEqual([[ID]]);
  });

  it('are kept on the device when they cannot be sent', async () => {
    const feed = demoFeedApi(NOW);
    feed.setStarted = () => Promise.reject(new Error('offline'));
    await open({ feed });
    const { scroll } = await loaded();
    await scroll(600);
    expect(localStorage.getItem(STARTED_QUEUE_KEY)).toContain(ID);
  });

  it('are recorded for a read one only when it is marked unread', async () => {
    const { setStarted } = await open({ read: true });
    const { scroll } = await loaded();
    await scroll(1000);
    expect(setStarted).not.toHaveBeenCalled();
    await pick('Mark unread');
    expect(setStarted).toHaveBeenCalledTimes(1);
  });
});

describe('the reader’s own choice wins (US4, FR-006)', () => {
  it('Mark unread holds for the rest of the visit, from the letter or from the feed’s menu', async () => {
    const { marked, list, feed } = await open();
    const { scroll } = await loaded();
    await scroll(4000);
    await pick('Mark unread');
    await scroll(4500);
    expect(marked).toEqual([true, false]);
    const entry = (await feed.entry(ID)) as FeedEntry;
    list({ ...entry, is_read: true });
    list({ ...entry, is_read: false });
    await scroll(4000);
    expect(marked).toEqual([true, false]);
  });

  it('the feed’s menu alone turns it off too', async () => {
    const { marked, list, feed } = await open({ read: true });
    const { scroll } = await loaded();
    list({ ...((await feed.entry(ID)) as FeedEntry), is_read: false });
    await scroll(4500);
    expect(marked).toEqual([]);
  });

  it('Mark read holds however little is read, even once it has left the list', async () => {
    const { marked, list } = await open();
    const { scroll } = await loaded();
    await pick('Mark read');
    await scroll(100);
    list(undefined);
    await scroll(4500);
    expect(marked).toEqual([true]);
    fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
    expect(screen.getByRole('menuitem', { name: 'Mark unread' })).toBeInTheDocument();
  });

  it('opened by its address, follows the list once it loads', async () => {
    const feed = demoFeedApi(NOW);
    const entry = (await feed.entry(ID)) as FeedEntry;
    let found: (e: FeedEntry) => void = () => undefined;
    feed.entry = () => new Promise((resolve) => (found = resolve));
    const { list } = await open({ feed, listed: false });
    list({ ...entry, is_read: true });
    // The answer to the first request is older than the list.
    await act(async () => found({ ...entry, is_read: false }));
    fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
    expect(screen.getByRole('menuitem', { name: 'Mark unread' })).toBeInTheDocument();
  });
});

describe('reading a queued newsletter again (spec 149)', () => {
  it('says so once when the reader gets half way through it again', async () => {
    const onReread = vi.fn();
    const { marked } = await open({ read: true, queued: true, onReread });
    const { scroll } = await loaded();
    await scroll(1500);
    expect(onReread).not.toHaveBeenCalled();
    await scroll(2500);
    await scroll(3000);
    expect(onReread).toHaveBeenCalledTimes(1);
    expect(marked).toEqual([]);
  });

  it('says so after 5 seconds when it fits on the screen', async () => {
    fakeClock();
    const onReread = vi.fn();
    await open({ read: true, queued: true, onReread });
    const { scroll } = await loaded(600);
    await scroll(100);
    await seconds(4);
    expect(onReread).not.toHaveBeenCalled();
    await seconds(8);
    expect(onReread).toHaveBeenCalledTimes(1);
  });

  it('is not asked when the newsletter was not queued when it opened', async () => {
    const onReread = vi.fn();
    await open({ read: true, onReread });
    const { scroll } = await loaded();
    await scroll(3000);
    expect(onReread).not.toHaveBeenCalled();
  });
});
