import { useEffect, useMemo, useState } from 'react';
import {
  topicName,
  type TopicItems,
  type TopicNode,
  type BarPick,
  type TopicsApi,
} from '../data/topicsApi';
import { canFollow, shortTopic } from './shortTopics';
import { topicBarStore, useTopicBarData, type TopicBarStore } from './topicBarStore';

export interface TopicBarState {
  /** The topics couldn't be loaded, so the main feed has no sections (spec 137). */
  failed: boolean;
  /** Name lookup for every topic in the tree. */
  names: ReadonlyMap<string, TopicNode>;
  /** The reader name of a topic or facet. */
  name: (topic: string) => string;
  /** Items in the open topic this week, for the header line (null while unknown). */
  selectedCount: number | null;
  /** Items in each topic this week and in the last 2 days. */
  counts: ReadonlyMap<string, TopicItems>;
  /** The topics now shown as busier than usual, the furthest above usual first. */
  busy: readonly string[];
  followed: readonly string[];
  /** Whether the reader could follow this topic: the short list and the main topics. */
  followable: (topic: string) => boolean;
  /** Saves follows, unfollows and the order. */
  store: TopicBarStore;
}

const NO_COUNTS: ReadonlyMap<string, TopicItems> = new Map();
const NO_PICKS: readonly BarPick[] = [];

/**
 * The reader’s topics (specs 113, 121). They are worked out when the feed is opened; the counts load
 * again when `version` changes (new items, a Wrong topic fix).
 */
export function useTopicBar(
  api: TopicsApi,
  who: string | null,
  selected: string | null,
  version: number,
): TopicBarState | null {
  const store = topicBarStore(api, who);
  const { picks, followed, opened, failed } = useTopicBarData(store);
  const [tree, setTree] = useState<TopicNode[] | null>(null);
  const [counts, setCounts] = useState(NO_COUNTS);

  useEffect(() => {
    let live = true;
    api.tree().then(
      (nodes) => live && setTree(nodes),
      () => live && setTree([]),
    );
    return () => {
      live = false;
    };
  }, [api]);

  // A new version asks again only while there is nothing to show (a feed still filling).
  useEffect(() => {
    void store.open();
  }, [store, opened, version]);

  useEffect(() => {
    let live = true;
    api.topicItems().then(
      (rows) => live && setCounts(new Map(rows.map((r) => [r.topic, r]))),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [api, version]);

  const names = useMemo(() => new Map((tree ?? []).map((n) => [n.code, n])), [tree]);
  const busy = useMemo(
    () => (picks ?? NO_PICKS).filter((p) => p.kind === 'busy').map((p) => p.topic),
    [picks],
  );

  if (!tree || !picks || !followed) return null;
  return {
    // Without the names a section would have no heading.
    failed: failed || tree.length === 0,
    names,
    name: (topic) => shortTopic(topic)?.name ?? topicName(topic, names),
    selectedCount: selected ? (counts.get(selected)?.items ?? null) : null,
    counts,
    busy,
    followed,
    followable: (topic) => canFollow(topic, names.get(topic)?.level === 1),
    store,
  };
}
