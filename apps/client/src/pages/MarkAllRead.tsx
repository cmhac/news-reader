import { Button } from '@news-reader/ui';
import { useEffect, useRef } from 'react';

export interface ConfirmMarkAllProps {
  /** How many items, named only in a newsletter's view; null when stories are included (spec 059). */
  count: number | null;
  scope: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Asks before marking, naming the count; nothing is ever marked by scrolling. */
export function ConfirmMarkAll({ count, scope, onConfirm, onCancel }: ConfirmMarkAllProps) {
  const actions = useRef<HTMLDivElement>(null);
  // Cancel takes focus, so Enter alone does not mark anything.
  useEffect(() => actions.current?.querySelector<HTMLButtonElement>('[data-cancel]')?.focus(), []);
  const noun = count === 1 ? 'item' : 'items';
  const title = count === null ? 'Mark everything as read?' : `Mark ${count} ${noun} as read?`;
  return (
    <>
      <button type="button" className="nr-backdrop" aria-label="Cancel" onClick={onCancel} />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="nr-markall-title"
        aria-describedby="nr-markall-body"
        className="nr-panel nr-panel--bottom"
        onKeyDown={(e) => {
          if (e.key === 'Escape') onCancel();
        }}
      >
        <h2 className="nr-panel__title" id="nr-markall-title">
          {title}
        </h2>
        <p className="nr-text" id="nr-markall-body">
          Everything in {scope} up to now. You can undo it straight after.
        </p>
        <div className="nr-actions" ref={actions}>
          <Button variant="primary" onClick={onConfirm}>
            {count === null ? 'Mark all read' : `Mark ${count} read`}
          </Button>
          <Button data-cancel onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </div>
    </>
  );
}

export function UndoBar({
  count = 0,
  text,
  onUndo,
}: {
  /** Items marked; null names no number (stories included, spec 059). */
  count?: number | null;
  /** Other wording, such as "Hidden" after hiding an item (spec 043). */
  text?: string;
  onUndo: () => void;
}) {
  return (
    <div role="status" className="nr-undo">
      <span>
        {text ??
          (count === null
            ? 'Marked read'
            : `${count} ${count === 1 ? 'item' : 'items'} marked read`)}
      </span>
      <Button onClick={onUndo}>Undo</Button>
    </div>
  );
}
