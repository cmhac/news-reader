import { afterEach, describe, expect, it, vi } from 'vitest';

const browser = vi.hoisted(() => {
  const remove = vi.fn(async () => undefined);
  return {
    open: vi.fn(async () => undefined),
    close: vi.fn(async () => undefined),
    addListener: vi.fn(async () => ({ remove })),
    remove,
  };
});
vi.mock('@capacitor/browser', () => ({ Browser: browser }));

import { closeBrowser, onBrowserClosed, openOutside } from './openOutside';

afterEach(() => vi.clearAllMocks());

describe('openOutside', () => {
  it('uses the in-app browser on phones', async () => {
    await openOutside('https://accounts.example/x', 'phone');
    expect(browser.open).toHaveBeenCalledWith(
      expect.objectContaining({ url: 'https://accounts.example/x' }),
    );
  });

  it('hands the address to the shell or browser elsewhere', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    await openOutside('https://accounts.example/x', 'desktop');
    await openOutside('https://accounts.example/y');
    expect(open).toHaveBeenCalledWith(
      'https://accounts.example/x',
      '_blank',
      'noopener,noreferrer',
    );
    expect(open).toHaveBeenCalledTimes(2);
    expect(browser.open).not.toHaveBeenCalled();
  });
});

describe('closeBrowser', () => {
  it('closes the in-app browser on phones only, and ignores a refusal', async () => {
    await closeBrowser('desktop');
    await closeBrowser();
    expect(browser.close).not.toHaveBeenCalled();
    browser.close.mockRejectedValueOnce(new Error('not open'));
    await closeBrowser('phone');
    expect(browser.close).toHaveBeenCalledOnce();
  });
});

describe('onBrowserClosed', () => {
  it('listens on phones and unsubscribes', async () => {
    const listener = vi.fn();
    const stop = onBrowserClosed(listener, 'phone');
    expect(browser.addListener).toHaveBeenCalledWith('browserFinished', listener);
    stop();
    await Promise.resolve();
    await Promise.resolve();
    expect(browser.remove).toHaveBeenCalledOnce();
  });

  it('does nothing elsewhere', () => {
    onBrowserClosed(vi.fn())();
    expect(browser.addListener).not.toHaveBeenCalled();
  });
});
