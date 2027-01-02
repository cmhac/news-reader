import type { FeedEntry } from '@news-reader/contracts';
import { StackIcon } from '@news-reader/ui';
import { useState } from 'react';
import { coverImage } from '../pages/CollectionCover';
import './queue.css';

/** The most edges drawn behind the next item. The count is always the true number. */
export const MAX_EDGES = 6;

/** "In your queue", or "Next of 5". */
export const pileLabel = (count: number) => (count === 1 ? 'In your queue' : `Next of ${count}`);

export interface PileProps {
  /** The queue, next one first, never empty. */
  entries: readonly FeedEntry[];
  onOpen: () => void;
}

/** The queue at the top of the feed (spec 149): the next item, on the edges of the ones after it. */
export function Pile({ entries, onOpen }: PileProps) {
  const [broken, setBroken] = useState<string | null>(null);
  const [next, ...rest] = entries as readonly [FeedEntry, ...FeedEntry[]];
  const edges = rest.slice(0, MAX_EDGES);
  const picture = coverImage(next);
  return (
    <button type="button" className="nr-pile" onClick={onOpen}>
      {edges
        .map((entry, i) => (
          <span
            key={entry.id}
            className="nr-pile__edge"
            data-kind={entry.source_kind}
            style={{ inlineSize: `${100 - (i + 1) * 3.4}%` }}
          />
        ))
        .reverse()}
      <span className="nr-pile__card">
        <span className="nr-pile__text">
          <span className="nr-pile__label">
            <StackIcon filled />
            {pileLabel(entries.length)}
          </span>{' '}
          <span className="nr-pile__headline">{next.item.title}</span>
        </span>
        {picture && picture !== broken ? (
          <img
            className="nr-pile__picture"
            src={picture}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setBroken(picture)}
          />
        ) : null}
      </span>
    </button>
  );
}
