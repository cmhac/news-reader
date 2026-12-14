import type { Filter, SourceCount } from '../data/feedApi';

/**
 * Unread counts are shown for newsletters only (spec 059, issue 111). News stories and Bluesky
 * posts are extra reading, so a number that counts them would only grow; Mark all read marks
 * newsletters only (spec 064).
 */
export const countsUnread = (kind: SourceCount['kind']): boolean => kind === 'newsletter';

/** Unread newsletters across the reader's feed (hidden rows left out). */
export const newsletterUnread = (counts: SourceCount[]): number =>
  counts.reduce((n, c) => n + (countsUnread(c.kind) && !c.hidden ? c.unread : 0), 0);

/**
 * The unread count a view may show: all newsletters in the whole feed, one newsletter's own
 * count in its view, and none (null) in an outlet's view.
 */
export const viewUnread = (filter: Filter, counts: SourceCount[]): number | null => {
  if (filter.kind === 'all') return newsletterUnread(counts);
  if (filter.kind === 'source') return null;
  return counts.find((c) => c.key === `sender:${filter.id}`)?.unread ?? 0;
};

/** Mark all read exists in the whole feed and in one newsletter's view, never in an outlet's (spec 064). */
export const canMarkAll = (filter: Filter): boolean => filter.kind !== 'source';

/** "1 unread newsletter", "3 unread newsletters". */
export const unreadNewslettersLabel = (n: number): string =>
  `${n} unread ${n === 1 ? 'newsletter' : 'newsletters'}`;

/**
 * The feed header's quiet line (spec 059): "3 unread newsletters · updated 2:48 PM" on the whole
 * feed, "2 unread · updated …" in a newsletter's view, and only "Updated …" in an outlet's view or
 * with nothing unread. Stories are never counted.
 */
export const headerMeta = (filter: Filter, unread: number | null, time: string | null): string => {
  const count = unread
    ? filter.kind === 'all'
      ? unreadNewslettersLabel(unread)
      : `${unread} unread`
    : null;
  if (count) return time ? `${count} · updated ${time}` : count;
  return time ? `Updated ${time}` : '';
};
