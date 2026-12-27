import { Button, CloseIcon, MailIcon } from '@news-reader/ui';
import { SENDERS_PATH } from '../pages/Senders';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { closeBanner, closedCount, forgetClosed, showBanner } from './bannerDismiss';
import { useWaiting } from './useWaitingCount';
import './sendersBanner.css';

/**
 * Above the feed (and above the Gmail sync offer): new newsletter senders wait for review
 * (spec 043, #65). Review opens Sources at its review part (spec 092). Close hides it on this device until more senders wait.
 */
export function SendersBanner({ connected }: { connected: boolean }) {
  const { count, known = false } = useWaiting();
  const navigate = useNavigate();
  const [closedAt, setClosedAt] = useState(closedCount);
  useEffect(() => {
    if (known && count === 0 && closedAt > 0) {
      forgetClosed();
      setClosedAt(0);
    }
  }, [known, count, closedAt]);
  if (!showBanner(connected, count, closedAt)) return null;
  return (
    <aside aria-label="Newsletters to review" className="nr-senders-banner">
      <MailIcon />
      <p className="nr-senders-banner__text">
        {count} {count === 1 ? 'newsletter' : 'newsletters'} to review
      </p>
      <Button onClick={() => navigate(SENDERS_PATH, { state: { from: '/feed', steps: 1 } })}>
        Review
      </Button>
      <button
        type="button"
        className="nr-senders-banner__close"
        aria-label="Close"
        onClick={() => {
          closeBanner(count);
          setClosedAt(count);
        }}
      >
        <CloseIcon />
      </button>
    </aside>
  );
}
