import { Button } from '@news-reader/ui';
import { useEffect, useRef } from 'react';

export interface ConfirmProps {
  title: string;
  body: string;
  confirm: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/** A bottom panel that asks before a change; Cancel takes focus so Enter alone does nothing. */
export function Confirm({ title, body, confirm, onConfirm, onCancel }: ConfirmProps) {
  const actions = useRef<HTMLDivElement>(null);
  useEffect(() => actions.current?.querySelector<HTMLButtonElement>('[data-cancel]')?.focus(), []);
  return (
    <>
      <button type="button" className="nr-backdrop" aria-label="Cancel" onClick={onCancel} />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="nr-confirm-title"
        aria-describedby="nr-confirm-body"
        className="nr-panel nr-panel--bottom"
        onKeyDown={(e) => {
          if (e.key === 'Escape') onCancel();
        }}
      >
        <h2 className="nr-panel__title" id="nr-confirm-title">
          {title}
        </h2>
        <p className="nr-text" id="nr-confirm-body">
          {body}
        </p>
        <div className="nr-actions" ref={actions}>
          <Button variant="primary" onClick={onConfirm}>
            {confirm}
          </Button>
          <Button data-cancel onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </div>
    </>
  );
}
