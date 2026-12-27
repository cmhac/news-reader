import { ChevronDown, ChevronUp, MoreIcon } from '@news-reader/ui';
import { useEffect, useState } from 'react';
import type { FeedEntry } from '@news-reader/contracts';
import type { StoryLetter, TopicsApi } from '../data/topicsApi';
import { toView, type FeedItemView } from '../feed/model';
import './topics.css';

export interface StoryFoldProps {
  api: TopicsApi;
  groupId: string;
  leadId: string;
  /** Other items on the story in the reader's feed. */
  others: number;
  onOpen: (item: FeedItemView) => void;
  /** The ⋯ menu of one folded item (Not the same story and the usual actions). */
  onMenu: (item: FeedItemView, entry: FeedEntry) => void;
  /** Opens one of the reader's newsletters at its section on the story (FR-028). */
  onOpenLetter: (itemId: string, anchor: string) => void;
  now?: () => Date;
}

export const foldLabel = (others: number, letters = 0): string =>
  `Same story from ${others} more ${others === 1 ? 'outlet' : 'outlets'}${
    letters > 0 ? ` · ${letters} ${letters === 1 ? 'newsletter' : 'newsletters'}` : ''
  }`;

/** The newsletters last found for each story, so a feed drawn again has its heights at once. */
const found = new WeakMap<TopicsApi, Map<string, StoryLetter[]>>();
const foundIn = (api: TopicsApi): Map<string, StoryLetter[]> => {
  const have = found.get(api) ?? new Map<string, StoryLetter[]>();
  found.set(api, have);
  return have;
};

/**
 * Spec 113 US3: under a lead card, the other outlets' cards on the same story, folded. Opening
 * lists each outlet, time and headline; each row opens like its card. Folding never moves a card:
 * the lead stays at its own place, the newest of the story.
 */
export function StoryFold({
  api,
  groupId,
  leadId,
  others,
  onOpen,
  onMenu,
  onOpenLetter,
  now = () => new Date(),
}: StoryFoldProps) {
  const [open, setOpen] = useState(false);
  const [letters, setLetters] = useState(() => foundIn(api).get(groupId) ?? []);

  // The reader's own newsletter sections on the story, named on the fold (FR-028).
  useEffect(() => {
    let live = true;
    api.storyLetters(groupId).then(
      (rows) => {
        foundIn(api).set(groupId, rows);
        if (live) setLetters(rows);
      },
      () => live && setLetters([]),
    );
    return () => {
      live = false;
    };
  }, [api, groupId]);

  const [items, setItems] = useState<{ view: FeedItemView; entry: FeedEntry }[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!open) return;
    let live = true;
    setFailed(false);
    api.storyItems(groupId).then(
      (rows) => {
        if (!live) return;
        const at = now();
        setItems(
          rows.filter((r) => r.id !== leadId).map((r) => ({ view: toView(r, at), entry: r })),
        );
      },
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
    // `now` is read when the fold opens.
  }, [open, api, groupId, leadId, others]);

  if (others < 1) return null;
  const listId = `nr-fold-${groupId}-${leadId}`;
  return (
    <div className="nr-fold">
      <button
        type="button"
        className="nr-fold__toggle"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((v) => !v)}
      >
        <span>{foldLabel(others, letters.length)}</span>
        {open ? <ChevronUp /> : <ChevronDown />}
      </button>
      {open ? (
        <ul className="nr-fold__list" id={listId}>
          {failed ? <li className="nr-fold__item">Couldn’t load the other outlets</li> : null}
          {!failed && items === null ? <li className="nr-fold__item">Loading…</li> : null}
          {(items ?? []).map(({ view: item, entry }) => (
            <li key={item.id} className="nr-fold__item">
              <button type="button" className="nr-fold__row" onClick={() => onOpen(item)}>
                <span className="nr-fold__source">
                  {item.model.source} <span className="nr-fold__time">· {item.model.time}</span>
                </span>
                <span className="nr-fold__headline">{item.model.headline}</span>
              </button>
              <button
                type="button"
                className="nr-fold__more"
                aria-label={`More actions for ${item.model.headline}`}
                onClick={() => onMenu(item, entry)}
              >
                <MoreIcon />
              </button>
            </li>
          ))}
          {letters.map((letter) => (
            <li key={`${letter.itemId}-${letter.section}`} className="nr-fold__item">
              <button
                type="button"
                className="nr-fold__row"
                onClick={() => onOpenLetter(letter.itemId, letter.anchor)}
              >
                <span className="nr-fold__source">{letter.sender}</span>
                <span className="nr-fold__headline">{letter.anchor}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
