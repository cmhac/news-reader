import type { FeedEntry } from '@news-reader/contracts';
import { COMMON_PLACES } from '../topics/composeBar';
import { inTopic } from '../topics/entryTopics';
import { SHORT_TOPICS } from '../topics/shortTopics';
import { DEMO_TOPICS } from './demoData';
import type { TopicItems, TopicPick } from './topicsApi';

/** The sample's one topic that is busier than usual. */
export const DEMO_BUSY = 'local-government';

const MAINS = DEMO_TOPICS.filter((t) => t.parent === null).map((t) => t.code);

/** Items per topic in the sample feed, as `bar_topic_counts()` answers. */
export function demoTopicItems(rows: readonly FeedEntry[]): TopicItems[] {
  const shown = rows.filter((r) => !r.story_folded && !r.item_hidden);
  return [...SHORT_TOPICS.map((t) => t.id), ...MAINS]
    .map((topic) => {
      const items = shown.filter((r) => inTopic(r, topic)).length;
      return { topic, items, recent: items };
    })
    .filter((t) => t.items > 0)
    .sort((a, b) => b.items - a.items || a.topic.localeCompare(b.topic));
}

/** The sample's automatic topics, as `open_topic_bar()` answers: one common topic per main topic. */
export function demoPicks(rows: readonly FeedEntry[], followed: readonly string[]): TopicPick[] {
  const counted = demoTopicItems(rows).map((t) => t.topic);
  const free = SHORT_TOPICS.filter((t) => counted.includes(t.id) && !followed.includes(t.id));
  const common = free
    .filter((t) => t.id !== DEMO_BUSY)
    .sort((a, b) => counted.indexOf(a.id) - counted.indexOf(b.id))
    .filter((t, i, all) => all.findIndex((x) => x.main === t.main) === i)
    .slice(0, Math.max(0, COMMON_PLACES - followed.length));
  return [
    ...free.filter((t) => t.id === DEMO_BUSY).map((t) => ({ topic: t.id, kind: 'busy' as const })),
    ...common.map((t) => ({ topic: t.id, kind: 'common' as const })),
    ...counted.filter((t) => MAINS.includes(t)).map((topic) => ({ topic, kind: 'main' as const })),
  ];
}
