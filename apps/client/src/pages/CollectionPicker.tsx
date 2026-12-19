import { Button, CheckIcon, PlusIcon } from '@news-reader/ui';
import { useEffect, useId, useRef, useState } from 'react';
import type { CollectionSummary, CollectionsApi } from '../data/collectionsApi';
import { CollectionCover } from './CollectionCover';
import { CollectionName } from './CollectionName';

export const PICKER_TEXT = 'Everything saved stays in All. Tick every collection this belongs in.';
export const PICKER_FIRST = 'Make your first collection.';
export const PICKER_FAILED = 'Couldn’t change the collection. Check your connection and try again.';

export const itemCount = (n: number) => `${n} ${n === 1 ? 'item' : 'items'}`;

export interface CollectionPickerProps {
  itemId: string;
  api: CollectionsApi;
  /** The item was not saved and filing it saved it (it is now in All). */
  onSaved?: (itemId: string) => void;
  /** It went into a collection: the screen may show "Added to <name>". */
  onAdded?: (collection: { id: string; name: string }) => void;
  /** It left a collection (unticked). */
  onRemoved?: (collectionId: string) => void;
  onClose: () => void;
  /** Whether the item is saved now; filing an unsaved one saves it. */
  saved: boolean;
}

/** Add to collection (spec 110 FR-004): tick every collection an item belongs in. */
export function CollectionPicker({
  itemId,
  api,
  onSaved,
  onAdded,
  onRemoved,
  onClose,
  saved,
}: CollectionPickerProps) {
  const id = useId();
  const done = useRef<HTMLDivElement>(null);
  const [collections, setCollections] = useState<CollectionSummary[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [ticked, setTicked] = useState<Set<string>>(new Set());
  const [problem, setProblem] = useState<string | null>(null);
  const [naming, setNaming] = useState(false);
  const savedRef = useRef(saved);

  useEffect(() => {
    let live = true;
    Promise.all([api.list(), api.memberships(itemId)]).then(
      ([list, member]) => {
        if (!live) return;
        setCollections(list);
        setTicked(new Set(member));
        setLoaded(true);
      },
      () => {
        if (!live) return;
        setLoaded(true);
        setProblem(PICKER_FAILED);
      },
    );
    return () => {
      live = false;
    };
  }, [api, itemId]);
  useEffect(() => {
    if (loaded) done.current?.querySelector('button')?.focus();
  }, [loaded]);

  const mark = (collectionId: string, on: boolean) =>
    setTicked((current) => {
      const next = new Set(current);
      if (on) next.add(collectionId);
      else next.delete(collectionId);
      return next;
    });
  const count = (collectionId: string, by: number) =>
    setCollections((current) =>
      current.map((c) => (c.id === collectionId ? { ...c, count: c.count + by } : c)),
    );

  /** Shown at once, put back if storing fails (FR-011). */
  const toggle = (c: { id: string; name: string }, on: boolean) => {
    setProblem(null);
    mark(c.id, on);
    count(c.id, on ? 1 : -1);
    const work = on ? api.add(c.id, itemId) : api.take(c.id, itemId);
    work.then(
      () => {
        if (on) {
          if (!savedRef.current) {
            savedRef.current = true;
            onSaved?.(itemId);
          }
          onAdded?.(c);
        } else onRemoved?.(c.id);
      },
      () => {
        mark(c.id, !on);
        count(c.id, on ? -1 : 1);
        setProblem(PICKER_FAILED);
      },
    );
  };

  const create = async (name: string) => {
    const made = await api.create(name);
    setNaming(false);
    setCollections((current) => [made, ...current]);
    toggle(made, true);
  };

  if (naming)
    return (
      <CollectionName others={collections} onSave={create} onCancel={() => setNaming(false)} />
    );

  return (
    <>
      <button type="button" className="nr-backdrop" aria-label="Close" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        className="nr-panel nr-panel--bottom nr-panel--scroll"
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose();
        }}
      >
        <h2 className="nr-panel__title" id={`${id}-title`}>
          Add to collection
        </h2>
        <p className="nr-text">{PICKER_TEXT}</p>
        {loaded && collections.length === 0 && !problem ? (
          <p className="nr-text">{PICKER_FIRST}</p>
        ) : null}
        {problem ? (
          <p role="alert" className="nr-message">
            {problem}
          </p>
        ) : null}
        {!loaded ? (
          <p className="nr-text" role="status">
            Loading…
          </p>
        ) : (
          collections.map((c) => (
            <label key={c.id} className="nr-row nr-picker__row">
              <CollectionCover entries={c.cover ? [c.cover] : []} variant="thumb" />
              <span className="nr-picker__text">
                <span className="nr-picker__name">{c.name}</span>
                <span className="nr-picker__count">{itemCount(c.count)}</span>
              </span>
              <input
                type="checkbox"
                className="nr-pick__input"
                checked={ticked.has(c.id)}
                onChange={(e) => toggle(c, e.target.checked)}
              />
              <span className="nr-check" aria-hidden="true">
                {ticked.has(c.id) ? <CheckIcon /> : null}
              </span>
            </label>
          ))
        )}
        <button type="button" className="nr-row nr-row--icon" onClick={() => setNaming(true)}>
          <PlusIcon />
          New collection
        </button>
        <div className="nr-actions" ref={done}>
          <Button variant="primary" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    </>
  );
}
