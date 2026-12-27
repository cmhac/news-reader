import { Button } from '@news-reader/ui';
import { useState } from 'react';
import type { SourceCount } from '../../data/feedApi';
import type { Sender } from '../../data/sendersApi';
import { senderName } from '../../senders/labels';
import { useSenders } from '../../senders/useSenders';
import { useWaiting } from '../../senders/useWaitingCount';
import { AFTER_SIGN_IN, type ReadyState } from '../../shell/AppContext';
import { StopFollowing } from '../StopFollowing';
import { SourceList } from './SourceList';
import type { SourceRow } from './sourceList';
import { PopupBar } from '../PopupBar';

export interface NewsletterSourcesProps {
  app: ReadyState;
  /** The feed's unread counts, keyed `sender:<id>`. */
  counts: SourceCount[];
  /** Senders waiting, as the app shell counts them, until the list here has loaded. */
  waiting: number;
  outletRows: SourceRow[];
  coarse: boolean;
  outletsFailed: boolean;
  retryOutlets: () => void;
  onStopOutlet: (row: SourceRow) => void;
  /** Called after an approved sender is rejected, so the counts load again. */
  onChanged: () => void;
}

/** The Sources list with the reader's approved newsletters and the way to decide about senders. */
export function NewsletterSources({
  app,
  counts,
  waiting,
  outletRows,
  onStopOutlet,
  onChanged,
  ...list
}: NewsletterSourcesProps) {
  const waitingCount = useWaiting();
  const senders = useSenders(app.senders, {
    onWaitingChange: waitingCount.set,
    onSenderRejected: onChanged,
  });
  const [stopAsk, setStopAsk] = useState<Sender | null>(null);
  // Spec 100: how many of the sender's newsletters the reader saved, which stay.
  const [stopSaved, setStopSaved] = useState(0);
  const askStop = (sender: Sender) => {
    setStopAsk(sender);
    setStopSaved(0);
    app.feed.savedCount(sender.id).then(
      (n) => setStopSaved(n),
      () => undefined,
    );
  };
  const byKey = new Map(counts.map((c) => [c.key, c]));
  const approved = senders.status === 'ready' ? senders.groups.approved : [];
  const rows: SourceRow[] = approved.map((s) => ({
    key: `sender:${s.id}`,
    id: s.id,
    kind: 'newsletter',
    name: senderName(s),
    unread: byKey.get(`sender:${s.id}`)?.unread,
    note: senders.stored[s.id] === 0 ? 'No newsletters yet' : undefined,
  }));
  const { connection } = app.reader;

  return (
    <>
      <SourceList
        {...list}
        rows={[...outletRows, ...rows]}
        waiting={senders.status === 'ready' ? senders.groups.waiting.length : waiting}
        senders={{
          state: senders.status,
          offline: senders.offline,
          retry: senders.retry,
          rejected: senders.groups.rejected.length,
          connected: connection !== null,
        }}
        onStop={(row) => {
          if (row.kind === 'news') return onStopOutlet(row);
          // Every newsletter row is made from an approved sender.
          askStop(approved.find((s) => s.id === row.id) as Sender);
        }}
        notice={
          connection?.needsReconnectSince ? (
            <div role="alert" className="nr-callout">
              <p className="nr-text">Reconnect Gmail to get new newsletters</p>
              <Button
                variant="primary"
                onClick={() => {
                  sessionStorage.setItem(AFTER_SIGN_IN, '/sources');
                  app.reader.connect();
                }}
              >
                Connect Gmail
              </Button>
            </div>
          ) : null
        }
      />
      {stopAsk ? (
        <StopFollowing
          name={senderName(stopAsk)}
          savedCount={stopSaved}
          onConfirm={() => {
            senders.reject(stopAsk.id);
            setStopAsk(null);
          }}
          onCancel={() => setStopAsk(null)}
        />
      ) : null}
      {/* Rejecting an approved sender deletes its mail, so there is no Undo here. */}
      {senders.message ? (
        <PopupBar
          text={senders.message.text}
          error={senders.message.error}
          onDismiss={senders.dismissMessage}
        />
      ) : null}
    </>
  );
}
