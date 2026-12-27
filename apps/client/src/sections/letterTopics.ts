import type { FeedEntry } from '@news-reader/contracts';
import type { LetterSection } from '../data/topicsApi';
import { topicsOf } from '../topics/entryTopics';
import { homeOf, type LayoutTopic } from './layout';

/**
 * The topic each pinned newsletter's card goes in (spec 137): the one that covers most of the
 * issue, a followed one on a tie. Null when that is not among `topics`. A newsletter with no
 * parts on record goes by its own topics, like a story. So does what the reader corrected: a
 * part's topic counts only while the newsletter still has it.
 */
export function letterTopics(
  letters: readonly FeedEntry[],
  parts: readonly LetterSection[],
  topics: readonly LayoutTopic[],
): (letter: FeedEntry) => string | null {
  const followed = (topic: string) => topics.some((t) => t.topic === topic && t.followed);
  const homes = new Map<string, string | null>();
  for (const letter of letters) {
    /** How much of the issue each topic covers. A topic with no section is under its main topic. */
    const shares = new Map<string, { home: string | null; weight: number }>();
    for (const part of parts) {
      const codes = part.codes.filter((c) => topicsOf(letter).includes(c));
      const main = codes[0];
      if (part.itemId !== letter.id || main === undefined) continue;
      const home = homeOf({ topics: codes }, topics);
      const share = shares.get(home ?? main) ?? { home, weight: 0 };
      shares.set(home ?? main, { home, weight: share.weight + part.weight });
    }
    const [most] = [...shares.values()].sort(
      (a, b) =>
        b.weight - a.weight ||
        Number(b.home !== null && followed(b.home)) - Number(a.home !== null && followed(a.home)),
    );
    homes.set(letter.id, most ? most.home : homeOf(letter, topics));
  }
  return (letter) => homes.get(letter.id) ?? null;
}
