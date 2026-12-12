import { Button, CloseIcon, MailIcon } from '@news-reader/ui';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { closeBanner, closedCount, forgetClosed, showBanner } from './bannerDismiss';
import { useWaiting } from './useWaitingCount';
import './sendersBanner.css';

/**
 * Above the feed (and above the Gmail sync offer): new newsletter senders wait for review
 * (spec 043, #65). Close hides it on this device until more senders wait.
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
    <aside aria-label="Newsletter senders to review" className="nr-senders-banner">
      <MailIcon />
      <p className="nr-senders-banner__text">
        {count} new newsletter {count === 1 ? 'sender' : 'senders'} to review
      </p>
      <Button onClick={() => navigate('/sources/senders')}>Review</Button>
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
