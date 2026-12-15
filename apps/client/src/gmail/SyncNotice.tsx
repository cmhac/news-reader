import { Button } from '@news-reader/ui';
import { useState } from 'react';
import type { ConnectionState } from '../auth/useConnection';
import { SYNC_OFF, SYNC_ON } from '../auth/useConnection';
import { dismissOffer, offerDismissed, showFeedNotice } from './syncOffer';
import './syncNotice.css';

export const LABEL_NAME = 'News reader';

/**
 * Above the feed: the one-time offer to keep Gmail in sync for readers with a read-only grant,
 * or, after a trip to Google, one line saying how it ended (spec 040 FR-004 to FR-006).
 */
export function SyncNotice({ reader }: { reader: ConnectionState }) {
  const [dismissed, setDismissed] = useState(offerDismissed);
  const outcome = reader.syncOutcome ?? null;
  if (outcome !== null) {
    return (
      <p role={outcome === 'on' ? 'status' : 'alert'} className="nr-sync-note">
        {outcome === 'on' ? SYNC_ON : SYNC_OFF}
      </p>
    );
  }
  if (!reader.turnOnSync || !showFeedNotice(reader.connection, dismissed)) return null;
  const turnOn = reader.turnOnSync;
  return (
    <aside aria-label="Keep Gmail in sync" className="nr-sync">
      <svg aria-hidden="true" className="nr-sync__icon" viewBox="0 0 24 24" width="20" height="20">
        <rect x="3" y="5" width="18" height="14" rx="1" />
        <path d="M3 7l9 6 9-6" />
      </svg>
      <div className="nr-sync__body">
        <p className="nr-sync__title">Keep Gmail in sync</p>
        <p className="nr-sync__text">
          Label your newsletters “{LABEL_NAME}” in Gmail, and mark them read there as they arrive.
          They stay unread here until you read them. Google asks once.
        </p>
        <div>
          <Button variant="primary" onClick={turnOn}>
            Turn on
          </Button>
        </div>
      </div>
      <button
        type="button"
        className="nr-sync__close"
        aria-label="Not now"
        onClick={() => {
          dismissOffer();
          setDismissed(true);
        }}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </aside>
  );
}
