import { Button } from '@news-reader/ui';
import { useEffect, useRef } from 'react';

export interface StopFollowingProps {
  /** The newsletter's name, as the reader sees it. */
  name: string;
  /** True while the change is being saved; both buttons wait. */
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const stoppedText = (name: string) => `Stopped following ${name}.`;
export const NOT_SAVED = 'That change was not saved. Try again.';

/**
 * Asks before stopping a newsletter (spec 057): its saved issues are deleted at once, the senders
 * page's rule for a rejected sender. Cancel takes focus, so Enter alone changes nothing.
 */
export function StopFollowing({ name, busy = false, onConfirm, onCancel }: StopFollowingProps) {
  const cancel = useRef<HTMLDivElement>(null);
  useEffect(() => cancel.current?.querySelector<HTMLButtonElement>('[data-cancel]')?.focus(), []);
  return (
    <>
      <button type="button" className="nr-backdrop" aria-label="Cancel" onClick={onCancel} />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="nr-stop-title"
        aria-describedby="nr-stop-body"
        className="nr-panel nr-panel--bottom"
        onKeyDown={(e) => {
          if (e.key === 'Escape') onCancel();
        }}
      >
        <h2 className="nr-panel__title" id="nr-stop-title">
          Stop following {name}?
        </h2>
        <p className="nr-text" id="nr-stop-body">
          Its saved newsletters will be removed from News reader, and new ones will not be saved.
          Your Gmail is not changed. You can follow it again from Review newsletters on Sources.
        </p>
        <div className="nr-actions" ref={cancel}>
          <Button data-cancel onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
          <Button variant="primary" onClick={onConfirm} disabled={busy}>
            Stop following
          </Button>
        </div>
      </div>
    </>
  );
}
