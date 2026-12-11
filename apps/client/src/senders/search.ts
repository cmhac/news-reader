import type { Sender } from '../data/sendersApi';
import type { Group } from './useSenders';

/** The search as matched: trimmed and lower-cased; '' means no search (spec 035 FR-008). */
export const searchText = (raw: string | null): string => (raw ?? '').trim().toLowerCase();

/** Whether a sender's display name or address contains the (already normalised) search text. */
export const matches = (sender: Pick<Sender, 'display_name' | 'address'>, text: string): boolean =>
  text === '' ||
  sender.address.toLowerCase().includes(text) ||
  (sender.display_name ?? '').toLowerCase().includes(text);

/** Each group's matching senders, in their order; the same object when there is no search. */
export function filterGroups(
  groups: Record<Group, Sender[]>,
  text: string,
): Record<Group, Sender[]> {
  if (text === '') return groups;
  return {
    waiting: groups.waiting.filter((s) => matches(s, text)),
    approved: groups.approved.filter((s) => matches(s, text)),
    rejected: groups.rejected.filter((s) => matches(s, text)),
  };
}

/** [before, match, after] around the first match of the search text, or [text] without one. */
export function splitMatch(value: string, text: string): string[] {
  const at = text === '' ? -1 : value.toLowerCase().indexOf(text);
  if (at < 0) return [value];
  return [value.slice(0, at), value.slice(at, at + text.length), value.slice(at + text.length)];
}
