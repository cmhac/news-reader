import { useCallback, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import type { CollectionsApi } from '../data/collectionsApi';
import { CollectionPicker } from './CollectionPicker';
import { SavedBar } from './SavedBar';

/** Where a named collection's page is (spec 110). */
export const collectionPath = (id: string) => `/saved/c/${encodeURIComponent(id)}`;

/** What unsaving says: it left All and every collection it was in (spec 110 FR-007). */
export const unsavedText = (collections: number) =>
  collections === 0
    ? 'Removed from All'
    : `Removed from All and ${collections} ${collections === 1 ? 'collection' : 'collections'}`;

type Bar = { kind: 'saved'; itemId: string } | { kind: 'added'; id: string; name: string };

export interface Filing {
  /** Opens Add to collection for an item; `saved` says whether it is saved now. */
  pick: (itemId: string, saved: boolean) => void;
  /** Shows the "Saved" bar with Add to collection, after a save (FR-005). */
  saved: (itemId: string) => void;
  /** Takes the bar away (for example when the item is unsaved again). */
  clear: () => void;
  /** One of its bars is on screen. */
  showing: boolean;
  /** Learns which collections a saved item is in, when its menu opens, for the unsave message. */
  prefetch: (itemId: string) => void;
  /** The message after unsaving an item (counts the collections prefetch found). */
  unsavedText: (itemId: string) => string;
  /** The picker and the bar, for the screen to render. */
  layer: ReactNode;
}

export interface FilingOptions {
  /** Filing an unsaved item saved it: the screen shows it saved. */
  onSaved?: (itemId: string) => void;
  /** It left a collection by unticking. */
  onRemoved?: (itemId: string, collectionId: string) => void;
  /** It went into a collection. */
  onAdded?: (itemId: string, collectionId: string) => void;
}

/** Add to collection and the bars after saving and filing, shared by every screen with cards. */
export function useFiling(api: CollectionsApi, options: FilingOptions = {}): Filing {
  const navigate = useNavigate();
  const [picker, setPicker] = useState<{ itemId: string; saved: boolean } | null>(null);
  const [bar, setBar] = useState<Bar | null>(null);
  /** Collections the item went into while the picker was open. */
  const added = useRef<{ id: string; name: string }[]>([]);
  const opts = useRef(options);
  opts.current = options;

  const pick = useCallback((itemId: string, saved: boolean) => {
    added.current = [];
    setBar(null);
    setPicker({ itemId, saved });
  }, []);
  const saved = useCallback((itemId: string) => setBar({ kind: 'saved', itemId }), []);
  const clear = useCallback(() => setBar(null), []);
  const members = useRef(new Map<string, number>());
  /** How many collections the item is known to be in (none known: 0). */
  const known = (itemId: string) => members.current.get(itemId) ?? 0;
  const prefetch = useCallback(
    (itemId: string) => {
      api.memberships(itemId).then(
        (ids) => members.current.set(itemId, ids.length),
        () => undefined,
      );
    },
    [api],
  );
  const unsaved = useCallback((itemId: string) => {
    const n = known(itemId);
    members.current.delete(itemId);
    return unsavedText(n);
  }, []);

  const close = () => {
    setPicker(null);
    const into = added.current;
    // Filed into exactly one collection: offer to open it.
    if (into.length === 1) setBar({ kind: 'added', ...(into[0] as { id: string; name: string }) });
  };

  const layer = (
    <>
      {picker ? (
        <CollectionPicker
          itemId={picker.itemId}
          saved={picker.saved}
          api={api}
          onSaved={(id) => opts.current.onSaved?.(id)}
          onAdded={(c) => {
            members.current.set(picker.itemId, known(picker.itemId) + 1);
            added.current = [...added.current.filter((a) => a.id !== c.id), c];
            opts.current.onAdded?.(picker.itemId, c.id);
          }}
          onRemoved={(collectionId) => {
            members.current.set(picker.itemId, Math.max(0, known(picker.itemId) - 1));
            added.current = added.current.filter((a) => a.id !== collectionId);
            opts.current.onRemoved?.(picker.itemId, collectionId);
          }}
          onClose={close}
        />
      ) : null}
      {bar && !picker ? (
        bar.kind === 'saved' ? (
          <SavedBar
            text="Saved"
            action="Add to collection"
            onAction={() => pick(bar.itemId, true)}
            onTimeout={clear}
            onDismiss={clear}
          />
        ) : (
          <SavedBar
            text={`Added to ${bar.name}`}
            action="Open"
            onAction={() => {
              setBar(null);
              navigate(collectionPath(bar.id));
            }}
            onTimeout={clear}
            onDismiss={clear}
          />
        )
      ) : null}
    </>
  );

  return {
    pick,
    saved,
    clear,
    showing: bar !== null && picker === null,
    prefetch,
    unsavedText: unsaved,
    layer,
  };
}
