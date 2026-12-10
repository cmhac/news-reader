import type { Sender } from '../data/sendersApi';

const REASONS: Record<Sender['detected_as'], string> = {
  substack: 'Substack',
  beehiiv: 'beehiiv',
  address: 'Newsletter address',
  keyword: 'Says newsletter',
  other: 'Mailing list',
};

/** Why the Gmail worker flagged a sender, in plain words (data-model.md NewsletterSender.detected_as). */
export const reasonLabel = (detected: Sender['detected_as']): string => REASONS[detected];

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'} ago`;

/** "2 hours ago", "Yesterday", "3 days ago", then a date. */
export function firstSeenLabel(iso: string, now: Date): string {
  const then = new Date(iso);
  const age = now.getTime() - then.getTime();
  if (age < MINUTE) return 'Just now';
  if (age < HOUR) return plural(Math.floor(age / MINUTE), 'minute');
  if (age < DAY) return plural(Math.floor(age / HOUR), 'hour');
  if (age < 2 * DAY) return 'Yesterday';
  if (age < 7 * DAY) return `${Math.floor(age / DAY)} days ago`;
  const sameYear = then.getUTCFullYear() === now.getUTCFullYear();
  return then.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
    timeZone: 'UTC',
  });
}

/** The display name, or the address when the sender has none. */
export const senderName = (sender: Pick<Sender, 'display_name' | 'address'>): string =>
  sender.display_name?.trim() || sender.address;
