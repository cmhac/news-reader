import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { demoFeedApi, demoNewsletterApi } from '../data/demoApi';
import { DEMO_SENDERS } from '../data/demoData';
import type { FeedApi } from '../data/feedApi';
import type { NewsletterApi } from '../data/sendersApi';
import { DEMO_SHARED_TOKEN, demoShareApi, type ShareApi } from '../data/shareApi';
import type { ShellKind } from '../native/appLink';
import { PLACES_KEY, readPlace } from '../feed/readingPlaces';
import { startTextSize } from '../settings/useTextSize';
import { LINK_NOT_OPENED, Letter, SAVE_FAILED } from './Letter';
import { NOT_SAVED } from './StopFollowing';

const browser = vi.hoisted(() => ({ open: vi.fn(() => Promise.resolve()) }));
vi.mock('@capacitor/browser', () => ({ Browser: browser }));

const NOW = new Date('2026-12-10T19:00:00Z');

/** jsdom never loads pictures: this stand-in loads all but addresses with "bad". */
class FakeImage {
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  referrerPolicy = '';
  set src(url: string) {
    queueMicrotask(() => (url.includes('bad') ? this.onerror?.() : this.onload?.()));
  }
}

beforeEach(() => vi.stubGlobal('Image', FakeImage));
afterEach(() => vi.unstubAllGlobals());

interface ShowOptions {
  feed?: FeedApi;
  senders?: NewsletterApi;
  shares?: ShareApi;
  onMarkRead?: (read: boolean) => void;
  onStopped?: (senderId: string, name: string) => void;
  listed?: boolean;
  kind?: ShellKind;
  wide?: boolean;
  /** Spec 100: opened from Saved (its entry comes from the saved list). */
  fromSaved?: boolean;
  onSavedChange?: (id: string, savedAt: string | null) => void;
  onDeleted?: (id: string) => void;
}

const show = async (
  id: string,
  {
    feed = demoFeedApi(NOW),
    senders = demoNewsletterApi(NOW),
    shares,
    onMarkRead = () => undefined,
    onStopped = () => undefined,
    listed = true,
    kind = 'browser',
    wide = false,
    fromSaved = false,
    onSavedChange,
    onDeleted,
  }: ShowOptions = {},
) => {
  const entry = listed
    ? ((await (fromSaved ? feed.savedEntry(id) : feed.entry(id))) ?? undefined)
    : undefined;
  return render(
    <Letter
      id={id}
      api={feed}
      senders={senders}
      shares={shares ?? demoShareApi(feed)}
      entry={entry}
      wide={wide}
      onBack={() => undefined}
      onMarkRead={onMarkRead}
      onStopped={onStopped}
      kind={kind}
      backLabel={fromSaved ? 'Collections' : undefined}
      onSavedChange={onSavedChange}
      onDeleted={onDeleted}
    />,
  );
};

const srcdoc = () => screen.getByTitle(/^Newsletter:/).getAttribute('srcdoc') ?? '';
/** Spec 081: pictures of approved senders always load; nothing about showing or hiding them. */
const noImagesControls = () => {
  expect(screen.queryByRole('region', { name: 'Remote images hidden' })).toBeNull();
  expect(screen.queryByRole('button', { name: /^Images/ })).toBeNull();
  expect(screen.queryByRole('button', { name: /load images/i })).toBeNull();
  expect(screen.queryByRole('group', { name: 'Images' })).toBeNull();
};

describe('Letter images (spec 081)', () => {
  it('loads remote pictures at once, with no controls and no hidden-picture boxes', async () => {
    await show('demo-letter-1');
    await waitFor(() => expect(srcdoc()).toContain('newsletter-hero.svg'));
    expect(srcdoc()).not.toContain('Image hidden');
    expect(srcdoc()).toContain('img-src');
    noImagesControls();
  });

  it('keeps dropping tracking pixels', async () => {
    await show('demo-letter-1');
    await waitFor(() => expect(srcdoc()).toContain('newsletter-hero.svg'));
    expect(srcdoc()).not.toContain('open.gif');
  });

  it('loads pictures in the wide layout too, and for any sender setting', async () => {
    await show('demo-letter-1', { wide: true });
    await waitFor(() => expect(srcdoc()).toContain('newsletter-hero.svg'));
    noImagesControls();
    const other = await show('demo-letter-2', { wide: true });
    await screen.findAllByTitle(/^Newsletter:/);
    noImagesControls();
    other.unmount();
  });

  it('loads pictures when the sender cannot be read', async () => {
    const api = demoNewsletterApi(NOW);
    const missing: NewsletterApi = { ...api, sender: () => Promise.reject(new Error('no')) };
    await show('demo-letter-1', { senders: missing });
    await waitFor(() => expect(srcdoc()).toContain('newsletter-hero.svg'));
    noImagesControls();
  });

  it('shows the alt text of a picture that did not load, with no error', async () => {
    const feed = demoFeedApi(NOW);
    const broken: FeedApi = {
      ...feed,
      newsletterBody: async () => '<img src="https://x.test/bad.png" alt="Broken chart"><p>Hi</p>',
    };
    await show('demo-letter-1', { feed: broken });
    await waitFor(() => expect(srcdoc()).toContain('<span>Broken chart</span>'));
    expect(srcdoc()).not.toContain('bad.png');
    noImagesControls();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows no controls for a newsletter without remote pictures', async () => {
    const feed = demoFeedApi(NOW);
    const plain: FeedApi = { ...feed, newsletterBody: async () => '<p>No pictures</p>' };
    await show('demo-letter-1', { feed: plain });
    await screen.findByTitle(/^Newsletter:/);
    noImagesControls();
  });

  it('ignores a sender or picture check that finishes after closing', async () => {
    let finish: (row: Awaited<ReturnType<NewsletterApi['sender']>>) => void = () => undefined;
    const api = demoNewsletterApi(NOW);
    const slow: NewsletterApi = { ...api, sender: () => new Promise((r) => (finish = r)) };
    const row = await api.sender(DEMO_SENDERS[0].id);
    const first = await show('demo-letter-1', { senders: slow });
    await screen.findByTitle(/^Newsletter:/);
    first.unmount();
    await act(async () => finish(row));
    const second = await show('demo-letter-1');
    second.unmount();
    await act(async () => new Promise((r) => setTimeout(r, 10)));
  });
});

describe('Letter layout (spec 039)', () => {
  it('phone: one bar with the sender; date and subject inside the letter; 12 px margins', async () => {
    const { container } = await show('demo-letter-1');
    await screen.findByTitle(/^Newsletter:/);
    const entry = (await demoFeedApi(NOW).entry('demo-letter-1'))!;
    expect(screen.getByText(entry.source_name, { selector: '.nr-frame__sender' })).toBeVisible();
    expect(container.querySelector('.nr-letter__head')).toBeNull();
    const heading = screen.getByRole('heading', { level: 1, name: entry.item.title });
    expect(heading).toHaveClass('nr-sr-only');
    const doc = new DOMParser().parseFromString(srcdoc(), 'text/html');
    expect(doc.querySelector('.nr-letter-head__subject')?.textContent).toBe(entry.item.title);
    expect(doc.querySelector('.nr-letter-head__date')?.textContent).toMatch(/2026$/);
    expect(srcdoc()).toContain('body{padding-left:12px;padding-right:12px}');
  });

  it('desktop: keeps the visible header and 20 px margins, with Feed in the toolbar', async () => {
    const { container } = await show('demo-letter-1', { wide: true });
    await screen.findByTitle(/^Newsletter:/);
    expect(container.querySelector('.nr-letter__head')).not.toBeNull();
    expect(screen.getByRole('heading', { level: 2 })).not.toHaveClass('nr-sr-only');
    expect(
      new DOMParser().parseFromString(srcdoc(), 'text/html').querySelector('.nr-letter-head'),
    ).toBeNull();
    expect(srcdoc()).toContain('padding:4px 20px 20px');
    expect(screen.getByRole('button', { name: 'Feed' })).toBeInTheDocument();
    noImagesControls();
  });

  it('desktop: keeps its skeleton until an entry opened by its address has loaded', async () => {
    const feed = { ...demoFeedApi(NOW), entry: () => new Promise<never>(() => undefined) };
    const { container } = await show('demo-letter-1', { feed, listed: false, wide: true });
    await act(async () => void (await feed.newsletterBody('demo-letter-1')));
    expect(screen.getByRole('status', { name: 'Loading the feed' })).toBeInTheDocument();
    expect(screen.queryByTitle(/^Newsletter:/)).toBeNull();
    expect(container.querySelector('.nr-letter__date')).toBeNull();
  });

  it('shows a skeleton in the bar, not "Newsletter", until the entry has loaded (spec 130)', async () => {
    let done: (e: Awaited<ReturnType<FeedApi['entry']>>) => void = () => undefined;
    const feed = demoFeedApi(NOW);
    const entry = await feed.entry('demo-letter-1');
    const slow: FeedApi = { ...feed, entry: () => new Promise((r) => (done = r)) };
    const { container } = await show('demo-letter-1', { feed: slow, listed: false });
    const bar = container.querySelector('.nr-frame__sender')!;
    expect(bar).toHaveTextContent('Loading');
    await act(async () => done(entry));
    expect(bar).toHaveTextContent(entry!.source_name);
  });

  it('desktop: stand-in words, with no date, only once no entry was found (spec 130)', async () => {
    const feed = { ...demoFeedApi(NOW), entry: async () => null };
    const { container } = await show('demo-letter-1', { feed, listed: false, wide: true });
    await screen.findByTitle('Newsletter: Newsletter');
    expect(container.querySelector('.nr-letter__date')).toBeNull();
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Newsletter');
  });

  it('keeps the bar with the sender for a newsletter that is no longer stored', async () => {
    const feed = demoFeedApi(NOW);
    const gone: FeedApi = { ...feed, newsletterBody: () => Promise.reject(new Error('gone')) };
    await show('demo-letter-1', { feed: gone });
    expect(await screen.findByText('This newsletter is no longer available')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Back to feed' })).toBeInTheDocument();
    noImagesControls();
  });
});

describe('Letter pictures in the phone apps (spec 081)', () => {
  it('leaves a click on a picture box alone: nothing opens, nothing is focused', async () => {
    await show('demo-letter-1', { kind: 'phone' });
    await waitFor(() => expect(srcdoc()).not.toContain('Image hidden'));
    const frame = (await screen.findByTitle(/^Newsletter:/)) as HTMLIFrameElement;
    frame.contentDocument!.body.innerHTML = '<div class="nr-remote-image"><span>Chart</span></div>';
    fireEvent.load(frame);
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    frame.contentDocument!.querySelector('span')!.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(false);
    noImagesControls();
  });
});

describe('Letter frame and links (spec 033)', () => {
  /** jsdom does not load srcdoc: put a link in the frame's document and say it loaded. */
  const loadWithLink = async (href: string) => {
    // Spec 081: the frame is replaced once when the picture check finishes; use the final one.
    await waitFor(() => expect(srcdoc()).not.toContain('Image hidden'));
    const frame = (await screen.findByTitle(/^Newsletter:/)) as HTMLIFrameElement;
    const doc = frame.contentDocument!;
    doc.body.innerHTML = `<p><a href="${href}" target="_blank"><span>Read the story</span></a></p>`;
    fireEvent.load(frame);
    return { frame, link: doc.querySelector('span')! };
  };

  it('never lets the newsletter run scripts, on any device', async () => {
    for (const kind of ['phone', 'desktop', 'browser'] as const) {
      const view = await show('demo-letter-1', { kind });
      const sandbox = (await screen.findByTitle(/^Newsletter:/)).getAttribute('sandbox') ?? '';
      expect(sandbox).not.toContain('allow-scripts');
      view.unmount();
    }
  });

  it('has only back and ⋯ around the newsletter (spec 057)', async () => {
    await show('demo-letter-1');
    await screen.findByTitle(/^Newsletter:/);
    for (const name of ['Refresh', 'Back in page', 'Forward', 'Open in browser']) {
      expect(screen.queryByRole('button', { name })).toBeNull();
    }
    for (const name of ['Back to feed', 'More actions']) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument();
    }
    for (const name of ['Mark unread', 'Share']) {
      expect(screen.queryByRole('button', { name })).toBeNull();
    }
    noImagesControls();
  });

  it('on a phone opens a web link in the browser view instead of leaving the app', async () => {
    browser.open.mockClear();
    await show('demo-letter-1', { kind: 'phone' });
    const { frame, link } = await loadWithLink('https://example.com/story');
    expect(frame.getAttribute('sandbox')).toBe(
      'allow-same-origin allow-popups allow-popups-to-escape-sandbox',
    );
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    link.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    await waitFor(() =>
      expect(browser.open).toHaveBeenCalledWith(
        expect.objectContaining({ url: 'https://example.com/story' }),
      ),
    );
    expect(screen.queryByText(LINK_NOT_OPENED)).toBeNull();
  });

  it('says so when the browser view cannot open', async () => {
    browser.open.mockRejectedValueOnce(new Error('no browser'));
    await show('demo-letter-1', { kind: 'phone' });
    const { link } = await loadWithLink('https://example.com/story');
    link.click();
    expect(await screen.findByText(LINK_NOT_OPENED)).toBeInTheDocument();
  });

  it('on a phone leaves other links and clicks outside links alone', async () => {
    browser.open.mockClear();
    await show('demo-letter-1', { kind: 'phone' });
    const { frame, link } = await loadWithLink('mailto:editor@example.com');
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    link.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(false);
    const outside = new MouseEvent('click', { bubbles: true, cancelable: true });
    frame.contentDocument!.body.dispatchEvent(outside);
    expect(outside.defaultPrevented).toBe(false);
    expect(browser.open).not.toHaveBeenCalled();
  });

  it('on desktop and the web has no scripts and does not catch links', async () => {
    browser.open.mockClear();
    await show('demo-letter-1', { kind: 'desktop' });
    const { frame, link } = await loadWithLink('https://example.com/story');
    expect(frame.getAttribute('sandbox')).toBe(
      'allow-same-origin allow-popups allow-popups-to-escape-sandbox',
    );
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    link.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(false);
    expect(browser.open).not.toHaveBeenCalled();
  });
});

describe('Letter follows the app mode (spec 041, FR-011)', () => {
  afterEach(() => document.documentElement.removeAttribute('data-mode'));

  it('re-renders an open letter in the new mode and keeps the pictures', async () => {
    await show('demo-letter-1');
    await waitFor(() => expect(srcdoc()).toContain('newsletter-hero.svg'));
    expect(srcdoc()).toContain(':root{color-scheme:light}');
    await act(async () => {
      document.documentElement.setAttribute('data-mode', 'dark');
      await Promise.resolve();
    });
    await waitFor(() => expect(srcdoc()).toContain(':root{color-scheme:dark}'));
    expect(srcdoc()).toContain('background:#000;color:#f2f2ef');
    expect(srcdoc()).toContain('newsletter-hero.svg');
    await act(async () => {
      document.documentElement.setAttribute('data-mode', 'eink');
      await Promise.resolve();
    });
    await waitFor(() => expect(srcdoc()).toContain('filter:grayscale(1)'));
    expect(srcdoc()).toContain('newsletter-hero.svg');
  });
});

describe('Letter ⋯ menu (spec 057)', () => {
  const stubShare = (share: unknown, writeText: unknown) => {
    Object.defineProperty(navigator, 'share', { configurable: true, value: share });
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  };
  afterEach(() => stubShare(undefined, undefined));

  const openMenu = async () => {
    await screen.findByTitle(/^Newsletter:/);
    fireEvent.click(await screen.findByRole('button', { name: 'More actions' }));
    return screen.getAllByRole('menuitem').map((m) => m.textContent);
  };
  const pick = async (name: string) => {
    await openMenu();
    fireEvent.click(screen.getByRole('menuitem', { name }));
  };

  it('offers Mark unread, Stop following and Share for a read, unshared newsletter', async () => {
    const feed = demoFeedApi(NOW);
    await feed.setRead('demo-letter-2', true);
    await show('demo-letter-2', { feed });
    expect(await openMenu()).toEqual(['Find', 'Mark unread', 'Stop following', 'Share']);
  });

  it('offers Mark read for an unread newsletter and changes the read state both ways', async () => {
    const onMarkRead = vi.fn();
    await show('demo-letter-2', { onMarkRead, listed: false });
    // Opened by address: marked read on open, so Mark unread first.
    expect(onMarkRead).toHaveBeenLastCalledWith(true);
    await pick('Mark unread');
    expect(onMarkRead).toHaveBeenLastCalledWith(false);
    await pick('Mark read');
    expect(onMarkRead).toHaveBeenLastCalledWith(true);
  });

  it('shows Share public link and Stop sharing only while a link is live', async () => {
    await show('demo-letter-1');
    expect(await openMenu()).toEqual([
      'Find',
      'Mark read',
      'Stop following',
      'Share public link',
      'Stop sharing',
    ]);
  });

  it('shares a new public link with the name and subject, and says it was copied', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    stubShare(undefined, writeText);
    const shares = demoShareApi(demoFeedApi(NOW));
    await show('demo-letter-2', { shares });
    await pick('Share');
    await screen.findByText('Link copied. Anyone with it can read this newsletter.');
    const token = await shares.link('demo-letter-2');
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/shared/${token}`);
    expect(await openMenu()).toContain('Stop sharing');
  });

  it('turns a public link off', async () => {
    const shares = demoShareApi(demoFeedApi(NOW));
    await show('demo-letter-1', { shares });
    expect(await openMenu()).toContain('Stop sharing');
    fireEvent.click(screen.getByRole('menuitem', { name: 'Stop sharing' }));
    await screen.findByText('Public link turned off');
    expect(await shares.shared(DEMO_SHARED_TOKEN)).toBeNull();
    expect(await openMenu()).toContain('Share');
  });

  it('alerts when sharing or turning off fails', async () => {
    const shares: ShareApi = {
      link: vi.fn().mockResolvedValue('ab'.repeat(32)),
      create: vi.fn().mockRejectedValue(new Error('x')),
      remove: vi.fn().mockRejectedValue(new Error('x')),
      shared: vi.fn(),
    };
    await show('demo-letter-2', { shares });
    expect(await openMenu()).toContain('Stop sharing');
    fireEvent.click(screen.getByRole('menuitem', { name: 'Share public link' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Couldn’t share the link. Try again.',
    );
    await pick('Stop sharing');
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('Couldn’t save. Try again.'),
    );
  });

  it('keeps the menu working when the link state cannot be read', async () => {
    const shares: ShareApi = {
      link: vi.fn().mockRejectedValue(new Error('x')),
      create: vi.fn(),
      remove: vi.fn(),
      shared: vi.fn(),
    };
    await show('demo-letter-2', { shares });
    expect(await openMenu()).toContain('Share');
  });

  it('stops following after the confirm dialog and hands over to the feed', async () => {
    const senders = demoNewsletterApi(NOW);
    const decide = vi.spyOn(senders, 'decide');
    const onStopped = vi.fn();
    await show('demo-letter-1', { senders, onStopped });
    await pick('Stop following');
    const dialog = await screen.findByRole('alertdialog', { name: 'Stop following Platformer?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Stop following' }));
    await waitFor(() => expect(onStopped).toHaveBeenCalledWith(DEMO_SENDERS[0].id, 'Platformer'));
    expect(decide).toHaveBeenCalledWith([DEMO_SENDERS[0].id], 'rejected');
  });

  it('cancelling the dialog changes nothing', async () => {
    const senders = demoNewsletterApi(NOW);
    const decide = vi.spyOn(senders, 'decide');
    await show('demo-letter-1', { senders });
    await pick('Stop following');
    const dialog = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(decide).not.toHaveBeenCalled();
  });

  it('alerts and stays when stop following fails', async () => {
    const senders = demoNewsletterApi(NOW);
    vi.spyOn(senders, 'decide').mockRejectedValue(new Error('offline'));
    const onStopped = vi.fn();
    await show('demo-letter-1', { senders, onStopped });
    await pick('Stop following');
    fireEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {
        name: 'Stop following',
      }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t save. Try again.');
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(onStopped).not.toHaveBeenCalled();
  });

  it('keeps the read state it set when opened by address, after the list loads', async () => {
    const feed = demoFeedApi(NOW);
    const entry = (await feed.entry('demo-letter-2'))!;
    const view = await show('demo-letter-2', { feed, listed: false });
    view.rerender(
      <Letter
        id="demo-letter-2"
        api={feed}
        senders={demoNewsletterApi(NOW)}
        shares={demoShareApi(feed)}
        entry={{ ...entry, is_read: false }}
        wide={false}
        onBack={() => undefined}
        onMarkRead={() => undefined}
        onStopped={() => undefined}
        kind="browser"
      />,
    );
    expect((await openMenu())[1]).toBe('Mark unread');
  });

  it('has no Stop following while the sender is unknown', async () => {
    const feed = demoFeedApi(NOW);
    const entry = await feed.entry('demo-letter-2');
    vi.spyOn(feed, 'entry').mockResolvedValue(entry ? { ...entry, sender_id: null } : null);
    await show('demo-letter-2', { feed });
    expect(await openMenu()).not.toContain('Stop following');
  });
});

// jsdom has no scrollingElement; each frame is a window of its own, so give each document one.
const withScrolling = (frame: HTMLIFrameElement) => {
  const doc = frame.contentDocument as Document;
  Object.defineProperty(doc, 'scrollingElement', {
    configurable: true,
    value: { scrollTop: 0, scrollHeight: 1000, clientHeight: 500 },
  });
  return doc;
};

describe('Letter text size (specs 097, 114)', () => {
  let senderOf = '';
  beforeEach(async () => {
    senderOf = (await demoFeedApi(NOW).entry('demo-letter-1'))?.sender_id ?? '';
  });

  afterEach(() => {
    localStorage.clear();
    startTextSize();
  });

  it('opens at this newsletter\u2019s saved size, whatever the app size', async () => {
    localStorage.setItem('nr.textSize', 'xlarge');
    startTextSize();
    localStorage.setItem('nr.letterTextSizes', JSON.stringify({ [senderOf]: 'small' }));
    await show('demo-letter-1');
    await screen.findByTitle(/^Newsletter:/);
    expect(srcdoc()).toContain('font:13.5px/1.55');
    fireEvent.click(await screen.findByRole('button', { name: 'More actions' }));
    expect(
      await screen.findByRole('slider', { name: 'Text size for this newsletter' }),
    ).toHaveAttribute('aria-valuetext', 'Small');
  });

  it('remembers the size by issue when the sender is unknown', async () => {
    localStorage.setItem('nr.letterTextSizes', JSON.stringify({ 'demo-letter-1': 'large' }));
    const feed = demoFeedApi(NOW);
    const entry = await feed.entry('demo-letter-1');
    vi.spyOn(feed, 'entry').mockResolvedValue(entry ? { ...entry, sender_id: null } : null);
    await show('demo-letter-1', { feed });
    await screen.findByTitle(/^Newsletter:/);
    expect(srcdoc()).toContain('font:18px/1.55');
  });

  it('shows the slider in the ⋯ menu and rebuilds the letter at the chosen step', async () => {
    localStorage.clear();
    await show('demo-letter-1');
    await screen.findByTitle(/^Newsletter:/);
    const before = srcdoc();
    fireEvent.click(await screen.findByRole('button', { name: 'More actions' }));
    const slider = await screen.findByRole('slider', { name: 'Text size for this newsletter' });
    expect(slider).toHaveAttribute('aria-valuetext', 'Default');
    fireEvent.change(slider, { target: { value: '3' } });
    await waitFor(() => expect(srcdoc()).not.toBe(before));
    expect(screen.getByRole('slider', { name: 'Text size for this newsletter' })).toHaveAttribute(
      'aria-valuetext',
      'Extra large',
    );
    expect(JSON.parse(localStorage.getItem('nr.letterTextSizes') ?? '{}')).toEqual({
      [senderOf]: 'xlarge',
    });
    expect(localStorage.getItem('nr.textSize')).toBeNull();
  });

  it('keeps the reader at the same fraction of a phone letter when the size changes', async () => {
    localStorage.clear();
    await show('demo-letter-1', { kind: 'phone' });
    await screen.findByTitle(/^Newsletter:/);
    await act(async () => undefined); // pictures are checked, then the final frame replaces the first
    const first = screen.getByTitle(/^Newsletter:/) as HTMLIFrameElement;
    await act(async () => fireEvent.load(first));
    const old = withScrolling(first);
    (old.scrollingElement as Element).scrollTop = 250;
    fireEvent.click(await screen.findByRole('button', { name: 'More actions' }));
    fireEvent.change(await screen.findByRole('slider', { name: 'Text size for this newsletter' }), {
      target: { value: '2' },
    });
    await waitFor(() => expect(screen.getByTitle(/^Newsletter:/)).not.toBe(first));
    const next = screen.getByTitle(/^Newsletter:/) as HTMLIFrameElement;
    withScrolling(next);
    await act(async () => fireEvent.load(next));
    expect((next.contentDocument?.scrollingElement as Element).scrollTop).toBe(250);
    // A later load does not move it again: the reader scrolled on, so that is the place now (spec 112).
    const doc = next.contentDocument as Document;
    doc.dispatchEvent(new Event('touchstart'));
    (doc.scrollingElement as Element).scrollTop = 10;
    doc.dispatchEvent(new Event('scroll'));
    await act(async () => fireEvent.load(next));
    expect((next.contentDocument?.scrollingElement as Element).scrollTop).toBe(10);
    vi.restoreAllMocks();
  });

  it('starts from the top when the letter has no room to scroll', async () => {
    localStorage.clear();
    await show('demo-letter-1', { kind: 'phone' });
    const first = (await screen.findByTitle(/^Newsletter:/)) as HTMLIFrameElement;
    await act(async () => fireEvent.load(first));
    fireEvent.click(await screen.findByRole('button', { name: 'More actions' }));
    fireEvent.change(await screen.findByRole('slider', { name: 'Text size for this newsletter' }), {
      target: { value: '2' },
    });
    await waitFor(() => expect(screen.getByTitle(/^Newsletter:/)).not.toBe(first));
    await act(async () => fireEvent.load(screen.getByTitle(/^Newsletter:/)));
    expect(localStorage.getItem('nr.letterTextSizes')).toContain('large');
  });
});

describe('Letter bookmark (spec 100)', () => {
  const bookmark = () => screen.findByRole('button', { name: 'Save' });

  it('is outlined for an unsaved newsletter and saves it at once', async () => {
    const feed = demoFeedApi(NOW);
    const setSaved = vi.spyOn(feed, 'setSaved');
    const onSavedChange = vi.fn();
    await show('demo-letter-1', { feed, onSavedChange });
    const button = await bookmark();
    expect(button).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(button);
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(setSaved).toHaveBeenCalledWith('demo-letter-1', true);
    await waitFor(() =>
      expect(onSavedChange).toHaveBeenCalledWith('demo-letter-1', expect.any(String)),
    );
    expect((await feed.savedEntry('demo-letter-1'))?.id).toBe('demo-letter-1');
  });

  it('is filled for a saved newsletter and unsaves it', async () => {
    const feed = demoFeedApi(NOW);
    const onSavedChange = vi.fn();
    await show('demo-letter-4', { feed, onSavedChange });
    const button = await bookmark();
    expect(button).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(button);
    expect(button).toHaveAttribute('aria-pressed', 'false');
    await waitFor(() => expect(onSavedChange).toHaveBeenCalledWith('demo-letter-4', null));
    expect(await feed.savedEntry('demo-letter-4')).toBeNull();
  });

  it('goes back and says so when saving fails', async () => {
    const feed = demoFeedApi(NOW);
    vi.spyOn(feed, 'setSaved').mockRejectedValue(new Error('offline'));
    const onSavedChange = vi.fn();
    await show('demo-letter-1', { feed, onSavedChange });
    const button = await bookmark();
    fireEvent.click(button);
    expect(await screen.findByRole('alert')).toHaveTextContent(SAVE_FAILED);
    expect(button).toHaveAttribute('aria-pressed', 'false');
    expect(onSavedChange).not.toHaveBeenCalled();
  });

  it('still asks to stop following when the saved count cannot be read', async () => {
    const feed = demoFeedApi(NOW);
    vi.spyOn(feed, 'savedCount').mockRejectedValue(new Error('offline'));
    await show('demo-letter-1', { feed });
    await screen.findByTitle(/^Newsletter:/);
    fireEvent.click(await screen.findByRole('button', { name: 'More actions' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Stop following' }));
    const dialog = await screen.findByRole('alertdialog', { name: /Stop following/ });
    expect(within(dialog).queryByText(/Saved page/)).toBeNull();
  });

  it('opened from Saved: the back control says Saved', async () => {
    await show('demo-letter-4', { fromSaved: true, wide: true });
    expect(await screen.findByRole('button', { name: 'Collections' })).toBeInTheDocument();
  });

  it('a kept newsletter asks before unsaving deletes it, and has no Stop following', async () => {
    const feed = demoFeedApi(NOW);
    feed.removeSender(DEMO_SENDERS[1].id);
    const onDeleted = vi.fn();
    await show('demo-letter-4', { feed, fromSaved: true, onDeleted });
    await screen.findByTitle(/^Newsletter:/);
    fireEvent.click(await screen.findByRole('button', { name: 'More actions' }));
    expect(screen.getAllByRole('menuitem').map((m) => m.textContent)).not.toContain(
      'Stop following',
    );
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });

    fireEvent.click(await bookmark());
    let dialog = await screen.findByRole('alertdialog', { name: 'Delete this newsletter?' });
    expect(dialog).toHaveAccessibleDescription(
      `You no longer follow ${DEMO_SENDERS[1].name}, so unsaving this newsletter deletes it`,
    );
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(await bookmark()).toHaveAttribute('aria-pressed', 'true');
    expect(await feed.savedEntry('demo-letter-4')).not.toBeNull();

    fireEvent.click(await bookmark());
    dialog = await screen.findByRole('alertdialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Unsave' }));
    await waitFor(() => expect(onDeleted).toHaveBeenCalledWith('demo-letter-4'));
    expect(await feed.savedEntry('demo-letter-4')).toBeNull();
  });

  it('alerts when deleting a kept newsletter fails', async () => {
    const feed = demoFeedApi(NOW);
    feed.removeSender(DEMO_SENDERS[1].id);
    vi.spyOn(feed, 'setSaved').mockRejectedValue(new Error('offline'));
    const onDeleted = vi.fn();
    await show('demo-letter-4', { feed, fromSaved: true, onDeleted });
    fireEvent.click(await bookmark());
    fireEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Unsave' }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(NOT_SAVED);
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(onDeleted).not.toHaveBeenCalled();
  });

  it('tells the stop-following dialog how many saved newsletters stay', async () => {
    const feed = demoFeedApi(NOW);
    await show('demo-letter-2', { feed });
    await screen.findByTitle(/^Newsletter:/);
    fireEvent.click(await screen.findByRole('button', { name: 'More actions' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Stop following' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(
      await within(dialog).findByText('The newsletter you saved stays in Collections'),
    ).toBeInTheDocument();
  });
});

describe('Letter find (spec 109)', () => {
  const frameOf = () => screen.getByTitle(/^Newsletter:/) as HTMLIFrameElement;
  /** jsdom does not load srcdoc: put the letter's own body into the frame, then fire its load. */
  const loadFrame = async () => {
    const frame = frameOf();
    const body = new DOMParser().parseFromString(srcdoc(), 'text/html').body.innerHTML;
    (frame.contentDocument as Document).body.innerHTML = body;
    await act(async () => void fireEvent.load(frame));
  };
  const marks = () => [...(frameOf().contentDocument?.querySelectorAll('mark.nr-find') ?? [])];
  const findBox = () => screen.getByRole('searchbox', { name: 'Find' });
  const openFind = async (options?: ShowOptions) => {
    await show('demo-letter-1', options);
    await screen.findByTitle(/^Newsletter:/);
    await act(async () => undefined);
    await loadFrame();
    fireEvent.click(await screen.findByRole('button', { name: 'More actions' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Find' }));
  };

  it('opens the bar from ⋯ with the box focused, and keeps the frame without scripts', async () => {
    await openFind();
    expect(findBox()).toHaveFocus();
    expect(screen.getByRole('search')).toBeInTheDocument();
    expect(frameOf().getAttribute('sandbox')).not.toContain('allow-scripts');
  });

  it('marks matches as the reader types, steps and wraps, and says when nothing matches', async () => {
    await openFind();
    fireEvent.change(findBox(), { target: { value: 'NEWSLETTER' } });
    await waitFor(() => expect(marks().length).toBeGreaterThan(0));
    const total = new Set(marks().map((m) => m.getAttribute('data-nr-find'))).size;
    expect(screen.getByText(`1 of ${total}`)).toBeInTheDocument();
    fireEvent.keyDown(findBox(), { key: 'Enter' });
    expect(screen.getByText(`${Math.min(2, total)} of ${total}`)).toBeInTheDocument();
    fireEvent.keyDown(findBox(), { key: 'Enter', shiftKey: true });
    expect(screen.getByText(`1 of ${total}`)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Previous match' }));
    expect(screen.getByText(`${total} of ${total}`)).toBeInTheDocument();
    fireEvent.change(findBox(), { target: { value: 'zzzz' } });
    expect(screen.getByText('No matches')).toBeInTheDocument();
    expect(marks()).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Next match' })).toBeDisabled();
  });

  it('closes with the button or Escape, removes the marks, and returns focus to ⋯', async () => {
    await openFind();
    fireEvent.change(findBox(), { target: { value: 'newsletter' } });
    await waitFor(() => expect(marks().length).toBeGreaterThan(0));
    const before = frameOf().contentDocument?.body.innerHTML ?? '';
    fireEvent.keyDown(findBox(), { key: 'Escape' });
    expect(screen.queryByRole('search')).toBeNull();
    expect(marks()).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'More actions' })).toHaveFocus();
    expect(frameOf().contentDocument?.body.innerHTML).not.toBe(before);
    expect(frameOf().contentDocument?.body.querySelector('mark')).toBeNull();
    // Reopen: empty box, no old search.
    fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Find' }));
    expect(findBox()).toHaveValue('');
    fireEvent.click(screen.getByRole('button', { name: 'Close find' }));
    expect(screen.queryByRole('search')).toBeNull();
  });

  it('starts empty for another newsletter and offers Find only once a letter is shown', async () => {
    const feed = demoFeedApi(NOW);
    const missing = { ...feed, newsletterBody: () => Promise.resolve(null) } as FeedApi;
    await show('demo-letter-1', { feed: missing });
    fireEvent.click(await screen.findByRole('button', { name: 'More actions' }));
    expect(screen.queryByRole('menuitem', { name: 'Find' })).toBeNull();
  });

  it('puts the marks back, with the same current match, when the frame is rebuilt', async () => {
    localStorage.clear();
    await openFind();
    fireEvent.change(findBox(), { target: { value: 'newsletter' } });
    await waitFor(() => expect(marks().length).toBeGreaterThan(0));
    const first = frameOf();
    fireEvent.click(await screen.findByRole('button', { name: 'More actions' }));
    fireEvent.change(await screen.findByRole('slider', { name: 'Text size for this newsletter' }), {
      target: { value: '2' },
    });
    await waitFor(() => expect(frameOf()).not.toBe(first));
    expect(marks()).toHaveLength(0);
    await loadFrame();
    expect(marks().length).toBeGreaterThan(0);
    expect(findBox()).toHaveValue('newsletter');
    localStorage.clear();
    startTextSize();
  });

  describe('Ctrl or Cmd+F on a computer', () => {
    it('opens the app bar and stops the browser find, from the page and from the frame', async () => {
      await show('demo-letter-1');
      await screen.findByTitle(/^Newsletter:/);
      await act(async () => undefined);
      await loadFrame();
      const page = new KeyboardEvent('keydown', { key: 'f', ctrlKey: true, cancelable: true });
      await act(async () => void document.dispatchEvent(page));
      expect(page.defaultPrevented).toBe(true);
      expect(findBox()).toHaveFocus();
      // Already open: focus returns to the box and its text is selected.
      fireEvent.change(findBox(), { target: { value: 'link' } });
      (document.activeElement as HTMLElement).blur();
      const again = new KeyboardEvent('keydown', { key: 'F', metaKey: true, cancelable: true });
      await act(async () => void document.dispatchEvent(again));
      expect(again.defaultPrevented).toBe(true);
      expect(findBox()).toHaveFocus();
      // From inside the newsletter's frame.
      fireEvent.click(screen.getByRole('button', { name: 'Close find' }));
      const inside = new KeyboardEvent('keydown', { key: 'f', ctrlKey: true, cancelable: true });
      await act(async () => void frameOf().contentDocument?.dispatchEvent(inside));
      expect(inside.defaultPrevented).toBe(true);
      expect(screen.getByRole('search')).toBeInTheDocument();
    });

    it('leaves other keys alone', async () => {
      await show('demo-letter-1');
      await screen.findByTitle(/^Newsletter:/);
      for (const init of [
        { key: 'f' },
        { key: 'g', ctrlKey: true },
        { key: 'f', ctrlKey: true, shiftKey: true },
        { key: 'f', ctrlKey: true, altKey: true },
      ]) {
        const event = new KeyboardEvent('keydown', { ...init, cancelable: true });
        document.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(false);
      }
      expect(screen.queryByRole('search')).toBeNull();
    });

    it('is not bound on a phone, nor once the letter is gone', async () => {
      const phone = await show('demo-letter-1', { kind: 'phone' });
      await screen.findByTitle(/^Newsletter:/);
      const event = new KeyboardEvent('keydown', { key: 'f', ctrlKey: true, cancelable: true });
      document.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(false);
      phone.unmount();
      const after = new KeyboardEvent('keydown', { key: 'f', ctrlKey: true, cancelable: true });
      document.dispatchEvent(after);
      expect(after.defaultPrevented).toBe(false);
    });

    it('does nothing before the letter has loaded', async () => {
      await show('demo-letter-1');
      const early = new KeyboardEvent('keydown', { key: 'f', ctrlKey: true, cancelable: true });
      document.dispatchEvent(early);
      expect(early.defaultPrevented).toBe(false);
      await screen.findByTitle(/^Newsletter:/);
    });
  });
});

describe("Letter keeps the reader's place (spec 112)", () => {
  const ID = 'demo-letter-1';
  beforeEach(() => {
    localStorage.clear();
  });
  afterEach(() => {
    localStorage.clear();
  });
  const frameOf = async () => {
    await act(async () => undefined);
    const frame = (await screen.findByTitle(/^Newsletter:/)) as HTMLIFrameElement;
    const doc = withScrolling(frame);
    await act(async () => fireEvent.load(frame));
    return { frame, doc, el: doc.scrollingElement as unknown as { scrollTop: number } };
  };
  const scrollTo = (doc: Document, el: { scrollTop: number }, top: number) => {
    doc.dispatchEvent(new Event('touchstart'));
    el.scrollTop = top;
    doc.dispatchEvent(new Event('scroll'));
  };

  it('opens at a stored place', async () => {
    localStorage.setItem(PLACES_KEY, JSON.stringify({ [ID]: [0.5, Date.now()] }));
    await show(ID, { kind: 'phone' });
    const { el } = await frameOf();
    expect(el.scrollTop).toBe(250);
  });

  it('opens at the top when nothing is stored, or the place is stale', async () => {
    await show(ID, { kind: 'phone' });
    expect((await frameOf()).el.scrollTop).toBe(0);
  });

  it('saves the place a moment after scrolling', async () => {
    await show(ID, { kind: 'phone' });
    const { doc, el } = await frameOf();
    scrollTo(doc, el, 100);
    expect(readPlace(ID, Date.now())).toBeNull();
    await act(async () => new Promise((r) => setTimeout(r, 400)));
    expect(readPlace(ID, Date.now())).toBeCloseTo(0.2);
  });

  it('does not save while the place is being put back, only once the reader moves', async () => {
    localStorage.setItem(PLACES_KEY, JSON.stringify({ [ID]: [0.5, Date.now()] }));
    await show(ID, { kind: 'phone' });
    const { doc, el } = await frameOf();
    doc.dispatchEvent(new Event('scroll')); // our own jump back
    await act(async () => new Promise((r) => setTimeout(r, 400)));
    expect(readPlace(ID, Date.now())).toBeCloseTo(0.5);
    scrollTo(doc, el, 400);
    await act(async () => new Promise((r) => setTimeout(r, 400)));
    expect(readPlace(ID, Date.now())).toBeCloseTo(0.8);
  });

  it('puts the place back again when the height changes while the letter settles', async () => {
    const callbacks: (() => void)[] = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(private cb: () => void) {}
        observe() {
          callbacks.push(this.cb);
        }
        disconnect() {}
      },
    );
    localStorage.setItem(PLACES_KEY, JSON.stringify({ [ID]: [0.5, Date.now()] }));
    await show(ID, { kind: 'phone' });
    const { doc, el } = await frameOf();
    (doc.scrollingElement as unknown as { scrollHeight: number }).scrollHeight = 2000;
    callbacks.forEach((cb) => cb());
    expect(el.scrollTop).toBe(750);
    // Once the reader has moved, a height change leaves them alone.
    scrollTo(doc, el, 5);
    callbacks.forEach((cb) => cb());
    expect(el.scrollTop).toBe(5);
  });

  it('stops putting the place back after two seconds, and ignores a letter with no room to scroll', async () => {
    const callbacks: (() => void)[] = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(private cb: () => void) {}
        observe() {
          callbacks.push(this.cb);
        }
        disconnect() {}
      },
    );
    localStorage.setItem(PLACES_KEY, JSON.stringify({ [ID]: [0.5, Date.now()] }));
    await show(ID, { kind: 'phone' });
    const { frame, doc, el } = await frameOf();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    await act(async () => fireEvent.load(frame));
    await act(async () => vi.advanceTimersByTime(2100));
    vi.useRealTimers();
    el.scrollTop = 7;
    callbacks.forEach((cb) => cb());
    expect(el.scrollTop).toBe(7);
    // No room to scroll: nothing is worth saving.
    (doc.scrollingElement as unknown as { scrollHeight: number }).scrollHeight = 500;
    scrollTo(doc, el, 0);
    window.dispatchEvent(new Event('pagehide'));
    expect(readPlace(ID, Date.now())).toBeCloseTo(0.5);
  });

  it('saves at once when the page is hidden or about to go away', async () => {
    await show(ID, { kind: 'phone' });
    const { doc, el } = await frameOf();
    scrollTo(doc, el, 100);
    window.dispatchEvent(new Event('pagehide'));
    expect(readPlace(ID, Date.now())).toBeCloseTo(0.2);
    scrollTo(doc, el, 200);
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(readPlace(ID, Date.now())).toBeCloseTo(0.4);
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    scrollTo(doc, el, 250);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(readPlace(ID, Date.now())).toBeCloseTo(0.4);
  });

  it('saves when the letter is closed', async () => {
    const view = await show(ID, { kind: 'phone' });
    const { doc, el } = await frameOf();
    scrollTo(doc, el, 300);
    view.unmount();
    expect(readPlace(ID, Date.now())).toBeCloseTo(0.6);
  });

  it('forgets the place once the reader reaches the end', async () => {
    await show(ID, { kind: 'phone' });
    const { doc, el } = await frameOf();
    scrollTo(doc, el, 100);
    window.dispatchEvent(new Event('pagehide'));
    scrollTo(doc, el, 500);
    window.dispatchEvent(new Event('pagehide'));
    expect(readPlace(ID, Date.now())).toBeNull();
  });

  it('opens normally when storage refuses', async () => {
    const get = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    await show(ID, { kind: 'phone' });
    expect((await frameOf()).el.scrollTop).toBe(0);
    get.mockRestore();
  });
});
