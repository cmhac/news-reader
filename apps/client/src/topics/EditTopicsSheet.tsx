import { MoveIcon } from '@news-reader/ui';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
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

const move = (list: readonly string[], topic: string, to: number): string[] => {
  const rest = list.filter((t) => t !== topic);
  return [...rest.slice(0, to), topic, ...rest.slice(to)];
};

/**
 * Edit topics (spec 121 FR-015): search, the followed topics (reorder and unfollow), the ones busier
 * than usual, the other specific topics in the feed this week, and the main topics.
 */
export function EditTopicsSheet({ bar, onOpen, onClose, notSaved }: EditTopicsSheetProps) {
  const [query, setQuery] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [said, setSaid] = useState('');
  /** The order on screen while a row is dragged; saved when it is let go. */
  const [dragged, setDragged] = useState<{ topic: string; order: readonly string[] } | null>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const refocus = useRef<{ topic: string; part: string } | null>(null);
  useEffect(() => {
    const opener = document.activeElement;
    sheet.current?.focus();
    return () => (opener as HTMLElement | null)?.focus();
  }, []);
  // A row that moves, or changes section, takes the focus with it, so the keys keep working.
  useLayoutEffect(() => {
    if (!refocus.current) return;
    const { topic, part } = refocus.current;
    refocus.current = null;
    const dialog = sheet.current as HTMLDivElement;
    const row = dialog.querySelector<HTMLElement>(`[data-topic="${topic}"] ${part}`);
    (row ?? dialog).focus({ preventScroll: true });
  });

  const { store, followed, name } = bar;
  const order = dragged?.order ?? followed;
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

  const tell = (result: FollowResult) =>
    setProblem(result === 'ok' ? null : result === 'full' ? FOLLOW_FULL : notSaved);
  const toggle = (topic: string) => {
    refocus.current = { topic, part: '.nr-topicfollow' };
    void (isFollowed(topic) ? store.unfollow(topic) : store.follow(topic)).then(tell);
  };

  const onKey = (event: KeyboardEvent, topic: string) => {
    const step = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;
    if (!step) return;
    event.preventDefault();
    const to = followed.indexOf(topic) + step;
    if (to < 0 || to >= followed.length) return;
    refocus.current = { topic, part: '.nr-topicrow__move' };
    setSaid(`${name(topic)}, ${to + 1} of ${followed.length}`);
    void store.reorder(move(followed, topic, to)).then(tell);
  };
  const onDrag = (event: PointerEvent) => {
    if (!dragged) return;
    const rows = [...(list.current as HTMLUListElement).children];
    const past = rows.filter((row) => {
      const box = row.getBoundingClientRect();
      return event.clientY > box.top + box.height / 2;
    }).length;
    const from = dragged.order.indexOf(dragged.topic);
    const to = past > from ? past - 1 : past;
    if (to !== from) setDragged({ ...dragged, order: move(dragged.order, dragged.topic, to) });
  };
  const onDrop = () => {
    if (!dragged) return;
    setDragged(null);
    if (dragged.order.join() !== followed.join()) void store.reorder(dragged.order).then(tell);
  };

  const row = (topic: string, note?: ReactNode, handle?: ReactNode) => (
    <li
      key={topic}
      data-topic={topic}
      className={`nr-topicrow${dragged?.topic === topic ? ' nr-topicrow--moving' : ''}`}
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
                        onKeyDown={(e) => onKey(e, topic)}
                        onPointerDown={(e) => {
                          e.currentTarget.setPointerCapture?.(e.pointerId);
                          setDragged({ topic, order: followed });
                        }}
                        onPointerMove={onDrag}
                        onPointerUp={onDrop}
                        onPointerCancel={() => setDragged(null)}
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
