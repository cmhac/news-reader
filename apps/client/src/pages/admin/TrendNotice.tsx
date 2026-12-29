import { Link } from 'react-router-dom';
import type { TrendOutage } from '../../data/adminApi';
import { when } from '../sources/when';

/** Said above Outlets and Runs while trending stories don't work (spec 141 FR-021). */
export function TrendNotice({ outage, now }: { outage: TrendOutage | null; now: Date }) {
  if (!outage) return null;
  return (
    <div className="nr-callout nr-admin-callout nr-admin-trends">
      <p className="nr-admin-callout__text">
        Trending stories stopped working · {when(outage.since, now)}
      </p>
      <p className="nr-admin-callout__text">{outage.error}</p>
      {outage.errorId ? (
        <Link className="nr-admin-trends__link" to={`/admin/errors/${outage.errorId}`}>
          See the error
        </Link>
      ) : null}
    </div>
  );
}
