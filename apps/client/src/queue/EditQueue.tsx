import type { FeedEntry } from '@news-reader/contracts';
import { ChevronDown, ChevronUp, CloseIcon, MoveIcon } from '@news-reader/ui';
import { useRef, type RefObject } from 'react';
import { BLOCK_ATTR } from '../ereader/useFeedPager';
import { useReorder } from '../reorder/useReorder';
import type { QueueStore } from './queueStore';
import './queue.css';

const UP = '.nr-queueedit__up:not(:disabled)';
const DOWN = '.nr-queueedit__down:not(:disabled)';
const REMOVE = '.nr-queueedit__remove';

export interface EditQueueProps {
  store: QueueStore;
  /** The whole queue, never empty. */
  entries: readonly FeedEntry[];
  /** E-reader: the rows on this page, each with move up and move down buttons. */
  page?: readonly string[];
  /** E-reader: the item last moved, which the page with it is turned to. */
  follow: RefObject<string | null>;
  scroller: RefObject<HTMLElement | null>;
}

/** The queue in Edit mode (spec 149 US4): short rows that move and go. Each change is saved at once. */
export function EditQueue({ store, entries, page, follow, scroller }: EditQueueProps) {
  const root = useRef<HTMLDivElement>(null);
  const byId = new Map(entries.map((e) => [e.id, e]));
  const ids = entries.map((e) => e.id);
  const { list, order, moving, said, step, focusNext, handleProps } = useReorder({
    ids,
    attr: 'data-queued',
    handle: '.nr-queueedit__move',
    nameOf: (id) => (byId.get(id) as FeedEntry).item.title,
    onReorder: (next) => store.reorder(next),
    root,
    scroller,
  });
  /** The button to keep the focus on, then the other one for when it can't go further. */
  const parts = useRef<string[]>([]);
  const go = (id: string, by: -1 | 1) => {
    parts.current = by < 0 ? [UP, DOWN] : [DOWN, UP];
    step(id, by, ...parts.current);
    follow.current = id;
  };
  // It went to another page: the focus goes with it once that page shows.
  if (page && follow.current && !page.includes(follow.current))
    focusNext(follow.current, ...parts.current);
  const remove = (id: string) => {
    const at = ids.indexOf(id);
    const next = ids[at + 1] ?? ids[at - 1];
    if (next) focusNext(next, REMOVE);
    store.remove(id);
  };
  // A row removed on another device while it was being dragged is no longer there.
  const rows = order.flatMap((id) => byId.get(id) ?? []);
  return (
    <div ref={root} tabIndex={-1} className="nr-queueedit">
      <p role="status" className="nr-sr-only">
        {said}
      </p>
      <ul ref={list} className="nr-queueedit__list" aria-label="Queue">
        {rows
          .filter((entry) => !page || page.includes(entry.id))
          .map((entry) => {
            const { id } = entry;
            const { title } = entry.item;
            return (
              <li
                key={id}
                data-queued={id}
                {...{ [BLOCK_ATTR]: id }}
                className={`nr-queueedit__row${moving === id ? ' nr-queueedit__row--moving' : ''}`}
              >
                {ids.length > 1 && page ? (
                  <>
                    <button
                      type="button"
                      className="nr-queueedit__button nr-queueedit__up"
                      aria-label={`Move ${title} up`}
                      disabled={id === ids[0]}
                      onClick={() => go(id, -1)}
                    >
                      <ChevronUp />
                    </button>
                    <button
                      type="button"
                      className="nr-queueedit__button nr-queueedit__down"
                      aria-label={`Move ${title} down`}
                      disabled={id === ids[ids.length - 1]}
                      onClick={() => go(id, 1)}
                    >
                      <ChevronDown />
                    </button>
                  </>
                ) : null}
                {ids.length > 1 && !page ? (
                  <button
                    type="button"
                    className="nr-queueedit__button nr-queueedit__move"
                    aria-label={`Move ${title} up or down`}
                    {...handleProps(id)}
                  >
                    <MoveIcon />
                  </button>
                ) : null}
                <span className="nr-queueedit__text">
                  <span className="nr-queue__source">{entry.source_name}</span>
                  <span className="nr-queueedit__title">{title}</span>
                </span>
                <button
                  type="button"
                  className="nr-queueedit__button nr-queueedit__remove"
                  aria-label={`Remove ${title}`}
                  onClick={() => remove(id)}
                >
                  <CloseIcon />
                </button>
              </li>
            );
          })}
      </ul>
    </div>
  );
}
