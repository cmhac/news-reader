import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { demoFeedApi, demoNewsletterApi } from '../data/demoApi';
import { DEMO_SENDERS } from '../data/demoData';
import type { FeedApi } from '../data/feedApi';
import type { NewsletterApi } from '../data/sendersApi';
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
  listed?: boolean;
  kind?: ShellKind;
  wide?: boolean;
}

const show = async (
  id: string,
  {
    feed = demoFeedApi(NOW),
    senders = demoNewsletterApi(NOW),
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
      entry={entry}
      wide={wide}
      onBack={() => undefined}
      onMarkRead={() => undefined}
      kind={kind}
    />,
  );
};

const srcdoc = () => screen.getByTitle(/^Newsletter:/).getAttribute('srcdoc') ?? '';
const HIDDEN = 'Remote images and trackers are hidden until you load them.';

/** Spec 039: the image choices sit behind the images button in the bar. */
const imagesButton = () => screen.getByRole('button', { name: /^Images/ });
const openImages = async () => {
  const b = await screen.findByRole('button', { name: /^Images/ });
  if (b.getAttribute('aria-expanded') !== 'true') fireEvent.click(b);
  return screen.getByRole('group', { name: 'Images' });
};
const choose = async (name: string | RegExp) => {
  await openImages();
  fireEvent.click(screen.getByRole('button', { name }));
};
const menuSays = async (text: string) => {
  const menu = await openImages();
  await waitFor(() => expect(menu).toHaveTextContent(text));
};

describe('Letter images', () => {
  it('hides remote images, loads them once, then always, then stops, from the images menu', async () => {
    const senders = demoNewsletterApi(NOW);
    const save = vi.spyOn(senders, 'setAlwaysLoad');
    await show('demo-letter-1', { senders });
    await waitFor(() => expect(imagesButton()).toHaveAccessibleName('Images hidden'));
    expect(screen.queryByText(HIDDEN)).toBeNull();
    expect(srcdoc()).toContain('Remote image hidden');
    await menuSays(HIDDEN);
    await choose('Load images');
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
    await waitFor(() => expect(imagesButton()).toHaveAccessibleName('Images hidden'));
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
    await menuSays(HIDDEN);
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
    await show('demo-letter-1', { senders: missing });
    await menuSays(HIDDEN);
    expect(screen.queryByRole('button', { name: 'Always for this sender' })).toBeNull();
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
    await screen.findByRole('button', { name: 'Images hidden' });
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
    await screen.findByRole('button', { name: 'Images hidden' });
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

  it('opens the images menu from a hidden picture and focuses its first choice', async () => {
    await show('demo-letter-1', { kind: 'phone' });
    await screen.findByRole('button', { name: 'Images hidden' });
    const frame = await loadWith(
      '<div class="nr-remote-image"><span>Remote image hidden</span></div>',
    );
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    frame.contentDocument!.querySelector('span')!.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    const menu = await screen.findByRole('group', { name: 'Images' });
    expect(menu).toHaveTextContent(HIDDEN);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Load images' })).toHaveFocus());
  });

  it('closes the menu when the letter scrolls', async () => {
    await show('demo-letter-1', { kind: 'phone' });
    const frame = await loadWith('<p>Text</p>');
    await openImages();
    act(() => {
      frame.contentWindow!.dispatchEvent(new Event('scroll'));
    });
    expect(screen.queryByRole('group', { name: 'Images' })).toBeNull();
  });

  it('on the web, a hidden picture is not a button', async () => {
    await show('demo-letter-1', { kind: 'browser' });
    await screen.findByRole('button', { name: 'Images hidden' });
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

  it('has only back, images, Mark unread and Share around the newsletter', async () => {
    await show('demo-letter-1');
    await screen.findByTitle(/^Newsletter:/);
    for (const name of ['Refresh', 'Back in page', 'Forward', 'Open in browser']) {
      expect(screen.queryByRole('button', { name })).toBeNull();
    }
    for (const name of ['Back to feed', 'Images hidden', 'Mark unread', 'Share']) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument();
    }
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
