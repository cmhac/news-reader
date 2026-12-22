import type { ShareApi } from '../data/shareApi';
import { shareUrl } from '../data/shareApi';
import type { ShellKind } from '../native/appLink';
import { shareItem } from './share';

export const LINK_COPIED = 'Link copied. Anyone with it can read this newsletter.';
export const SHARE_FAILED = 'Couldn’t share the link. Try again.';
export const LINK_OFF = 'Public link turned off';

/**
 * Shares a newsletter through its public link (spec 057, FR-012): makes the link or reuses the live
 * one, then the system share sheet or a copy. The text is the newsletter's name and subject only.
 * Returns the status text to announce, and whether a link is now live.
 */
export async function sharePublicLink(
  shares: ShareApi,
  letter: { id: string; sender: string; subject: string },
  kind?: ShellKind,
): Promise<{ text: string | null; failed: boolean; live: boolean }> {
  let token: string;
  try {
    token = await shares.create(letter.id);
  } catch {
    return { text: SHARE_FAILED, failed: true, live: false };
  }
  const done = await shareItem({
    title: `${letter.sender}: ${letter.subject}`,
    url: shareUrl(token, kind),
  });
  if (done === 'failed') return { text: SHARE_FAILED, failed: true, live: true };
  return { text: done === 'copied' ? LINK_COPIED : null, failed: false, live: true };
}
