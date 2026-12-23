import { useEffect, useMemo, useState } from 'react';
import { topicName, type TopicCount, type TopicNode, type TopicsApi } from '../data/topicsApi';

export interface TopicBarState {
  /** The top-level topics, most items first. */
  tabs: TopicCount[];
  /** The tab to mark: the top-level topic holding the picked one (null for All or unknown). */
  active: string | null;
  /** Name lookup for every topic in the tree. */
  names: ReadonlyMap<string, TopicNode>;
  /** The reader name of a topic or facet. */
  name: (code: string) => string;
  /** Items in the selected topic, for the header line (null while unknown). */
  selectedCount: number | null;
}

const EMPTY: TopicCount[] = [];
const SPORT = '15000000';

/** The top-level topic holding `code`; a sports level belongs to Sport. */
function topOf(code: string, names: ReadonlyMap<string, TopicNode>): string | null {
  if (code.startsWith('facet:sport-level:')) return SPORT;
  let node = names.get(code);
  while (node?.parent) node = names.get(node.parent);
  return node?.code ?? null;
}

/**
 * The topic bar's tabs (spec 113 US1). Always the top-level topics (spec 119): picking one never
 * lists narrower ones. Reloads when `version` changes (new items, a Wrong topic fix).
 */
export function useTopicBar(
  api: TopicsApi,
  selected: string | null,
  version: number,
): TopicBarState | null {
  const [tree, setTree] = useState<TopicNode[] | null>(null);
  const [tabs, setTabs] = useState<TopicCount[] | null>(null);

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
    api.counts().then(
      (next) => live && setTabs(next),
      () => live && setTabs(EMPTY),
    );
    return () => {
      live = false;
    };
  }, [api, tree, version]);

  if (!tree || !tabs) return null;
  const name = (code: string) => topicName(code, names);
  const active = selected ? topOf(selected, names) : null;
  const selectedCount = selected ? (tabs.find((t) => t.code === selected)?.items ?? null) : null;
  return { tabs, active, names, name, selectedCount };
}
