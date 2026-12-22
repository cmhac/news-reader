import { Button } from '@news-reader/ui';
import { useEffect, useRef } from 'react';

export interface UnsaveKeptProps {
  /** The newsletter's sender, as the reader sees it. */
  name: string;
  /** True while the change is being saved; both buttons wait. */
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Asks before unsaving a newsletter kept after the reader stopped following its sender (spec 100):
 * nothing else keeps it, so it is deleted. Cancel takes focus, so Enter alone changes nothing.
 */
export function UnsaveKept({ name, busy = false, onConfirm, onCancel }: UnsaveKeptProps) {
  const actions = useRef<HTMLDivElement>(null);
  useEffect(() => actions.current?.querySelector<HTMLButtonElement>('[data-cancel]')?.focus(), []);
  return (
    <>
      <button type="button" className="nr-backdrop" aria-label="Cancel" onClick={onCancel} />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="nr-unsave-title"
        aria-describedby="nr-unsave-body"
        className="nr-panel nr-panel--bottom"
        onKeyDown={(e) => {
          if (e.key === 'Escape') onCancel();
        }}
      >
        <h2 className="nr-panel__title" id="nr-unsave-title">
          Delete this newsletter?
        </h2>
        <p className="nr-text" id="nr-unsave-body">
          You no longer follow {name}, so unsaving this newsletter deletes it
        </p>
        <div className="nr-actions" ref={actions}>
          <Button data-cancel onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
          <Button variant="primary" onClick={onConfirm} disabled={busy}>
            Unsave
          </Button>
        </div>
      </div>
    </>
  );
}
