import { afterEach, describe, expect, it, vi } from 'vitest';
import { shareItem } from './share';

const content = { title: 'T', text: 'S', url: 'https://x.test' };
const stub = (share: unknown, writeText: unknown) => {
  Object.defineProperty(navigator, 'share', { configurable: true, value: share });
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
};

afterEach(() => stub(undefined, undefined));

describe('shareItem', () => {
  it('uses the share sheet when there is one', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    stub(share, vi.fn());
    expect(await shareItem(content)).toBe('shared');
    expect(share).toHaveBeenCalledWith(content);
  });

  it('treats a cancelled sheet as done', async () => {
    stub(vi.fn().mockRejectedValue(Object.assign(new Error('x'), { name: 'AbortError' })), vi.fn());
    expect(await shareItem(content)).toBe('shared');
  });

  it('copies the link when sharing fails or is missing', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    stub(vi.fn().mockRejectedValue(new Error('NotAllowed')), writeText);
    expect(await shareItem(content)).toBe('copied');
    stub(undefined, writeText);
    expect(await shareItem(content)).toBe('copied');
    expect(writeText).toHaveBeenCalledWith('https://x.test');
  });

  it('says when nothing worked', async () => {
    stub(undefined, vi.fn().mockRejectedValue(new Error('denied')));
    expect(await shareItem(content)).toBe('failed');
  });
});
