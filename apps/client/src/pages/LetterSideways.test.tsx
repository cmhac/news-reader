import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { demoFeedApi, demoNewsletterApi } from '../data/demoApi';
import { demoShareApi } from '../data/shareApi';
import { setScreen } from '../test-setup';
import { Letter } from './Letter';

// Spec 148: turning the phone with a newsletter open. jsdom has no layout: the text's place on the
// screen and the page count are set by each test; the browser checks are in sideways-letter.spec.ts.
const pages = vi.hoisted(() => ({ total: 10, width: 400 }));
const anchor = vi.hoisted(() => ({ top: 120, page: 6 as number | null }));
vi.mock('../ereader/letterPages', async (actual) => ({
  ...(await actual<typeof import('../ereader/letterPages')>()),
  layOutPages: vi.fn(() => ({ ...pages })),
  showPage: vi.fn(),
}));
vi.mock('../feed/letterAnchor', async (actual) => ({
  ...(await actual<typeof import('../feed/letterAnchor')>()),
  textAtTop: vi.fn(() => ({ top: anchor.top })),
  scrollToText: vi.fn((doc: Document, at: unknown) => {
    if (!at) return false;
    (doc.scrollingElement as Element).scrollTop = 900;
    return true;
  }),
  pageOfText: vi.fn((_: Document, at: unknown) => (at ? anchor.page : null)),
}));
const { textAtTop, scrollToText } = await import('../feed/letterAnchor');
const { showPage } = await import('../ereader/letterPages');

const NOW = new Date('2026-12-10T19:00:00Z');
const PHONE = [384, 832] as const;
const upright = () => act(() => setScreen([...PHONE], [...PHONE]));
const sideways = () => act(() => setScreen([832, 384], [832, 384]));
let resized: (() => void)[] = [];

beforeEach(() => {
  localStorage.clear();
  resized = [];
  Object.assign(pages, { total: 10, width: 400 });
  Object.assign(anchor, { top: 120, page: 6 });
  vi.mocked(textAtTop).mockClear();
  vi.mocked(scrollToText).mockClear();
  vi.mocked(showPage).mockClear();
  upright();
  vi.stubGlobal(
    'Image',
    class {
      onload: (() => void) | null = null;
      set src(_: string) {
        queueMicrotask(() => this.onload?.());
      }
    },
  );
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
afterEach(() => vi.unstubAllGlobals());

const open = async (paged = false, whileLoading = () => undefined as void) => {
  const feed = demoFeedApi(NOW);
  const entry = (await feed.entry('demo-letter-1')) ?? undefined;
  const onMarkRead = vi.fn();
  const { container } = render(
    <Letter
      id="demo-letter-1"
      api={feed}
      senders={demoNewsletterApi(NOW)}
      shares={demoShareApi(feed)}
      entry={entry}
      wide={false}
      onBack={() => undefined}
      onMarkRead={onMarkRead}
      onStopped={() => undefined}
      kind="browser"
      paged={paged}
    />,
  );
  whileLoading();
  await act(async () => undefined);
  const frame = (await screen.findByTitle(/^Newsletter:/)) as HTMLIFrameElement;
  const doc = frame.contentDocument as Document;
  const el = { scrollTop: 0, scrollHeight: 5000, clientHeight: 500 };
  Object.defineProperty(doc, 'scrollingElement', { configurable: true, value: el });
  const size = { width: 384 };
  Object.defineProperty(doc.documentElement, 'clientWidth', { get: () => size.width });
  await act(async () => void fireEvent.load(frame));
  const scroll = (top: number) =>
    act(async () => {
      el.scrollTop = top;
      doc.dispatchEvent(new Event('scroll'));
    });
  return { container, frame, doc, el, size, scroll, onMarkRead, root: doc.documentElement };
};

describe('a newsletter while the phone turns', () => {
  it('keeps the frame, shows its sideways look and goes back to the text at the top', async () => {
    const { container, frame, doc, el, size, scroll, onMarkRead, root } = await open();
    expect(root).not.toHaveAttribute('data-side');
    doc.dispatchEvent(new Event('touchstart'));
    await scroll(600);
    size.width = 780;
    sideways();
    expect(container.querySelector('iframe')).toBe(frame);
    expect(root).toHaveAttribute('data-side');
    expect(scrollToText).toHaveBeenCalledWith(doc, { top: 120 });
    expect(el.scrollTop).toBe(900);
    // The scroll that turning caused is not the reader's: the same text is used to turn back.
    anchor.top = 7;
    await scroll(900);
    size.width = 384;
    upright();
    expect(root).not.toHaveAttribute('data-side');
    expect(scrollToText).toHaveBeenLastCalledWith(doc, { top: 120 });
    expect(onMarkRead).not.toHaveBeenCalled();
  });

  it('waits for the frame when that changes width after the page does', async () => {
    const { doc, size, scroll } = await open();
    doc.dispatchEvent(new Event('touchstart'));
    await scroll(600);
    act(() => void doc.defaultView!.dispatchEvent(new Event('resize')));
    expect(scrollToText).not.toHaveBeenCalled();
    size.width = 780;
    act(() => void doc.defaultView!.dispatchEvent(new Event('resize')));
    expect(scrollToText).toHaveBeenCalledOnce();
    // A scroll before the new width is laid out finds other text: it isn't noted.
    vi.mocked(textAtTop).mockClear();
    size.width = 384;
    await scroll(50);
    expect(textAtTop).not.toHaveBeenCalled();
  });

  it('stays at the start when the reader is there', async () => {
    const { doc, el, scroll } = await open();
    doc.dispatchEvent(new Event('touchstart'));
    await scroll(600);
    await scroll(0);
    sideways();
    expect(el.scrollTop).toBe(0);
  });

  it('can be turned while the newsletter is still loading', async () => {
    const { root } = await open(false, sideways);
    expect(root).toHaveAttribute('data-side');
  });

  it('opens with its sideways look when the phone already is', async () => {
    sideways();
    const { root } = await open();
    expect(root).toHaveAttribute('data-side');
  });

  it('turns to the page with the same text in E-reader', async () => {
    const { doc, root, onMarkRead } = await open(true);
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('Page 2 of 10')).toBeInTheDocument();
    Object.assign(pages, { total: 8, width: 780 });
    sideways();
    expect(root).toHaveAttribute('data-side', 'column');
    expect(screen.getByText('Page 7 of 8')).toBeInTheDocument();
    expect(showPage).toHaveBeenLastCalledWith(doc, 6);
    // Turning back uses the page the reader chose, not the one turning went to.
    anchor.page = 1;
    Object.assign(pages, { total: 10, width: 400 });
    upright();
    expect(screen.getByText('Page 2 of 10')).toBeInTheDocument();
    // The text is gone: the page stays, or the last one when there are fewer.
    anchor.page = null;
    Object.assign(pages, { total: 1, width: 780 });
    act(() => resized.forEach((fn) => fn()));
    expect(screen.getByText('Page 1 of 1')).toBeInTheDocument();
    expect(onMarkRead).not.toHaveBeenCalled();
  });
});
