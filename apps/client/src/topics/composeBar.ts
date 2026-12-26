import type { BarPick } from '../data/topicsApi';

/** The most topics the bar holds, not counting All and Edit topics (spec 121 FR-004). */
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
 * The topics between All and Edit topics (spec 121 FR-001): followed, busier than usual, common, then
 * main topics until the bar is full. A topic appears once, in the first group that has it.
 * `kept`, the topic the reader had open when the bar was worked out again, takes the last place
 * when it would not fit, unless the reader's own topics fill the bar.
 */
export function composeBar(
  followed: readonly string[],
  picks: readonly BarPick[],
  kept: string | null = null,
): BarTab[] {
  const free = (kind: BarPick['kind']) =>
    picks.filter((p) => p.kind === kind && !followed.includes(p.topic)).map((p) => p.topic);
  const busy = free('busy').slice(0, BUSY_PLACES);
  const common = free('common').slice(0, Math.max(0, COMMON_PLACES - followed.length));
  const topics = [...new Set([...followed, ...busy, ...common, ...free('main')])];
  const at = kept === null ? -1 : topics.indexOf(kept);
  if (at >= BAR_TOPICS && followed.length < BAR_TOPICS)
    topics.splice(BAR_TOPICS - 1, 0, ...topics.splice(at, 1));
  return topics.slice(0, BAR_TOPICS).map((topic) => ({ topic, busy: busy.includes(topic) }));
}
