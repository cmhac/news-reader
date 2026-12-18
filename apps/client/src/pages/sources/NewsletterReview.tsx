import { Button, ErrorState } from '@news-reader/ui';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { filterToSearch, type SourceCount } from '../../data/feedApi';
import type { Sender } from '../../data/sendersApi';
import { firstSeenLabel, senderName } from '../../senders/labels';
import { useSenders } from '../../senders/useSenders';
import { useWaiting } from '../../senders/useWaitingCount';
import { AFTER_SIGN_IN, type ReadyState } from '../../shell/AppContext';
import { type Origin } from '../../nav/origin';
import { SENDERS_PATH, WaitingRow } from '../Senders';
import { StopFollowing } from '../StopFollowing';
import { countClass } from './countClass';
import { FollowedRow } from './FollowedRow';

/** How many waiting senders show on Sources before "See all" (spec 092 FR-001). */
export const INLINE_WAITING = 3;

/** Passed to the feed so its back button returns to Sources (spec 088). */
const FROM_SOURCES: Origin = { from: '/sources', steps: 1 };

const byName = (a: Sender, b: Sender) =>
  senderName(a).localeCompare(senderName(b), 'en', { sensitivity: 'base' });

export interface NewsletterReviewProps {
  app: ReadyState;
  /** The feed's unread counts, keyed `sender:<id>`, for each newsletter's "N unread". */
  counts: SourceCount[];
  /** Touch screens swipe a row to stop following; others get the ⋯ menu (spec 084). */
  coarse: boolean;
  /** Called after an approved sender is rejected, so the counts load again. */
  onChanged: () => void;
}

/**
 * The Newsletters part of Sources (spec 092, option C): senders waiting for a decision first,
 * decided right here, then every approved newsletter with Stop following, then the way to the
 * full "Review newsletters" screen for rejected senders, search and Reject all.
 */
export function NewsletterReview({ app, counts, coarse, onChanged }: NewsletterReviewProps) {
  const navigate = useNavigate();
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
  const approved = useMemo(() => [...senders.groups.approved].sort(byName), [senders.groups]);
  const byKey = useMemo(() => new Map(counts.map((c) => [c.key, c])), [counts]);
  const account = app.reader.connection?.email ?? '';
  // The feed banner's Review opens /sources#review: bring the part into view once it has loaded.
  const { hash } = useLocation();
  const jumped = useRef(false);
  useEffect(() => {
    if (hash !== '#review' || senders.status !== 'ready' || jumped.current) return;
    jumped.current = true;
    const part = document.getElementById('review');
    part?.scrollIntoView({ block: 'start' });
    part?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
  }, [hash, senders.status]);

  const ready = senders.status === 'ready';
  const waiting = ready ? senders.groups.waiting : [];
  const rejected = senders.groups.rejected.length;
  const now = new Date();

  const meta = (s: Sender) => {
    if (senders.stored[s.id] === 0) return 'No newsletters yet';
    const row = byKey.get(`sender:${s.id}`);
    if (!row) return undefined;
    return (
      <span className={countClass(row.unread, 'newsletter')}>
        {row.unread === 0 ? 'No unread' : `${row.unread} unread`}
      </span>
    );
  };

  const reconnect = app.reader.connection?.needsReconnectSince ? (
    <div role="alert" className="nr-callout">
      <p className="nr-text">
        Google stopped the Gmail connection. Your decisions still save, but new mail will not arrive
        until you connect again.
      </p>
      <Button
        variant="primary"
        onClick={() => {
          sessionStorage.setItem(AFTER_SIGN_IN, '/sources#review');
          app.reader.connect();
        }}
      >
        Connect Gmail
      </Button>
    </div>
  ) : null;

  return (
    <>
      {reconnect}
      {waiting.length > 0 ? (
        <section aria-labelledby="nr-group-review" id="review" className="nr-review">
          <div className="nr-outlets-head">
            <h2 className="nr-label nr-label--newsletter" id="nr-group-review" tabIndex={-1}>
              Review newsletters
            </h2>
            <span className="nr-outlets-count nr-review__count">{waiting.length} waiting</span>
          </div>
          <ul className="nr-senders__list" aria-label="Waiting senders">
            {waiting.slice(0, INLINE_WAITING).map((s) => (
              <WaitingRow
                key={s.id}
                sender={s}
                text=""
                previews={app.senders.previews}
                account={account}
                seen={firstSeenLabel(s.first_seen_at, now)}
                approve={senders.approve}
                reject={senders.reject}
              />
            ))}
          </ul>
          {waiting.length > INLINE_WAITING ? (
            <Link to={SENDERS_PATH} className="nr-row nr-linkrow">
              <span className="nr-row__name">See all {waiting.length} waiting</span>
              <span aria-hidden="true">›</span>
            </Link>
          ) : null}
        </section>
      ) : null}
      <section aria-labelledby="nr-group-newsletter" id={waiting.length > 0 ? undefined : 'review'}>
        <div className="nr-outlets-head">
          <h2 className="nr-label nr-label--newsletter" id="nr-group-newsletter" tabIndex={-1}>
            Your newsletters
          </h2>
        </div>
        {senders.status === 'loading' ? (
          <div aria-busy="true" aria-label="Loading newsletters" role="status">
            <div className="nr-skeleton__bar" style={{ width: '60%' }} />
            <div className="nr-skeleton__bar" style={{ width: '85%' }} />
          </div>
        ) : senders.status === 'error' ? (
          <ErrorState
            tone="inline"
            title="Newsletters did not load."
            body={
              senders.offline
                ? 'You are offline. Try again when you are back online.'
                : 'The server did not answer. Try again soon.'
            }
            actions={<Button onClick={senders.retry}>Try again</Button>}
          />
        ) : (
          <>
            {approved.length === 0 ? (
              <p className="nr-text nr-review__empty">Newsletters you approve show up here.</p>
            ) : (
              approved.map((s) => (
                <FollowedRow
                  key={s.id}
                  name={senderName(s)}
                  kind="newsletter"
                  meta={meta(s)}
                  inactive={false}
                  coarse={coarse}
                  onOpen={() =>
                    navigate(`/feed${filterToSearch({ kind: 'sender', id: s.id })}`, {
                      state: FROM_SOURCES,
                    })
                  }
                  onStop={() => askStop(s)}
                />
              ))
            )}
            {app.reader.connection ? (
              // Spec 095: a sender the app missed can be found in Gmail and added.
              <Link to={`${SENDERS_PATH}?find=1`} className="nr-row nr-linkrow nr-missing">
                <span className="nr-missing__plus" aria-hidden="true">
                  +
                </span>
                <span className="nr-missing__text">
                  <span className="nr-row__name">Missing a newsletter?</span>
                  <span className="nr-missing__sub">Find it in your Gmail and add it</span>
                </span>
                <span aria-hidden="true">›</span>
              </Link>
            ) : null}
            {rejected > 0 ? (
              <Link
                to={`${SENDERS_PATH}?group=rejected`}
                className="nr-row nr-linkrow nr-review__more"
              >
                <span className="nr-row__name">Rejected senders · {rejected}</span>
                <span aria-hidden="true">›</span>
              </Link>
            ) : waiting.length === 0 ? (
              <Link to={SENDERS_PATH} className="nr-row nr-linkrow nr-review__more">
                <span className="nr-row__name">Review newsletters</span>
                <span aria-hidden="true">›</span>
              </Link>
            ) : null}
          </>
        )}
      </section>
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
      {senders.message ? (
        <div role={senders.message.error ? 'alert' : 'status'} className="nr-undo">
          <span>{senders.message.text}</span>
          {senders.message.undo ? <Button onClick={senders.message.undo}>Undo</Button> : null}
        </div>
      ) : null}
    </>
  );
}
