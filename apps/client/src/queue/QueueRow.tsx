import type { FeedEntry } from '@news-reader/contracts';
import { MoreIcon } from '@news-reader/ui';
import { useState, type KeyboardEvent, type MouseEvent } from 'react';
import { coverImage } from '../pages/CollectionCover';
import './queue.css';

export interface QueueRowProps {
  entry: FeedEntry;
  /** Its place in the queue, from 2. */
  number: number;
  onOpen: () => void;
  onMenu: () => void;
  /** Wide layouts have a ⋯ button. */
  wide: boolean;
}

/** An item further down the queue: its number, outlet, headline and picture (spec 149 FR-018). */
export function QueueRow({ entry, number, onOpen, onMenu, wide }: QueueRowProps) {
  const [broken, setBroken] = useState(false);
  const picture = coverImage(entry);
  return (
    <div className="nr-queue__row">
      <button
        type="button"
        className="nr-queue__open"
        onClick={onOpen}
        onContextMenu={(event: MouseEvent) => {
          event.preventDefault();
          onMenu();
        }}
        onKeyDown={(event: KeyboardEvent) => {
          if (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) return;
          event.preventDefault();
          onMenu();
        }}
      >
        <span className="nr-queue__number">{number}</span>
        <span className="nr-queue__text">
          <span className="nr-queue__source">{entry.source_name}</span>
          <span className="nr-queue__title">{entry.item.title}</span>
        </span>
        {picture && !broken ? (
          <img
            className="nr-queue__picture"
            src={picture}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setBroken(true)}
          />
        ) : null}
      </button>
      {wide ? (
        <button
          type="button"
          className="nr-queue__more"
          aria-label={`More actions for ${entry.item.title}`}
          aria-haspopup="dialog"
          onClick={onMenu}
        >
          <MoreIcon />
        </button>
      ) : null}
    </div>
  );
}
