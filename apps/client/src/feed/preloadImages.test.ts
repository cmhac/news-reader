import { afterEach, describe, expect, it, vi } from 'vitest';
import { IMAGE_TIMEOUT_MS, preloadImages } from './preloadImages';

/** jsdom never loads pictures: this stand-in loads or fails by address. */
class FakeImage {
  static made: FakeImage[] = [];
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  referrerPolicy = '';
  constructor() {
    FakeImage.made.push(this);
  }
  set src(url: string) {
    queueMicrotask(() => {
      if (url.includes('ok')) this.onload?.();
      else if (url.includes('bad')) this.onerror?.();
    });
  }
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  FakeImage.made = [];
});

describe('preloadImages', () => {
  it('resolves the pictures that failed or took too long, with no referrer', async () => {
    vi.stubGlobal('Image', FakeImage);
    vi.useFakeTimers();
    const done = preloadImages(['https://x/ok.png', 'https://x/bad.png', 'https://x/slow.png']);
    await vi.advanceTimersByTimeAsync(IMAGE_TIMEOUT_MS);
    expect(await done).toEqual(new Set(['https://x/bad.png', 'https://x/slow.png']));
    expect(FakeImage.made.every((i) => i.referrerPolicy === 'no-referrer')).toBe(true);
    expect(IMAGE_TIMEOUT_MS).toBe(8000);
  });

  it('takes a shorter timeout and an empty list', async () => {
    vi.stubGlobal('Image', FakeImage);
    expect(await preloadImages([])).toEqual(new Set());
    expect(await preloadImages(['https://x/slow.png'], { timeoutMs: 5 })).toEqual(
      new Set(['https://x/slow.png']),
    );
  });
});
