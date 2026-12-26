import { useEffect, useMemo, useState } from 'react';
import {
  topicName,
  type TopicItems,
  type TopicNode,
  type BarPick,
  type TopicsApi,
} from '../data/topicsApi';
import { composeBar, type BarTab } from './composeBar';
import { canFollow, shortTopic } from './shortTopics';
import { topicBarStore, useTopicBarData, type TopicBarStore } from './topicBarStore';

export interface TopicBarState {
  /** The topics between All and Edit topics. */
  tabs: readonly BarTab[];
  /** The tab to mark: the open topic, or the main topic holding it (null for All or not in the bar). */
  active: string | null;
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

const SPORT = '15000000';
const NO_COUNTS: ReadonlyMap<string, TopicItems> = new Map();
const NONE: readonly string[] = [];
const NO_PICKS: readonly BarPick[] = [];

/** The main topic holding `topic`; a sports level belongs to Sport. */
function mainOf(topic: string, names: ReadonlyMap<string, TopicNode>): string | null {
  const short = shortTopic(topic);
  if (short) return short.main;
  if (topic.startsWith('facet:sport-level:')) return SPORT;
  let node = names.get(topic);
  while (node?.parent) node = names.get(node.parent);
  return node?.code ?? null;
}

/**
 * The topic bar (spec 113, spec 121). Its topics are worked out when the feed is opened and a tap
 * never changes them; the counts load again when `version` changes (new items, a Wrong topic fix).
 */
export function useTopicBar(
  api: TopicsApi,
  who: string | null,
  selected: string | null,
  version: number,
): TopicBarState | null {
  const store = topicBarStore(api, who);
  const { picks, followed, kept, opened } = useTopicBarData(store);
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
    void store.open(selected);
    // Not when another topic is picked: a tap never changes the bar.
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
  const tabs = useMemo(
    () => composeBar(followed ?? NONE, picks ?? NO_PICKS, kept),
    [followed, picks, kept],
  );
  const busy = useMemo(
    () => (picks ?? NO_PICKS).filter((p) => p.kind === 'busy').map((p) => p.topic),
    [picks],
  );

  if (!tree || !picks || !followed) return null;
  const inBar = (topic: string | null) => tabs.some((t) => t.topic === topic);
  const main = selected ? mainOf(selected, names) : null;
  return {
    tabs,
    active: inBar(selected) ? selected : inBar(main) ? main : null,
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
