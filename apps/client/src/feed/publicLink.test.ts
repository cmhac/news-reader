import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ShareApi } from '../data/shareApi';
import { WEB_APP_URL } from '../data/shareApi';
import { LINK_COPIED, LINK_OFF, SHARE_FAILED, sharePublicLink } from './publicLink';

const TOKEN = 'cd'.repeat(32);
const stub = (share: unknown, writeText: unknown) => {
  Object.defineProperty(navigator, 'share', { configurable: true, value: share });
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
};
afterEach(() => stub(undefined, undefined));

const shares = (create: ShareApi['create']): ShareApi => ({
  create,
  link: vi.fn(),
  remove: vi.fn(),
  shared: vi.fn(),
});
const letter = { id: 'i1', sender: 'Platformer', subject: 'The week' };

describe('sharePublicLink (spec 057, FR-012)', () => {
  it('makes the link, shares name and subject with the public address, nothing else', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    stub(share, vi.fn());
    const api = shares(vi.fn().mockResolvedValue(TOKEN));
    expect(await sharePublicLink(api, letter, 'phone')).toEqual({
      text: null,
      failed: false,
      live: true,
    });
    expect(api.create).toHaveBeenCalledWith('i1');
    expect(share).toHaveBeenCalledWith({
      title: 'Platformer: The week',
      url: `${WEB_APP_URL}/shared/${TOKEN}`,
    });
  });

  it('says the link was copied and who can read it', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    stub(undefined, writeText);
    const result = await sharePublicLink(
      shares(vi.fn().mockResolvedValue(TOKEN)),
      letter,
      'browser',
    );
    expect(result).toEqual({ text: LINK_COPIED, failed: false, live: true });
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/shared/${TOKEN}`);
    expect(LINK_COPIED).toBe('Link copied. Anyone with it can read this newsletter.');
    expect(LINK_OFF).toBe('Public link turned off.');
  });

  it('fails when the link cannot be made, or neither sheet nor copy works', async () => {
    expect(
      await sharePublicLink(shares(vi.fn().mockRejectedValue(new Error('x'))), letter),
    ).toEqual({
      text: SHARE_FAILED,
      failed: true,
      live: false,
    });
    stub(undefined, vi.fn().mockRejectedValue(new Error('denied')));
    expect(await sharePublicLink(shares(vi.fn().mockResolvedValue(TOKEN)), letter)).toEqual({
      text: SHARE_FAILED,
      failed: true,
      live: true,
    });
  });
});
