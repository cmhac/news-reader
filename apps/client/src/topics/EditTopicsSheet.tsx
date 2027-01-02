import { MoveIcon } from '@news-reader/ui';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useReorder } from '../reorder/useReorder';
import { FollowButton } from './FollowButton';
import { SHORT_TOPICS, shortTopic } from './shortTopics';
import type { FollowResult } from './topicBarStore';
import type { TopicBarState } from './useTopicBar';
import './topics.css';

export const FOLLOW_FULL = 'You already follow 10 topics. Unfollow one first.';

/** "20 items in 2 days", for a topic that is busier than usual. */
export const recentItems = (n: number): string => `${n} ${n === 1 ? 'item' : 'items'} in 2 days`;

export interface EditTopicsSheetProps {
  bar: TopicBarState;
  /** Opens the topic in the feed. */
  onOpen: (topic: string) => void;
  onClose: () => void;
  /** What to say when a change could not be saved. */
  notSaved: string;
}

/**
 * Edit topics (spec 121 FR-015): search, the followed topics (reorder and unfollow), the ones busier
 * than usual, the other specific topics in the feed this week, and the main topics.
 */
export function EditTopicsSheet({ bar, onOpen, onClose, notSaved }: EditTopicsSheetProps) {
  const [query, setQuery] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const sheet = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const opener = document.activeElement;
    sheet.current?.focus();
    return () => (opener as HTMLElement | null)?.focus();
  }, []);

  const { store, followed, name } = bar;
  const tell = (result: FollowResult) =>
    setProblem(result === 'ok' ? null : result === 'full' ? FOLLOW_FULL : notSaved);
  const { list, order, moving, said, focusNext, handleProps } = useReorder({
    ids: followed,
    attr: 'data-topic',
    handle: '.nr-topicrow__move',
    nameOf: name,
    onReorder: (topics) => void store.reorder(topics).then(tell),
    root: sheet,
  });
  const items = (topic: string) => bar.counts.get(topic)?.items ?? 0;
  const byItems = (a: string, b: string) => items(b) - items(a) || name(a).localeCompare(name(b));
  const mains = [...bar.names.values()].filter((n) => n.level === 1).map((n) => n.code);
  const isFollowed = (topic: string) => followed.includes(topic);
  const busy = bar.busy.filter((t) => !isFollowed(t));
  const inFeed = SHORT_TOPICS.map((t) => t.id)
    .filter((t) => items(t) > 0 && !isFollowed(t) && !busy.includes(t))
    .sort(byItems);
  const mainInFeed = mains.filter((t) => items(t) > 0 && !isFollowed(t)).sort(byItems);
  const needle = query.trim().toLowerCase();
  const found = [...SHORT_TOPICS.map((t) => t.id), ...mains]
    .filter((t) => name(t).toLowerCase().includes(needle))
    .sort((a, b) => name(a).localeCompare(name(b)));

  const toggle = (topic: string) => {
    // A row that changes section takes the focus with it.
    focusNext(topic, '.nr-topicfollow');
    void (isFollowed(topic) ? store.unfollow(topic) : store.follow(topic)).then(tell);
  };

  const row = (topic: string, note?: ReactNode, handle?: ReactNode) => (
    <li
      key={topic}
      data-topic={topic}
      className={`nr-topicrow${moving === topic ? ' nr-topicrow--moving' : ''}`}
    >
      {handle}
      <button type="button" className="nr-topicrow__name" onClick={() => onOpen(topic)}>
        {name(topic)}
        {note ? <span className="nr-topicrow__note">{note}</span> : null}
      </button>
      <FollowButton
        name={name(topic)}
        following={isFollowed(topic)}
        onToggle={() => toggle(topic)}
      />
    </li>
  );
  const under = (topic: string) => {
    const short = shortTopic(topic);
    return short ? name(short.main) : undefined;
  };
  const section = (title: string, topics: readonly string[], note?: (t: string) => ReactNode) =>
    topics.length > 0 ? (
      <section aria-label={title}>
        <h3 className="nr-label">{title}</h3>
        <ul className="nr-topicrows">{topics.map((t) => row(t, note?.(t)))}</ul>
      </section>
    ) : null;

  return (
    <>
      <button type="button" className="nr-backdrop" aria-label="Close" onClick={onClose} />
      <div
        ref={sheet}
        role="dialog"
        aria-modal="true"
        aria-labelledby="nr-edittopics-title"
        tabIndex={-1}
        className="nr-panel nr-panel--bottom nr-edittopics"
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose();
        }}
      >
        <h2 className="nr-panel__title" id="nr-edittopics-title">
          Topics
        </h2>
        <input
          className="nr-wrongtopic__search"
          type="search"
          aria-label="Search topics"
          placeholder="Search topics"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {problem ? (
          <p role="alert" className="nr-message nr-edittopics__problem">
            {problem}
          </p>
        ) : null}
        <p role="status" className="nr-sr-only">
          {said}
        </p>
        {needle ? (
          found.length > 0 ? (
            <ul className="nr-topicrows" aria-label="Matching topics">
              {found.map((t) => row(t, under(t)))}
            </ul>
          ) : (
            <p className="nr-text">No topic matches “{query.trim()}”</p>
          )
        ) : (
          <>
            {order.length > 0 ? (
              <section aria-label="Following">
                <h3 className="nr-label">Following</h3>
                <ul className="nr-topicrows" ref={list}>
                  {order.map((topic) =>
                    row(
                      topic,
                      undefined,
                      <button
                        type="button"
                        className="nr-topicrow__move"
                        aria-label={`Move ${name(topic)} up or down`}
                        {...handleProps(topic)}
                      >
                        <MoveIcon />
                      </button>,
                    ),
                  )}
                </ul>
              </section>
            ) : null}
            {section('Busier than usual', busy, (t) => recentItems(bar.counts.get(t)?.recent ?? 0))}
            {section('In your feed this week', inFeed, under)}
            {section('Main topics', mainInFeed)}
          </>
        )}
      </div>
    </>
  );
}
