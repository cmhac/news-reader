import type { FeedEntry } from '@news-reader/contracts';
import type { FeedItemModel } from '@news-reader/ui';
import { rankTime } from './order';

/** A feed entry ready to draw: the design system's item model plus what the screens need. */
export interface FeedItemView {
  id: string;
  feedTime: string;
  url: string;
  /** Matches `SourceCount.key`. */
  sourceKey: string;
  /** "Yesterday" or "Monday, December 8"; null for today. */
  day: string | null;
  /** The reader hid this item (shown only while "Show hidden items" is on, spec 043). */
  hidden: boolean;
  model: FeedItemModel;
}

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

/** Clock time as the feed shows it, such as "2:41p" or "10:05a". */
export function clockTime(date: Date): string {
  const hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours % 12 || 12}:${minutes}${hours < 12 ? 'a' : 'p'}`;
}

/** Whole local calendar days from `date` to `now` (DST-safe; negative when `date` is later). */
function calendarDaysAgo(date: Date, now: Date): number {
  const start = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.round((start(now) - start(date)) / 86_400_000);
}

/** The time text on a feed card: clock time today, then "Yesterday", "N days ago" (to 6), then a short date. */
export function timeLabel(date: Date, now: Date): string {
  const days = calendarDaysAgo(date, now);
  if (days <= 0) return clockTime(date);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  const sameYear = date.getFullYear() === now.getFullYear();
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
}

export function dayLabel(date: Date, now: Date): string | null {
  if (sameDay(date, now)) return null;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(date, yesterday)) return 'Yesterday';
  return date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
}

export function sourceKey(entry: FeedEntry): string {
  if (entry.source_id) return `source:${entry.source_id}`;
  if (entry.sender_id) return `sender:${entry.sender_id}`;
  return `bluesky:${entry.source_name}`;
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

/** Featured pictures of a newsletter (spec 044): those with an address to load, at most 3. */
function featured(entry: FeedEntry): FeedItemModel['images'] {
  const images = (entry.featured_images ?? [])
    .flatMap((picture) => (picture.url ? [{ src: picture.url, alt: '' }] : []))
    .slice(0, 3);
  return images.length ? images : undefined;
}

const rankDay = (entry: FeedEntry, now: Date): Date => {
  const ranked = new Date(rankTime(entry));
  return ranked > now ? now : ranked;
};

/** Maps one row of the feed view to what the feed draws. `first` makes an item with a picture the lead card. */
export function toView(entry: FeedEntry, now: Date, first = false): FeedItemView {
  const item = entry.item;
  const when = new Date(entry.feed_time);
  const base = {
    read: entry.is_read,
    time: timeLabel(when, now),
    source: entry.source_name,
    headline: item.title,
    dek: item.description ?? undefined,
  };
  let model: FeedItemModel;
  if (item.platform === 'news') {
    const image = item.image_url ? { src: item.image_url, alt: '' } : undefined;
    model = {
      ...base,
      kind: 'article',
      image,
      variant: first && image ? 'lead' : 'compact',
      logo: { name: entry.source_name, src: entry.source_avatar_url ?? null },
    };
  } else if (item.platform === 'newsletter') {
    const images = featured(entry);
    model = {
      ...base,
      kind: 'newsletter',
      images,
      variant: first && images ? 'lead' : 'compact',
      logo: { name: entry.source_name },
    };
  } else {
    const embed = item.embed;
    model = {
      ...base,
      kind: 'bluesky',
      dek: undefined,
      handle: `@${item.author_handle}`,
      link: embed?.title ? { host: hostOf(embed.uri), title: embed.title } : undefined,
    };
  }
  return {
    id: entry.id,
    feedTime: entry.feed_time,
    url: item.url,
    sourceKey: sourceKey(entry),
    // Grouped under the day of its ranking time, or today if that is later, so headings follow
    // the ranked order without repeating (spec 093); the shown time stays the real one.
    day: dayLabel(rankDay(entry, now), now),
    hidden: entry.item_hidden === true,
    model,
  };
}
