import { afterEach, describe, expect, it, vi } from 'vitest';

const listeners = vi.hoisted(() => [] as [name: string, run: () => void][]);
vi.mock('@capacitor/browser', () => ({
  Browser: {
    addListener: async (name: string, run: () => void) => void listeners.push([name, run]),
  },
}));

const { articleNotOpened, articleOpening, inFront } = await import('./inFront');

const show = (state: DocumentVisibilityState) => {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state);
  document.dispatchEvent(new Event('visibilitychange'));
};
afterEach(() => vi.restoreAllMocks());

describe('whether the reader can see the app (spec 128)', () => {
  it('is false while the page is hidden', () => {
    expect(inFront()).toBe(true);
    show('hidden');
    expect(inFront()).toBe(false);
    show('visible');
    expect(inFront()).toBe(true);
  });

  it('is false while an article is open over it, until it closes', () => {
    articleOpening();
    expect(inFront()).toBe(false);
    expect(listeners.map(([name]) => name)).toEqual(['browserFinished']);
    listeners[0]![1]();
    expect(inFront()).toBe(true);
  });

  it('is true again once the page comes back, even without the closing event', () => {
    articleOpening();
    show('hidden');
    expect(inFront()).toBe(false);
    show('visible');
    expect(inFront()).toBe(true);
    // One listener, however many articles are opened.
    expect(listeners).toHaveLength(1);
  });

  it('is true when the article could not be opened', () => {
    articleOpening();
    articleNotOpened();
    expect(inFront()).toBe(true);
  });
});
