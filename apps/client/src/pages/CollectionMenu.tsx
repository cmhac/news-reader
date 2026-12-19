import { Button, DeleteIcon, PlusIcon, RenameIcon } from '@news-reader/ui';
import { useEffect, useId, useRef } from 'react';

export interface CollectionMenuProps {
  name: string;
  onAddSaved: () => void;
  onRename: () => void;
  onDelete: () => void;
  onClose: () => void;
}

/** A named collection's ⋯ sheet (spec 110 FR-008, FR-010): Add saved items, Rename, Delete. */
export function CollectionMenu({
  name,
  onAddSaved,
  onRename,
  onDelete,
  onClose,
}: CollectionMenuProps) {
  const id = useId();
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => first.current?.focus(), []);
  const act = (fn: () => void) => () => {
    onClose();
    fn();
  };
  return (
    <>
      <button type="button" className="nr-backdrop" aria-label="Close the menu" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        className="nr-panel nr-panel--bottom"
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose();
        }}
      >
        <h2 className="nr-panel__title" id={`${id}-title`}>
          {name}
        </h2>
        <button ref={first} type="button" className="nr-row nr-row--icon" onClick={act(onAddSaved)}>
          <PlusIcon />
          Add saved items
        </button>
        <button type="button" className="nr-row nr-row--icon" onClick={act(onRename)}>
          <RenameIcon />
          Rename
        </button>
        <button type="button" className="nr-row nr-row--icon" onClick={act(onDelete)}>
          <DeleteIcon />
          Delete collection
        </button>
      </div>
    </>
  );
}

/** What deleting keeps: every item stays saved in All. */
export const deleteText = (count: number) =>
  count === 0
    ? 'The collection goes away. Nothing is unsaved.'
    : count === 1
      ? 'The collection goes away. Its 1 item stays saved in All.'
      : `The collection goes away. Its ${count} items stay saved in All.`;

export interface DeleteCollectionProps {
  name: string;
  count: number;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Asks before deleting a collection; its items stay saved (FR-008). Cancel takes focus. */
export function DeleteCollection({
  name,
  count,
  busy = false,
  onConfirm,
  onCancel,
}: DeleteCollectionProps) {
  const id = useId();
  const actions = useRef<HTMLDivElement>(null);
  useEffect(() => actions.current?.querySelector<HTMLButtonElement>('[data-cancel]')?.focus(), []);
  return (
    <>
      <button type="button" className="nr-backdrop" aria-label="Cancel" onClick={onCancel} />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-body`}
        className="nr-panel nr-panel--bottom"
        onKeyDown={(e) => {
          if (e.key === 'Escape') onCancel();
        }}
      >
        <h2 className="nr-panel__title" id={`${id}-title`}>
          Delete {name}?
        </h2>
        <p className="nr-text" id={`${id}-body`}>
          {deleteText(count)}
        </p>
        <div className="nr-actions" ref={actions}>
          <Button variant="primary" onClick={onConfirm} disabled={busy}>
            Delete collection
          </Button>
          <Button data-cancel onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
        </div>
      </div>
    </>
  );
}
