import { Button } from '@news-reader/ui';
import { useEffect, useRef } from 'react';
import type { Account } from '../../data/catalogueApi';

export interface RemoveAccountProps {
  account: Account;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Asks before removing an account, and says its items stay. */
export function RemoveAccount({ account, busy, onConfirm, onCancel }: RemoveAccountProps) {
  const actions = useRef<HTMLDivElement>(null);
  // Cancel takes focus, so Enter alone removes nothing.
  useEffect(() => actions.current?.querySelector<HTMLButtonElement>('[data-cancel]')?.focus(), []);
  const items = account.itemCount === 1 ? 'item' : 'items';
  return (
    <>
      <button type="button" className="nr-backdrop" aria-label="Cancel" onClick={onCancel} />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="nr-remove-title"
        aria-describedby="nr-remove-body"
        className="nr-panel nr-panel--bottom"
        onKeyDown={(e) => {
          if (e.key === 'Escape') onCancel();
        }}
      >
        <h2 className="nr-panel__title" id="nr-remove-title">
          Remove this account?
        </h2>
        <p className="nr-text" id="nr-remove-body">
          @{account.handle} will no longer be read. The {account.itemCount} {items}{' '}
          {account.sourceName} has stay in every feed.
        </p>
        <div className="nr-actions" ref={actions}>
          <Button variant="primary" disabled={busy} onClick={onConfirm}>
            {busy ? 'Removing…' : 'Remove account'}
          </Button>
          <Button data-cancel onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </div>
    </>
  );
}
