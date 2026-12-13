import { Button } from '@news-reader/ui';
import { useEffect, useRef } from 'react';

const plural = (noun: string, n: number): string => (n === 1 ? noun : `${noun}s`);

export interface ConfirmMarkAllProps {
  /** How many will be marked: newsletters only, never stories (spec 064). */
  count: number;
  /** "newsletter" in the whole feed, "item" in one newsletter's view. */
  noun: 'newsletter' | 'item';
  scope: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Asks before marking, naming the count; nothing is ever marked by scrolling. */
export function ConfirmMarkAll({ count, noun, scope, onConfirm, onCancel }: ConfirmMarkAllProps) {
  const actions = useRef<HTMLDivElement>(null);
  // Cancel takes focus, so Enter alone does not mark anything.
  useEffect(() => actions.current?.querySelector<HTMLButtonElement>('[data-cancel]')?.focus(), []);
  const title = `Mark ${count} ${plural(noun, count)} as read?`;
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
          {noun === 'item'
            ? `Everything in ${scope} up to now.`
            : 'Every unread newsletter up to now. News stories are left as they are.'}{' '}
          You can undo it straight after.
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
  noun = 'item',
  text,
  onUndo,
}: {
  /** Items marked. */
  count?: number;
  noun?: 'newsletter' | 'item';
  /** Other wording, such as "Hidden" after hiding an item (spec 043). */
  text?: string;
  onUndo: () => void;
}) {
  return (
    <div role="status" className="nr-undo">
      <span>{text ?? `${count} ${plural(noun, count)} marked read`}</span>
      <Button onClick={onUndo}>Undo</Button>
    </div>
  );
}
