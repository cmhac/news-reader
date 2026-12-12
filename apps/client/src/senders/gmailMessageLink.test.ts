import { afterEach, describe, expect, it, vi } from 'vitest';
import { gmailMessageLink, showsPreviewLinks, touchOnly } from './gmailMessageLink';

vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => false } }));

describe('gmailMessageLink', () => {
  it('opens the one message in the All mail view of the connected account', () => {
    expect(gmailMessageLink('18c2f0a1b2c3d4e5', 'reader@example.test')).toBe(
      'https://mail.google.com/mail/?authuser=reader%40example.test#all/18c2f0a1b2c3d4e5',
    );
  });

  it('encodes odd characters in the id and the address', () => {
    expect(gmailMessageLink('a/b c', 'r+x@example.test')).toBe(
      'https://mail.google.com/mail/?authuser=r%2Bx%40example.test#all/a%2Fb%20c',
    );
  });

  it('is null without an account or a message id', () => {
    expect(gmailMessageLink('18c2', null)).toBeNull();
    expect(gmailMessageLink('18c2', undefined)).toBeNull();
    expect(gmailMessageLink('18c2', '  ')).toBeNull();
    expect(gmailMessageLink('', 'reader@example.test')).toBeNull();
    expect(gmailMessageLink('  ', 'reader@example.test')).toBeNull();
  });

  it('is never a search', () => {
    expect(gmailMessageLink('18c2', 'reader@example.test')).not.toContain('#search');
  });
});

describe('showsPreviewLinks', () => {
  it('shows links on computers', () => {
    expect(showsPreviewLinks('desktop', false)).toBe(true);
    expect(showsPreviewLinks('browser', false)).toBe(true);
    // The desktop app never counts as a phone, even on a touch laptop.
    expect(showsPreviewLinks('desktop', true)).toBe(true);
  });

  it('hides them in the phone apps and in touch-only browsers', () => {
    expect(showsPreviewLinks('phone', false)).toBe(false);
    expect(showsPreviewLinks('phone', true)).toBe(false);
    expect(showsPreviewLinks('browser', true)).toBe(false);
  });

  it('reads the device by default', () => {
    expect(showsPreviewLinks()).toBe(!touchOnly());
  });
});

describe('touchOnly', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('asks for a coarse pointer without hover', () => {
    const matchMedia = vi.fn((q: string) => ({
      matches: q === '(hover: none) and (pointer: coarse)',
    }));
    vi.stubGlobal('matchMedia', matchMedia);
    expect(touchOnly()).toBe(true);
    expect(matchMedia).toHaveBeenCalledWith('(hover: none) and (pointer: coarse)');
  });

  it('is false where matchMedia is missing', () => {
    vi.stubGlobal('matchMedia', undefined);
    expect(touchOnly()).toBe(false);
  });
});
