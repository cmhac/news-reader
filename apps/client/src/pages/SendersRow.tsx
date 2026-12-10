import { CountBadge } from '@news-reader/ui';
import { Link } from 'react-router-dom';
import { useWaiting } from '../senders/useWaitingCount';
import { SENDERS_PATH } from './Senders';

/** First row of the Newsletters section of Sources: opens the senders screen with the waiting count. */
export function SendersRow() {
  const { count } = useWaiting();
  return (
    <Link to={SENDERS_PATH} className="nr-row nr-linkrow">
      <span className="nr-row__name">Newsletter senders</span>
      {count > 0 ? (
        <>
          {' '}
          <CountBadge count={count} announce /> <span className="nr-count">waiting</span>
        </>
      ) : null}
      <span aria-hidden="true">›</span>
    </Link>
  );
}
