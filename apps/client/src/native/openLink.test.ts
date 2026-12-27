import { afterEach, describe, expect, it, vi } from 'vitest';

const browser = vi.hoisted(() => ({ open: vi.fn(async () => undefined), addListener: vi.fn() }));
vi.mock('@capacitor/browser', () => ({ Browser: browser }));

import { openLink, openTarget, toolbarColor } from './openLink';
import { inFront } from './inFront';

afterEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
  document.documentElement.style.removeProperty('--nr-color-ground');
});

describe('openTarget (spec 033 data-model "Open target")', () => {
  it('uses the browser view on phones for web addresses', () => {
    expect(openTarget('phone', 'https://www.tampabay.com/a')).toBe('sheet');
    expect(openTarget('phone', 'http://example.com/a')).toBe('sheet');
  });

  it('hands other addresses on phones to the system', () => {
    expect(openTarget('phone', 'mailto:someone@example.com')).toBe('tab');
  });

  it('opens a tab on desktop and the web, whatever the address', () => {
    for (const kind of ['desktop', 'browser'] as const) {
      expect(openTarget(kind, 'https://www.tampabay.com/a')).toBe('tab');
      expect(openTarget(kind, 'http://example.com/a')).toBe('tab');
      expect(openTarget(kind, 'mailto:someone@example.com')).toBe('tab');
    }
  });

  it('opens nothing for a missing or broken address', () => {
    expect(openTarget('phone', '')).toBe('none');
    expect(openTarget('browser', 'not a url')).toBe('none');
    expect(openTarget('desktop', undefined)).toBe('none');
    expect(openTarget('phone', null)).toBe('none');
  });
});

describe('toolbarColor (research R5)', () => {
  const root = document.documentElement;

  it('reads the ground color as six-digit hex', () => {
    root.style.setProperty('--nr-color-ground', '#f1f2ee');
    expect(toolbarColor(root)).toBe('#F1F2EE');
    root.style.setProperty('--nr-color-ground', ' #000 ');
    expect(toolbarColor(root)).toBe('#000000');
  });

  it('gives nothing when the color is missing or not hex', () => {
    expect(toolbarColor(root)).toBeUndefined();
    root.style.setProperty('--nr-color-ground', 'rgb(0, 0, 0)');
    expect(toolbarColor(root)).toBeUndefined();
  });
});

describe('openLink (contracts/open-link.md)', () => {
  it('opens the browser view on phones, tinted with the ground color', async () => {
    document.documentElement.style.setProperty('--nr-color-ground', '#000000');
    const open = vi.spyOn(window, 'open');
    await expect(openLink('https://www.tampabay.com/a', 'phone')).resolves.toBe(true);
    expect(browser.open).toHaveBeenCalledWith({
      url: 'https://www.tampabay.com/a',
      toolbarColor: '#000000',
    });
    expect(open).not.toHaveBeenCalled();
  });

  it('leaves the color out when there is none', async () => {
    await openLink('https://www.tampabay.com/a', 'phone');
    expect(browser.open).toHaveBeenCalledWith({ url: 'https://www.tampabay.com/a' });
  });

  it('covers the app while the article is open on a phone, not when it could not open (spec 128)', async () => {
    await openLink('https://www.tampabay.com/a', 'phone');
    expect(inFront()).toBe(false);
    browser.open.mockRejectedValueOnce(new Error('No Activity found'));
    await openLink('https://www.tampabay.com/a', 'phone');
    expect(inFront()).toBe(true);
  });

  it('reports a phone with no browser that can open it', async () => {
    browser.open.mockRejectedValueOnce(new Error('No Activity found'));
    await expect(openLink('https://www.tampabay.com/a', 'phone')).resolves.toBe(false);
  });

  it('opens a new window elsewhere, which the desktop shell hands to the default browser', async () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    await expect(openLink('https://www.tampabay.com/a', 'desktop')).resolves.toBe(true);
    await expect(openLink('mailto:a@example.com', 'phone')).resolves.toBe(true);
    await expect(openLink('https://www.tampabay.com/b')).resolves.toBe(true);
    expect(open).toHaveBeenNthCalledWith(
      1,
      'https://www.tampabay.com/a',
      '_blank',
      'noopener,noreferrer',
    );
    expect(open).toHaveBeenNthCalledWith(
      2,
      'mailto:a@example.com',
      '_blank',
      'noopener,noreferrer',
    );
    expect(open).toHaveBeenCalledTimes(3);
    expect(browser.open).not.toHaveBeenCalled();
  });

  it('opens nothing for a broken address', async () => {
    const open = vi.spyOn(window, 'open');
    await expect(openLink('not a url', 'phone')).resolves.toBe(false);
    expect(open).not.toHaveBeenCalled();
    expect(browser.open).not.toHaveBeenCalled();
  });
});
