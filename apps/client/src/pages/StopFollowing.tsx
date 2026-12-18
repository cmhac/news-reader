import { BookmarkIcon, Button } from '@news-reader/ui';
import { useEffect, useRef } from 'react';

export interface StopFollowingProps {
  /** The newsletter's name, as the reader sees it. */
  name: string;
  /** True while the change is being saved; both buttons wait. */
  busy?: boolean;
  /** How many of its newsletters the reader saved: they stay on Saved (spec 100). */
  savedCount?: number;
  onConfirm: () => void;
  onCancel: () => void;
}

export const stoppedText = (name: string) => `Stopped following ${name}.`;
export const NOT_SAVED = 'That change was not saved. Try again.';

/** The line that says saved newsletters stay (spec 100). */
export const keptText = (count: number) =>
  count === 1
    ? 'The newsletter you saved stays on your Saved page.'
    : `The ${count} newsletters you saved stay on your Saved page.`;

/**
 * Asks before stopping a newsletter (spec 057): its stored issues are deleted at once, the senders
 * page's rule for a rejected sender, except those the reader saved (spec 100). Cancel takes focus,
 * so Enter alone changes nothing.
 */
export function StopFollowing({
  name,
  busy = false,
  savedCount = 0,
  onConfirm,
  onCancel,
}: StopFollowingProps) {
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
          Its other newsletters will be removed from News reader, and new ones will not be stored.
          Your Gmail is not changed. You can follow it again from Review newsletters on Sources.
        </p>
        {savedCount > 0 ? (
          <p className="nr-text nr-stop__kept">
            <BookmarkIcon />
            <span>{keptText(savedCount)}</span>
          </p>
        ) : null}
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
