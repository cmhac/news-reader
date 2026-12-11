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
}

const show = async (
  id: string,
  {
    feed = demoFeedApi(NOW),
    senders = demoNewsletterApi(NOW),
    listed = true,
    kind = 'browser',
  }: ShowOptions = {},
) => {
  const entry = listed ? ((await feed.entry(id)) ?? undefined) : undefined;
  return render(
    <Letter
      id={id}
      api={feed}
      senders={senders}
      entry={entry}
      wide={false}
      onBack={() => undefined}
      onMarkRead={() => undefined}
      kind={kind}
    />,
  );
};

const srcdoc = () => screen.getByTitle(/^Newsletter:/).getAttribute('srcdoc') ?? '';
const HIDDEN = 'Remote images and trackers are hidden until you load them.';

describe('Letter images', () => {
  it('hides remote images with the prompt, loads them once, then always, then stops', async () => {
    const senders = demoNewsletterApi(NOW);
    const save = vi.spyOn(senders, 'setAlwaysLoad');
    await show('demo-letter-1', { senders });
    expect(await screen.findByText(HIDDEN)).toBeInTheDocument();
    expect(srcdoc()).toContain('Remote image hidden');
    fireEvent.click(screen.getByRole('button', { name: 'Load images' }));
    expect(await screen.findByText('Images loaded for this newsletter.')).toBeInTheDocument();
    await waitFor(() => expect(srcdoc()).toContain('newsletter-hero.svg'));
    expect(srcdoc()).not.toContain('track.example.test');
    fireEvent.click(screen.getByRole('button', { name: 'Always for this sender' }));
    expect(
      await screen.findByText(`Images always load from ${DEMO_SENDERS[0].name}.`),
    ).toBeVisible();
    expect(save).toHaveBeenCalledWith(DEMO_SENDERS[0].id, true);
    fireEvent.click(
      screen.getByRole('button', { name: `Stop loading images from ${DEMO_SENDERS[0].name}` }),
    );
    expect(await screen.findByText(HIDDEN)).toBeInTheDocument();
    expect(save).toHaveBeenLastCalledWith(DEMO_SENDERS[0].id, false);
    expect(srcdoc()).toContain('Remote image hidden');
  });

  it('chooses Always straight from the prompt', async () => {
    await show('demo-letter-1');
    fireEvent.click(await screen.findByRole('button', { name: 'Always for this sender' }));
    expect(
      await screen.findByText(`Images always load from ${DEMO_SENDERS[0].name}.`),
    ).toBeVisible();
    await waitFor(() => expect(srcdoc()).toContain('newsletter-hero.svg'));
  });

  it('loads at once for a sender set to always, even when opened by its address', async () => {
    await show('demo-letter-2', { listed: false });
    expect(
      await screen.findByText(`Images always load from ${DEMO_SENDERS[1].name}.`),
    ).toBeVisible();
    await waitFor(() => expect(srcdoc()).toContain('newsletter-hero.svg'));
  });

  it('keeps this opening’s choice and says so when the setting does not save', async () => {
    const api = demoNewsletterApi(NOW);
    const senders: NewsletterApi = { ...api, setAlwaysLoad: () => Promise.reject(new Error('no')) };
    await show('demo-letter-1', { senders });
    fireEvent.click(await screen.findByRole('button', { name: 'Always for this sender' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(IMAGES_NOT_SAVED);
    expect(screen.getByText('Images loaded for this newsletter.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Always for this sender' }));
    await screen.findByRole('alert');
  });

  it('stops for this opening when turning always off does not save', async () => {
    const api = demoNewsletterApi(NOW);
    const senders: NewsletterApi = {
      ...api,
      setAlwaysLoad: () => Promise.reject(new Error('no')),
    };
    await show('demo-letter-2', { senders });
    fireEvent.click(
      await screen.findByRole('button', {
        name: `Stop loading images from ${DEMO_SENDERS[1].name}`,
      }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(IMAGES_NOT_SAVED);
    expect(screen.getByText(HIDDEN)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Load images' }));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('shows the alt text of a picture that did not load', async () => {
    const feed = demoFeedApi(NOW);
    const broken: FeedApi = {
      ...feed,
      newsletterBody: async () => '<img src="https://x.test/bad.png" alt="Broken chart"><p>Hi</p>',
    };
    await show('demo-letter-1', { feed: broken });
    fireEvent.click(await screen.findByRole('button', { name: 'Load images' }));
    await waitFor(() => expect(srcdoc()).toContain('<span>Broken chart</span>'));
    expect(srcdoc()).not.toContain('bad.png');
  });

  it('shows no prompt without remote images, and no Always without a known sender', async () => {
    const feed = demoFeedApi(NOW);
    const plain: FeedApi = { ...feed, newsletterBody: async () => '<p>No pictures</p>' };
    await show('demo-letter-1', { feed: plain });
    await screen.findByTitle(/^Newsletter:/);
    expect(screen.queryByText(HIDDEN)).toBeNull();
  });

  it('offers only Load images when the sender cannot be read', async () => {
    const api = demoNewsletterApi(NOW);
    const missing: NewsletterApi = { ...api, sender: () => Promise.reject(new Error('no')) };
    await show('demo-letter-1', { senders: missing });
    expect(await screen.findByText(HIDDEN)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Always for this sender' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Load images' }));
    expect(await screen.findByText('Images loaded for this newsletter.')).toBeInTheDocument();
  });

  it('ignores a sender or picture check that finishes after closing', async () => {
    let finish: (row: Awaited<ReturnType<NewsletterApi['sender']>>) => void = () => undefined;
    const api = demoNewsletterApi(NOW);
    const slow: NewsletterApi = { ...api, sender: () => new Promise((r) => (finish = r)) };
    const row = await api.sender(DEMO_SENDERS[0].id);
    const first = await show('demo-letter-1', { senders: slow });
    await screen.findByText(HIDDEN);
    first.unmount();
    await act(async () => finish(row));
    const second = await show('demo-letter-1');
    fireEvent.click(await screen.findByRole('button', { name: 'Load images' }));
    second.unmount();
    await act(async () => new Promise((r) => setTimeout(r, 10)));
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

  it('has only Feed, Mark unread and Share around the newsletter', async () => {
    await show('demo-letter-1');
    await screen.findByTitle(/^Newsletter:/);
    for (const name of ['Refresh', 'Back in page', 'Forward', 'Open in browser']) {
      expect(screen.queryByRole('button', { name })).toBeNull();
    }
    for (const name of ['Feed', 'Mark unread', 'Share']) {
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
