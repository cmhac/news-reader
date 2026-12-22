import { useEffect, useMemo, useState } from 'react';
import { topicName, type TopicCount, type TopicNode, type TopicsApi } from '../data/topicsApi';

export interface TopicBarState {
  /** The topic whose narrower topics the bar lists; null for the top level. */
  level: string | null;
  /** The tabs after All (or All <level>), most items first. */
  tabs: TopicCount[];
  /** Name lookup for every topic in the tree. */
  names: ReadonlyMap<string, TopicNode>;
  /** The reader name of a topic or facet. */
  name: (code: string) => string;
  /** Where the back arrow goes: the level itself when a narrower topic is picked, else up. */
  back: string | null;
  /** Items in the selected topic, for the header line (null while unknown). */
  selectedCount: number | null;
}

const EMPTY: TopicCount[] = [];

/**
 * The topic bar's tabs for the selected topic (spec 113 US1, US2). Picking a topic with narrower
 * topics lists them, with All <topic> selected; picking one without lists its siblings with it
 * selected. Reloads when `version` changes (new items, a Wrong topic fix).
 */
export function useTopicBar(
  api: TopicsApi,
  selected: string | null,
  version: number,
): TopicBarState | null {
  const [tree, setTree] = useState<TopicNode[] | null>(null);
  const [state, setState] = useState<{
    level: string | null;
    tabs: TopicCount[];
    top: TopicCount[];
  } | null>(null);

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

  const names = useMemo(() => new Map((tree ?? []).map((n) => [n.code, n])), [tree]);

  useEffect(() => {
    if (!tree) return;
    let live = true;
    const load = async () => {
      const top = await api.counts(null);
      if (!selected) return { level: null, tabs: top, top };
      const narrower = await api.counts(selected);
      if (narrower.length > 0) return { level: selected, tabs: narrower, top };
      const parent =
        names.get(selected)?.parent ?? (selected.startsWith('facet:') ? '15000000' : null);
      return { level: parent, tabs: parent ? await api.counts(parent) : top, top };
    };
    load().then(
      (next) => live && setState(next),
      () => live && setState({ level: null, tabs: EMPTY, top: EMPTY }),
    );
    return () => {
      live = false;
    };
  }, [api, tree, names, selected, version]);

  if (!tree || !state) return null;
  const name = (code: string) => topicName(code, names);
  const back =
    state.level === null
      ? null
      : selected !== state.level
        ? state.level
        : (names.get(state.level)?.parent ?? null);
  const counted = [...state.top, ...state.tabs];
  const selectedCount = selected ? (counted.find((t) => t.code === selected)?.items ?? null) : null;
  return { level: state.level, tabs: state.tabs, names, name, back, selectedCount };
}
