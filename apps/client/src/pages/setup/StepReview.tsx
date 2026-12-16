import { Button } from '@news-reader/ui';
import { useEffect, useRef, useState } from 'react';
import type { Connection } from '../../auth/google';
import type { NewsletterApi } from '../../data/sendersApi';
import type { FirstPassProgress } from '../../gmail/firstPass/runFirstPass';
import { firstSeenLabel } from '../../senders/labels';
import { useSenders } from '../../senders/useSenders';
import { WaitingRow } from '../Senders';
import { progressText } from './progressText';

/** Seconds since the pass started running here, for the bar; stops at the minute. */
export function useElapsed(running: boolean, limit = 60): number {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!running) return undefined;
    const start = Date.now();
    const timer = setInterval(
      () => setSeconds(Math.min(limit, Math.floor((Date.now() - start) / 1000))),
      1000,
    );
    return () => clearInterval(timer);
  }, [running, limit]);
  return seconds;
}

const CheckIcon = () => (
  <svg
    className="nr-icon"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    aria-hidden="true"
  >
    <path d="M5 12l5 5 9-10" />
  </svg>
);
const SpinIcon = () => (
  <svg
    className="nr-icon"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    aria-hidden="true"
  >
    <path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5" />
  </svg>
);

function Progress({ progress }: { progress: FirstPassProgress }) {
  const running = progress.status === 'running';
  const elapsed = useElapsed(running);
  const text = progressText(progress);
  if (progress.status === 'failed') {
    return (
      <div role="status" className="nr-setup__notice">
        <p className="nr-setup__noticetitle">{text.title}</p>
        <p className="nr-setup__pointtext">{text.detail}</p>
      </div>
    );
  }
  return (
    <div role="status" className="nr-setup__progress">
      <p className="nr-setup__progresstitle">
        {running ? <SpinIcon /> : <CheckIcon />}
        {text.title}
      </p>
      <progress
        className="nr-setup__bar"
        max={60}
        value={running ? elapsed : 60}
        aria-label="Gmail check"
      />
      {text.detail ? <p className="nr-setup__progressdetail">{text.detail}</p> : null}
    </div>
  );
}

/**
 * Step 4: the waiting senders, filling while the first pass runs, with the review screen's own
 * rows and previews (spec 062 FR-010, FR-011). Undecided senders stay waiting after Finish.
 */
export function StepReview({
  api,
  connection,
  progress,
}: {
  api: NewsletterApi;
  connection: Connection | null;
  progress: FirstPassProgress | null;
}) {
  const senders = useSenders(api);
  const found = progress?.senders ?? 0;
  const retry = useRef(senders.retry);
  retry.current = senders.retry;
  // New senders are saved as they are found: read the list again each time one is.
  useEffect(() => {
    if (found > 0) retry.current();
  }, [found]);
  const waiting = senders.groups.waiting;
  const now = new Date();
  return (
    <>
      <h1 className="nr-setup__title">Review your newsletters</h1>
      {connection ? (
        <>
          <p className="nr-setup__dek">
            Approve the ones you want in your feed. Rejecting one deletes what the app kept from it.
          </p>
          {progress ? <Progress progress={progress} /> : null}
          {senders.message ? (
            <div role={senders.message.error ? 'alert' : 'status'} className="nr-undo">
              <span>{senders.message.text}</span>
              {senders.message.undo ? <Button onClick={senders.message.undo}>Undo</Button> : null}
            </div>
          ) : null}
          {waiting.length > 0 ? (
            <ul className="nr-senders__list" aria-label="Waiting senders">
              {waiting.map((s) => (
                <WaitingRow
                  key={s.id}
                  sender={s}
                  text=""
                  previews={api.previews}
                  account={connection.email}
                  seen={firstSeenLabel(s.first_seen_at, now)}
                  approve={senders.approve}
                  reject={senders.reject}
                />
              ))}
            </ul>
          ) : senders.status === 'loading' ? (
            <div className="nr-skeleton__bar" aria-busy="true" aria-label="Loading senders" />
          ) : (
            <p className="nr-text">
              {progress?.status === 'running'
                ? 'Senders show up here as they are found.'
                : 'No senders are waiting. New ones show up under Review newsletters in Sources.'}
            </p>
          )}
        </>
      ) : (
        <p className="nr-setup__dek">
          Gmail isn’t connected, so there is nothing to review yet. Connect it any time in Settings;
          its newsletters then wait for you under Review newsletters in Sources.
        </p>
      )}
    </>
  );
}
