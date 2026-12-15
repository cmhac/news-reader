import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { demoFeedApi, demoNewsletterApi } from '../data/demoApi';
import { DEMO_SENDERS } from '../data/demoData';
import type { FeedApi } from '../data/feedApi';
import type { NewsletterApi } from '../data/sendersApi';
import { DEMO_SHARED_TOKEN, demoShareApi, type ShareApi } from '../data/shareApi';
import type { ShellKind } from '../native/appLink';
import { IMAGES_NOT_SAVED, LINK_NOT_OPENED, Letter } from './Letter';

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
  }: ShowOptions = {},
) => {
  const entry = listed ? ((await feed.entry(id)) ?? undefined) : undefined;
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
    />,
  );
};

const srcdoc = () => screen.getByTitle(/^Newsletter:/).getAttribute('srcdoc') ?? '';
const HIDDEN = 'Remote images and trackers are hidden until you load them.';

/**
 * Spec 047: while images are hidden the choices sit in a banner under the bar (phones: "Always",
 * named "Always load images from <sender>"); once shown, behind the images button (spec 039).
 */
const BANNER = { name: 'Remote images hidden' } as const;
const imagesButton = () => screen.getByRole('button', { name: /^Images/ });
const bannerShows = async () => {
  await screen.findByRole('region', BANNER);
  expect(screen.queryByRole('button', { name: /^Images/ })).toBeNull();
};
const inBanner = (name: string | RegExp) => {
  const banner = screen.queryByRole('region', BANNER);
  if (!banner) return null;
  const alias =
    name === 'Always for this sender' ? /^Always( for this sender$| load images)/ : name;
  return within(banner).queryByRole('button', { name: alias });
};
const openImages = async () => {
  const b = await screen.findByRole('button', { name: /^Images/ });
  if (b.getAttribute('aria-expanded') !== 'true') fireEvent.click(b);
  return screen.getByRole('group', { name: 'Images' });
};
const choose = async (name: string | RegExp) => {
  await waitFor(() =>
    expect(
      screen.queryByRole('region', BANNER) ?? screen.queryByRole('button', { name: /^Images/ }),
    ).not.toBeNull(),
  );
  const direct = inBanner(name);
  if (direct) {
    fireEvent.click(direct);
    return;
  }
  await openImages();
  fireEvent.click(screen.getByRole('button', { name }));
};
const menuSays = async (text: string) => {
  const menu = await openImages();
  await waitFor(() => expect(menu).toHaveTextContent(text));
};

describe('Letter images', () => {
  it('hides remote images behind the banner, loads them once, then always, then stops', async () => {
    const senders = demoNewsletterApi(NOW);
    const save = vi.spyOn(senders, 'setAlwaysLoad');
    await show('demo-letter-1', { senders });
    await bannerShows();
    expect(screen.getByRole('region', BANNER)).toHaveTextContent('Images hidden.');
    expect(srcdoc()).toContain('Remote image hidden');
    await choose('Load images');
    expect(screen.queryByRole('region', BANNER)).toBeNull();
    expect(screen.queryByRole('group', { name: 'Images' })).toBeNull();
    await waitFor(() =>
      expect(imagesButton()).toHaveAccessibleName('Images loaded for this newsletter'),
    );
    await waitFor(() => expect(srcdoc()).toContain('newsletter-hero.svg'));
    expect(srcdoc()).not.toContain('track.example.test');
    await choose('Always for this sender');
    await waitFor(() =>
      expect(imagesButton()).toHaveAccessibleName(
        `Images always load from ${DEMO_SENDERS[0].name}`,
      ),
    );
    expect(save).toHaveBeenCalledWith(DEMO_SENDERS[0].id, true);
    await menuSays(`Images always load from ${DEMO_SENDERS[0].name}.`);
    await choose(`Stop loading images from ${DEMO_SENDERS[0].name}`);
    await bannerShows();
    expect(save).toHaveBeenLastCalledWith(DEMO_SENDERS[0].id, false);
    expect(srcdoc()).toContain('Remote image hidden');
  });

  it('chooses Always straight from the hidden state', async () => {
    await show('demo-letter-1');
    await choose('Always for this sender');
    await waitFor(() =>
      expect(imagesButton()).toHaveAccessibleName(
        `Images always load from ${DEMO_SENDERS[0].name}`,
      ),
    );
    await waitFor(() => expect(srcdoc()).toContain('newsletter-hero.svg'));
  });

  it('loads at once for a sender set to always, even when opened by its address', async () => {
    await show('demo-letter-2', { listed: false });
    await waitFor(() =>
      expect(imagesButton()).toHaveAccessibleName(
        `Images always load from ${DEMO_SENDERS[1].name}`,
      ),
    );
    await waitFor(() => expect(srcdoc()).toContain('newsletter-hero.svg'));
  });

  it('keeps this opening’s choice and says so under the bar when the setting does not save', async () => {
    const api = demoNewsletterApi(NOW);
    const senders: NewsletterApi = { ...api, setAlwaysLoad: () => Promise.reject(new Error('no')) };
    const { container } = await show('demo-letter-1', { senders });
    await choose('Always for this sender');
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(IMAGES_NOT_SAVED);
    expect(alert.closest('.nr-frame__notices')).not.toBeNull();
    expect(container.querySelector('.nr-frame__notices')?.previousElementSibling).toHaveClass(
      'nr-frame__bar',
    );
    await menuSays('Images loaded for this newsletter.');
    await choose('Always for this sender');
    await screen.findByRole('alert');
  });

  it('stops for this opening when turning always off does not save', async () => {
    const api = demoNewsletterApi(NOW);
    const senders: NewsletterApi = {
      ...api,
      setAlwaysLoad: () => Promise.reject(new Error('no')),
    };
    await show('demo-letter-2', { senders });
    await waitFor(() => expect(imagesButton()).toHaveAccessibleName(/always load/));
    await choose(`Stop loading images from ${DEMO_SENDERS[1].name}`);
    expect(await screen.findByRole('alert')).toHaveTextContent(IMAGES_NOT_SAVED);
    await bannerShows();
    // Spec 047 (FR-011): the message sits directly below the banner.
    expect(screen.getByRole('alert').closest('.nr-frame__notices')?.previousElementSibling).toBe(
      screen.getByRole('region', BANNER),
    );
    await choose('Load images');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows the alt text of a picture that did not load', async () => {
    const feed = demoFeedApi(NOW);
    const broken: FeedApi = {
      ...feed,
      newsletterBody: async () => '<img src="https://x.test/bad.png" alt="Broken chart"><p>Hi</p>',
    };
    await show('demo-letter-1', { feed: broken });
    await choose('Load images');
    await waitFor(() => expect(srcdoc()).toContain('<span>Broken chart</span>'));
    expect(srcdoc()).not.toContain('bad.png');
  });

  it('shows no images button without remote images', async () => {
    const feed = demoFeedApi(NOW);
    const plain: FeedApi = { ...feed, newsletterBody: async () => '<p>No pictures</p>' };
    await show('demo-letter-1', { feed: plain });
    await screen.findByTitle(/^Newsletter:/);
    expect(screen.queryByRole('button', { name: /^Images/ })).toBeNull();
  });

  it('offers only Load images when the sender cannot be read', async () => {
    const api = demoNewsletterApi(NOW);
    const missing: NewsletterApi = { ...api, sender: () => Promise.reject(new Error('no')) };
    await show('demo-letter-1', { senders: missing, wide: true });
    await bannerShows();
    expect(screen.getByRole('region', BANNER)).toHaveTextContent(HIDDEN);
    expect(screen.queryByRole('button', { name: /^Always/ })).toBeNull();
    await choose('Load images');
    await waitFor(() =>
      expect(imagesButton()).toHaveAccessibleName('Images loaded for this newsletter'),
    );
    await openImages();
    expect(screen.getByRole('group', { name: 'Images' }).querySelectorAll('button')).toHaveLength(
      0,
    );
  });

  it('ignores a sender or picture check that finishes after closing', async () => {
    let finish: (row: Awaited<ReturnType<NewsletterApi['sender']>>) => void = () => undefined;
    const api = demoNewsletterApi(NOW);
    const slow: NewsletterApi = { ...api, sender: () => new Promise((r) => (finish = r)) };
    const row = await api.sender(DEMO_SENDERS[0].id);
    const first = await show('demo-letter-1', { senders: slow });
    await screen.findByRole('region', BANNER);
    first.unmount();
    await act(async () => finish(row));
    const second = await show('demo-letter-1');
    await choose('Load images');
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
    // Spec 047: the full banner sentence and both full buttons in the wide layout.
    await bannerShows();
    expect(screen.getByRole('region', BANNER)).toHaveTextContent(HIDDEN);
    expect(screen.getByRole('button', { name: 'Always for this sender' })).toBeInTheDocument();
  });

  it('desktop: no date line until an entry opened by its address has loaded', async () => {
    const feed = { ...demoFeedApi(NOW), entry: () => new Promise<never>(() => undefined) };
    const { container } = await show('demo-letter-1', { feed, listed: false, wide: true });
    await screen.findByTitle('Newsletter: Newsletter');
    expect(container.querySelector('.nr-letter__date')).toBeNull();
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Newsletter');
  });

  it('says "Newsletter" in the bar until an entry opened by its address has loaded', async () => {
    let done: (e: Awaited<ReturnType<FeedApi['entry']>>) => void = () => undefined;
    const feed = demoFeedApi(NOW);
    const entry = await feed.entry('demo-letter-1');
    const slow: FeedApi = { ...feed, entry: () => new Promise((r) => (done = r)) };
    await show('demo-letter-1', { feed: slow, listed: false });
    expect(screen.getByText('Newsletter', { selector: '.nr-frame__sender' })).toBeInTheDocument();
    await act(async () => done(entry));
    expect(
      screen.getByText(entry!.source_name, { selector: '.nr-frame__sender' }),
    ).toBeInTheDocument();
  });

  it('keeps the bar with the sender for a newsletter that is no longer stored', async () => {
    const feed = demoFeedApi(NOW);
    const gone: FeedApi = { ...feed, newsletterBody: () => Promise.reject(new Error('gone')) };
    await show('demo-letter-1', { feed: gone });
    expect(await screen.findByText('This newsletter is no longer available.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Back to feed' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Images/ })).toBeNull();
  });
});

describe('Letter images menu in the phone apps (spec 039)', () => {
  const loadWith = async (html: string) => {
    const frame = (await screen.findByTitle(/^Newsletter:/)) as HTMLIFrameElement;
    frame.contentDocument!.body.innerHTML = html;
    fireEvent.load(frame);
    return frame;
  };

  it('a hidden picture focuses the banner Load images, without loading (spec 047)', async () => {
    await show('demo-letter-1', { kind: 'phone' });
    await bannerShows();
    const frame = await loadWith(
      '<div class="nr-remote-image"><span>Remote image hidden</span></div>',
    );
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    frame.contentDocument!.querySelector('span')!.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    expect(screen.getByRole('button', { name: 'Load images' })).toHaveFocus();
    expect(screen.queryByRole('group', { name: 'Images' })).toBeNull();
    expect(srcdoc()).toContain('Remote image hidden');
  });

  it('with images shown, a hidden picture opens the images menu', async () => {
    const feed = demoFeedApi(NOW);
    const broken: FeedApi = {
      ...feed,
      newsletterBody: async () => '<img src="https://x.test/bad.png" alt="Chart"><p>Hi</p>',
    };
    await show('demo-letter-1', { kind: 'phone', feed: broken });
    await choose('Load images');
    await screen.findByRole('button', { name: 'Images loaded for this newsletter' });
    const frame = await loadWith('<div class="nr-remote-image"><span>Chart</span></div>');
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    frame.contentDocument!.querySelector('span')!.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    const menu = await screen.findByRole('group', { name: 'Images' });
    expect(menu).toHaveTextContent('Images loaded for this newsletter.');
  });

  it('closes the menu when the letter scrolls', async () => {
    await show('demo-letter-1', { kind: 'phone' });
    await choose('Load images');
    await loadWith('<p>Text</p>');
    // Spec 068: a content change (the image check finishing) swaps in a new frame; use the current one.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    const frame = await loadWith('<p>Text</p>');
    await openImages();
    act(() => {
      frame.contentWindow!.dispatchEvent(new Event('scroll'));
    });
    expect(screen.queryByRole('group', { name: 'Images' })).toBeNull();
  });

  it('on the web, a hidden picture is not a button', async () => {
    await show('demo-letter-1', { kind: 'browser' });
    await screen.findByRole('region', BANNER);
    const frame = await loadWith('<div class="nr-remote-image">Remote image hidden</div>');
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    frame.contentDocument!.querySelector('div')!.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(false);
    expect(screen.queryByRole('group', { name: 'Images' })).toBeNull();
  });
});

describe('Letter frame and links (spec 033)', () => {
  /** jsdom does not load srcdoc: put a link in the frame's document and say it loaded. */
  const loadWithLink = async (href: string) => {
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

  it('has only back, the images banner and ⋯ around the newsletter (spec 057)', async () => {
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
    expect(screen.getByRole('region', BANNER)).toBeInTheDocument();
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

  it('on desktop and the web keeps the plain sandbox and does not catch links', async () => {
    browser.open.mockClear();
    await show('demo-letter-1', { kind: 'desktop' });
    const { frame, link } = await loadWithLink('https://example.com/story');
    expect(frame.getAttribute('sandbox')).toBe('allow-popups allow-popups-to-escape-sandbox');
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    link.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(false);
    expect(browser.open).not.toHaveBeenCalled();
  });
});

describe('Letter follows the app mode (spec 041, FR-011)', () => {
  afterEach(() => document.documentElement.removeAttribute('data-mode'));

  it('re-renders an open letter in the new mode and keeps loaded images', async () => {
    await show('demo-letter-1');
    await choose('Load images');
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
    expect(await openMenu()).toEqual(['Mark unread', 'Stop following this newsletter', 'Share']);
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
      'Mark read',
      'Stop following this newsletter',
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
    await screen.findByText('Public link turned off.');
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
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not share the link.');
    await pick('Stop sharing');
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('That change was not saved. Try again.'),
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
    await pick('Stop following this newsletter');
    const dialog = await screen.findByRole('alertdialog', { name: 'Stop following Platformer?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Stop following' }));
    await waitFor(() => expect(onStopped).toHaveBeenCalledWith(DEMO_SENDERS[0].id, 'Platformer'));
    expect(decide).toHaveBeenCalledWith([DEMO_SENDERS[0].id], 'rejected');
  });

  it('cancelling the dialog changes nothing', async () => {
    const senders = demoNewsletterApi(NOW);
    const decide = vi.spyOn(senders, 'decide');
    await show('demo-letter-1', { senders });
    await pick('Stop following this newsletter');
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
    await pick('Stop following this newsletter');
    fireEvent.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {
        name: 'Stop following',
      }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'That change was not saved. Try again.',
    );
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
    expect((await openMenu())[0]).toBe('Mark unread');
  });

  it('has no Stop following while the sender is unknown', async () => {
    const feed = demoFeedApi(NOW);
    const entry = await feed.entry('demo-letter-2');
    vi.spyOn(feed, 'entry').mockResolvedValue(entry ? { ...entry, sender_id: null } : null);
    await show('demo-letter-2', { feed });
    expect(await openMenu()).not.toContain('Stop following this newsletter');
  });
});
