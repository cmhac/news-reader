import { Button } from '@news-reader/ui';
import { useEffect, useRef } from 'react';

export interface ConfirmMarkAllProps {
  count: number;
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
          Mark {count} {noun} as read?
        </h2>
        <p className="nr-text" id="nr-markall-body">
          Everything in {scope} up to now. You can undo it straight after.
        </p>
        <div className="nr-actions" ref={actions}>
          <Button variant="primary" onClick={onConfirm}>
            Mark {count} read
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
  count?: number;
  /** Other wording, such as "Hidden" after hiding an item (spec 043). */
  text?: string;
  onUndo: () => void;
}) {
  return (
    <div role="status" className="nr-undo">
      <span>{text ?? `${count} ${count === 1 ? 'item' : 'items'} marked read`}</span>
      <Button onClick={onUndo}>Undo</Button>
    </div>
  );
}
