import { ChevronLeft, ChevronRight, NoneIcon } from '@news-reader/ui';
import { useEffect, useMemo, useRef, useState } from 'react';
import { isFacet, topicPaths, type TopicNode } from '../data/topicsApi';
import './topics.css';

export interface WrongTopicSheetProps {
  headline: string;
  /** A newsletter's fix stays with the reader and never trains the shared model. */
  newsletter?: boolean;
  /** The item's topic codes as shown (main path, second path, facets). */
  codes: readonly string[];
  tree: readonly TopicNode[];
  /** The reader picked a topic, or None of these fit (null). */
  onPick: (code: string | null) => void;
  onClose: () => void;
}

const MAX_RESULTS = 20;

/** "Economy › Real estate": the path above a topic, for telling same-named topics apart. */
function pathAbove(node: TopicNode, names: ReadonlyMap<string, TopicNode>): string {
  const above: string[] = [];
  // Called only for topics below the top level.
  for (let at = names.get(node.parent as string); at;) {
    above.unshift(at.name);
    at = at.parent ? names.get(at.parent) : undefined;
  }
  return above.join(' › ');
}

/**
 * Wrong topic… (spec 113 FR-018): where the item is filed now, a search over topic names, likely
 * topics, the whole tree, and None of these fit. The pick changes what this reader sees at once
 * and is recorded for retraining.
 */
export function WrongTopicSheet({
  headline,
  newsletter = false,
  codes,
  tree,
  onPick,
  onClose,
}: WrongTopicSheetProps) {
  const names = useMemo(() => new Map(tree.map((n) => [n.code, n])), [tree]);
  const [query, setQuery] = useState('');
  /** undefined: not browsing; null: the top level; a code: that topic's narrower topics. */
  const [browse, setBrowse] = useState<string | null | undefined>(undefined);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => field.current?.focus(), []);

  const paths = topicPaths(codes, names);
  const current = new Set(codes.filter((c) => !isFacet(c)));
  const top = codes.find((c) => names.get(c)?.level === 1);
  const maybe = top
    ? tree.filter((n) => n.parent === top && !current.has(n.code)).slice(0, 4)
    : tree.filter((n) => n.level === 1 && !current.has(n.code)).slice(0, 4);
  const needle = query.trim().toLowerCase();
  const found = needle
    ? tree.filter((n) => n.name.toLowerCase().includes(needle)).slice(0, MAX_RESULTS)
    : [];
  const browsing = browse === undefined ? [] : tree.filter((n) => n.parent === browse);

  const option = (node: TopicNode) => (
    <li key={node.code}>
      <button type="button" className="nr-row" onClick={() => onPick(node.code)}>
        <span>
          {node.name}
          {node.parent ? (
            <span className="nr-wrongtopic__path">{pathAbove(node, names)}</span>
          ) : null}
        </span>
      </button>
    </li>
  );

  return (
    <>
      <button type="button" className="nr-backdrop" aria-label="Close" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="nr-wrongtopic-title"
        aria-describedby="nr-wrongtopic-note"
        className="nr-panel nr-panel--bottom"
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose();
        }}
      >
        <h2 className="nr-panel__title" id="nr-wrongtopic-title">
          Wrong topic?
        </h2>
        <p className="nr-wrongtopic__now">
          <span className="nr-sr-only">{headline}. </span>
          {paths.length > 0 ? 'Now filed under' : 'Not filed under a topic yet'}
          {paths.map((p) => (
            <strong key={p.join('>')}>{p.join(' › ')}</strong>
          ))}
        </p>
        <label className="nr-label" htmlFor="nr-wrongtopic-search">
          Right topic
        </label>
        <input
          ref={field}
          id="nr-wrongtopic-search"
          className="nr-wrongtopic__search"
          type="search"
          placeholder="Search topics, for example housing"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <ul className="nr-wrongtopic__list" aria-label={needle ? 'Matching topics' : 'Topics'}>
          {needle ? (
            found.length > 0 ? (
              found.map(option)
            ) : (
              <li className="nr-text">No topic matches “{query.trim()}”</li>
            )
          ) : browse !== undefined ? (
            <>
              <li>
                <button
                  type="button"
                  className="nr-row nr-row--icon"
                  onClick={() =>
                    setBrowse(browse ? (names.get(browse)?.parent ?? null) : undefined)
                  }
                >
                  <ChevronLeft />
                  {browse ? `Back from ${(names.get(browse) as TopicNode).name}` : 'Back'}
                </button>
              </li>
              {browse ? option(names.get(browse) as TopicNode) : null}
              {browsing.map((node) =>
                tree.some((n) => n.parent === node.code) ? (
                  <li key={node.code}>
                    <button
                      type="button"
                      className="nr-row nr-row--icon"
                      onClick={() => setBrowse(node.code)}
                    >
                      <ChevronRight />
                      {node.name}
                    </button>
                  </li>
                ) : (
                  option(node)
                ),
              )}
            </>
          ) : (
            <>
              {maybe.length > 0 ? (
                <li className="nr-label" aria-hidden="true">
                  Maybe
                </li>
              ) : null}
              {maybe.map(option)}
              <li>
                <button
                  type="button"
                  className="nr-row nr-row--icon"
                  onClick={() => setBrowse(null)}
                >
                  <ChevronRight />
                  Browse all topics
                </button>
              </li>
            </>
          )}
          <li>
            <button type="button" className="nr-row nr-row--icon" onClick={() => onPick(null)}>
              <NoneIcon />
              None of these fit
            </button>
          </li>
        </ul>
        <p className="nr-text" id="nr-wrongtopic-note">
          {newsletter
            ? 'Only changes what you see'
            : 'Only changes what you see. It may help improve topics later.'}
        </p>
      </div>
    </>
  );
}
