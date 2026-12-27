import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { demoFeedApi, demoNewsletterApi } from '../data/demoApi';
import { demoShareApi } from '../data/shareApi';
import { PLACES_KEY, readPlace } from '../feed/readingPlaces';
import { Letter } from './Letter';

// Spec 087: in E-reader a newsletter is laid out as pages. jsdom has no layout, so the page count
// comes from a stand-in; the gestures are the real ones.
const pages = vi.hoisted(() => ({ total: 3 }));
vi.mock('../ereader/letterPages', async (actual) => {
  const real = await actual<typeof import('../ereader/letterPages')>();
  return {
    ...real,
    layOutPages: vi.fn(() => ({ total: pages.total, width: 400 })),
    showPage: vi.fn(),
  };
});
const { layOutPages, showPage } = await import('../ereader/letterPages');

const NOW = new Date('2026-12-10T19:00:00Z');
let resized: (() => void)[] = [];

class FakeImage {
  onload: (() => void) | null = null;
  set src(_: string) {
    queueMicrotask(() => this.onload?.());
  }
}

beforeEach(() => {
  localStorage.clear();
  pages.total = 3;
  resized = [];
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
  vi.unstubAllGlobals();
  vi.mocked(layOutPages).mockClear();
  vi.mocked(showPage).mockClear();
});

const show = async (paged = true, onBack = vi.fn(), backLabel?: string) => {
  const feed = demoFeedApi(NOW);
  const entry = (await feed.entry('demo-letter-1')) ?? undefined;
  const view = render(
    <Letter
      id="demo-letter-1"
      api={feed}
      senders={demoNewsletterApi(NOW)}
      shares={demoShareApi(feed)}
      entry={entry}
      wide={false}
      onBack={onBack}
      onMarkRead={() => undefined}
      onStopped={() => undefined}
      kind="browser"
      paged={paged}
      backLabel={backLabel}
    />,
  );
  return { view, onBack };
};

/** The frame as loaded: its final copy once the pictures are checked, with jsdom's load fired. */
const loaded = async () => {
  await act(async () => undefined);
  const frame = (await screen.findByTitle(/^Newsletter:/)) as HTMLIFrameElement;
  await act(async () => fireEvent.load(frame));
  return frame;
};
const bar = () => screen.getByRole('navigation', { name: 'Newsletter pages' });
const label = () => within(bar()).getByText(/^Page \d+ of \d+$/).textContent;

describe('Letter pages in E-reader (spec 087)', () => {
  it('lays the letter out in pages, still without scripts', async () => {
    await show();
    const frame = await loaded();
    const sandbox = frame.getAttribute('sandbox') ?? '';
    expect(sandbox).toContain('allow-same-origin');
    expect(sandbox).not.toContain('allow-scripts');
    expect(frame.getAttribute('srcdoc')).toContain('column-width:100vw');
    expect(label()).toBe('Page 1 of 3');
    expect(within(bar()).getByRole('button', { name: 'Previous' })).toBeDisabled();
    expect(showPage).toHaveBeenCalledWith(frame.contentDocument, 0);
  });

  it('lays the pages out again on a new size when its entry arrived after its body', async () => {
    const feed = demoFeedApi(NOW);
    const entry = await feed.entry('demo-letter-1');
    let answer: (found: typeof entry) => void = () => undefined;
    render(
      <Letter
        id="demo-letter-1"
        api={{ ...feed, entry: () => new Promise((done) => (answer = done)) }}
        senders={demoNewsletterApi(NOW)}
        shares={demoShareApi(feed)}
        entry={undefined}
        wide
        onBack={() => undefined}
        onMarkRead={() => undefined}
        onStopped={() => undefined}
        kind="browser"
        paged
      />,
    );
    await act(async () => void (await feed.newsletterBody('demo-letter-1')));
    await act(async () => undefined);
    expect(screen.queryByTitle(/^Newsletter:/)).toBeNull();
    await act(async () => answer(entry));
    await loaded();
    expect(label()).toBe('Page 1 of 3');
    pages.total = 5;
    act(() => resized.forEach((cb) => cb()));
    expect(label()).toBe('Page 1 of 5');
  });

  it('opened from Collections, Next on the last page says Back to collections (spec 100)', async () => {
    const { onBack } = await show(true, vi.fn(), 'Collections');
    await loaded();
    fireEvent.click(within(bar()).getByRole('button', { name: 'Next' }));
    fireEvent.click(within(bar()).getByRole('button', { name: 'Next' }));
    fireEvent.click(within(bar()).getByRole('button', { name: 'Back to collections' }));
    expect(onBack).toHaveBeenCalledOnce();
  });

  it('turns with the buttons and keys, and Next on the last page goes back to the feed', async () => {
    const { onBack } = await show();
    const frame = await loaded();
    fireEvent.click(within(bar()).getByRole('button', { name: 'Next' }));
    expect(label()).toBe('Page 2 of 3');
    expect(showPage).toHaveBeenLastCalledWith(frame.contentDocument, 1);
    const section = screen.getByRole('region', { name: /Newsletter from/ });
    fireEvent.keyDown(section, { key: 'PageDown' });
    expect(label()).toBe('Page 3 of 3');
    fireEvent.keyDown(section, { key: 'Enter' });
    const menu = document.createElement('div');
    menu.setAttribute('role', 'menu');
    section.append(menu);
    fireEvent.keyDown(menu, { key: 'ArrowLeft' });
    expect(label()).toBe('Page 3 of 3');
    fireEvent.click(within(bar()).getByRole('button', { name: 'Back to feed' }));
    expect(onBack).toHaveBeenCalledOnce();
    fireEvent.click(within(bar()).getByRole('button', { name: 'Previous' }));
    expect(label()).toBe('Page 2 of 3');
  });

  it('turns from inside the newsletter with keys', async () => {
    await show();
    const frame = await loaded();
    act(() => {
      frame.contentDocument!.body.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }),
      );
    });
    expect(label()).toBe('Page 2 of 3');
  });

  it('counts the pages again when a picture loads or the frame is resized, keeping the page in range', async () => {
    const { view } = await show();
    const frame = await loaded();
    fireEvent.click(within(bar()).getByRole('button', { name: 'Next' }));
    fireEvent.click(within(bar()).getByRole('button', { name: 'Next' }));
    pages.total = 2;
    act(() => {
      frame.contentDocument!.dispatchEvent(new Event('load'));
    });
    expect(label()).toBe('Page 2 of 2');
    pages.total = 4;
    act(() => resized.forEach((cb) => cb()));
    expect(label()).toBe('Page 2 of 4');
    view.unmount();
    const calls = vi.mocked(layOutPages).mock.calls.length;
    resized.forEach((cb) => cb());
    expect(layOutPages).toHaveBeenCalledTimes(calls);
  });

  it('scrolls as before outside E-reader', async () => {
    await show(false);
    const frame = await loaded();
    // Spec 097: the frame is same-origin everywhere (no scripts), so the size change keeps the place.
    expect(frame.getAttribute('sandbox')).not.toContain('allow-scripts');
    expect(frame.getAttribute('srcdoc')).not.toContain('column-width');
    expect(screen.queryByRole('navigation', { name: 'Newsletter pages' })).toBeNull();
    expect(layOutPages).not.toHaveBeenCalled();
    fireEvent.keyDown(screen.getByRole('region', { name: /Newsletter from/ }), { key: 'PageDown' });
    expect(showPage).not.toHaveBeenCalled();
  });
});

describe('Letter pages keep their place when the text size changes (spec 097)', () => {
  afterEach(() => localStorage.clear());

  const change = async (value: string) => {
    fireEvent.click(await screen.findByRole('button', { name: 'More actions' }));
    fireEvent.change(await screen.findByRole('slider', { name: 'Text size for this newsletter' }), {
      target: { value },
    });
    await act(async () => undefined);
  };

  it('returns to the same fraction of the letter on the new page count', async () => {
    localStorage.clear();
    await show();
    await loaded();
    fireEvent.click(within(bar()).getByRole('button', { name: 'Next' }));
    expect(label()).toBe('Page 2 of 3');
    pages.total = 5;
    await change('3');
    await loaded();
    expect(label()).toBe('Page 3 of 5');
  });

  it('stays on the first page of a one-page letter', async () => {
    localStorage.clear();
    pages.total = 1;
    await show();
    await loaded();
    await change('0');
    await loaded();
    expect(label()).toBe('Page 1 of 1');
  });
});

describe('Letter find in E-reader (spec 109, FR-014)', () => {
  it('turns to the page that holds the current match and measures the pages again', async () => {
    await show();
    const frame = await loaded();
    const doc = frame.contentDocument as Document;
    doc.body.innerHTML = '<p>Sample newsletter text</p>';
    Object.defineProperty(doc.documentElement, 'clientWidth', { value: 400, configurable: true });
    (frame.contentWindow as Window & typeof globalThis).Element.prototype.getBoundingClientRect =
      () => ({ left: 850 }) as DOMRect;
    fireEvent.click(await screen.findByRole('button', { name: 'More actions' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Find' }));
    vi.mocked(layOutPages).mockClear();
    fireEvent.change(screen.getByRole('searchbox', { name: 'Find' }), {
      target: { value: 'newsletter' },
    });
    expect(doc.querySelectorAll('mark.nr-find')).toHaveLength(1);
    expect(layOutPages).toHaveBeenCalled();
    expect(label()).toBe('Page 3 of 3');
    // Closing removes the marks and measures again.
    vi.mocked(layOutPages).mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Close find' }));
    expect(doc.querySelectorAll('mark')).toHaveLength(0);
    expect(layOutPages).toHaveBeenCalled();
  });
});

describe("Letter pages keep the reader's place (spec 112)", () => {
  it('opens on the page that holds a stored place, without the first page overwriting it', async () => {
    localStorage.setItem(PLACES_KEY, JSON.stringify({ 'demo-letter-1': [0.5, Date.now()] }));
    await show();
    await loaded();
    expect(label()).toBe('Page 2 of 3');
    expect(readPlace('demo-letter-1', Date.now())).toBeCloseTo(0.5);
  });

  it('saves the page the reader turns to, and forgets it on the last page', async () => {
    await show();
    await loaded();
    expect(readPlace('demo-letter-1', Date.now())).toBeNull();
    fireEvent.click(within(bar()).getByRole('button', { name: 'Next' }));
    expect(readPlace('demo-letter-1', Date.now())).toBeCloseTo(0.5);
    fireEvent.click(within(bar()).getByRole('button', { name: 'Next' }));
    expect(readPlace('demo-letter-1', Date.now())).toBeNull();
  });

  it('opens on the first page when there is nothing stored', async () => {
    await show();
    await loaded();
    expect(label()).toBe('Page 1 of 3');
  });

  it('has no place to save for a letter of a single page', async () => {
    pages.total = 1;
    await show();
    await loaded();
    expect(label()).toBe('Page 1 of 1');
    expect(readPlace('demo-letter-1', Date.now())).toBeNull();
  });
});
