import type { BarPick } from '../data/topicsApi';

/** The most topics that can have a section (spec 121 FR-004, spec 137 FR-004). */
export const BAR_TOPICS = 10;
/** Common topics fill up to this many places, less one for each followed topic. */
export const COMMON_PLACES = 4;
export const BUSY_PLACES = 3;

export interface BarTab {
  topic: string;
  /** Busier than usual: shown with the rising arrow. */
  busy: boolean;
}

/**
 * The topics that can have a section in the main feed, and so a tab (specs 121, 137): followed,
 * busier than usual, common, then main topics until there are 10. A topic appears once, in the
 * first group that has it.
 */
export function composeBar(followed: readonly string[], picks: readonly BarPick[]): BarTab[] {
  const free = (kind: BarPick['kind']) =>
    picks.filter((p) => p.kind === kind && !followed.includes(p.topic)).map((p) => p.topic);
  const busy = free('busy').slice(0, BUSY_PLACES);
  const common = free('common').slice(0, Math.max(0, COMMON_PLACES - followed.length));
  const topics = [...new Set([...followed, ...busy, ...common, ...free('main')])];
  return topics.slice(0, BAR_TOPICS).map((topic) => ({ topic, busy: busy.includes(topic) }));
}
