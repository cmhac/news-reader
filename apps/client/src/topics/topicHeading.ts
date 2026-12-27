import { isFacet, topicName } from '../data/topicsApi';
import { shortTopic } from './shortTopics';
import type { TopicBarState } from './useTopicBar';

const NONE = new Map<string, never>();

/**
 * The open topic's title (spec 130): at once for names built into the app, null while the topic
 * names are on their way, and "Topic" for a code nothing names.
 */
export function topicHeading(
  topic: string,
  bar: Pick<TopicBarState, 'name'> | null,
): string | null {
  const builtIn = shortTopic(topic)?.name ?? (isFacet(topic) ? topicName(topic, NONE) : null);
  const name = builtIn && builtIn !== topic ? builtIn : bar?.name(topic);
  if (name === undefined) return null;
  return name === topic ? 'Topic' : name;
}
