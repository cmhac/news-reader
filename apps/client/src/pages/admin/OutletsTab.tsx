import { Link } from 'react-router-dom';
import type { AdminAccount, AdminOutlet } from '../../data/adminApi';
import type { AdminStore } from '../Admin';
import { FeedSkeleton } from '../FeedStates';
import { Failed } from './Failed';
import { attention, outletLine, sharedLate } from './format';
import { TrendNotice } from './TrendNotice';

function OutletLink({
  outlet,
  accounts,
  open,
  now,
}: {
  outlet: AdminOutlet;
  accounts: AdminAccount[];
  open: boolean;
  now: Date;
}) {
  const problem = attention(outlet, accounts);
  return (
    <Link
      to={`/admin/outlets/${outlet.id}`}
      className="nr-admin-row"
      aria-current={open ? 'true' : undefined}
    >
      <span className="nr-admin-row__text">
        <span className="nr-admin-row__name">{outlet.name}</span>
        <span className="nr-admin-row__meta">{outletLine(outlet, accounts, now)}</span>
        {problem ? (
          <span className="nr-admin-flag">
            <span aria-hidden="true">⚠ </span>
            {problem}
          </span>
        ) : null}
        {!outlet.active ? <span className="nr-admin-flag nr-admin-flag--plain">Paused</span> : null}
      </span>
      <span aria-hidden="true" className="nr-admin-row__chevron">
        ›
      </span>
    </Link>
  );
}

/** Every outlet; the ones that need a look come first under their own heading (FR-012). */
export function OutletsTab({
  store,
  openId,
  now = new Date(),
}: {
  store: AdminStore;
  openId: string | null;
  now?: Date;
}) {
  const { outlets, accounts, sharedReading, trendOutage } = store;
  const late = sharedLate(sharedReading, now);
  if (outlets === null) return <FeedSkeleton />;
  if (outlets === 'error') {
    return <Failed what="outlets" onRetry={() => void store.loadCatalogue()} />;
  }
  const of = (o: AdminOutlet) => accounts.filter((a) => a.sourceId === o.id);
  const needs = outlets.filter((o) => attention(o, of(o)) !== null);
  const row = (o: AdminOutlet) => (
    <OutletLink key={o.id} outlet={o} accounts={of(o)} open={o.id === openId} now={now} />
  );
  return (
    <>
      {late ? (
        <p className="nr-callout nr-admin-callout">
          {late} <Link to="/admin/runs">See runs</Link>
        </p>
      ) : null}
      <TrendNotice outage={trendOutage} now={now} />
      {outlets.length === 0 ? <p className="nr-text">No outlets yet</p> : null}
      {needs.length > 0 ? (
        <section aria-labelledby="nr-admin-needs">
          <h2 className="nr-label nr-admin__rule" id="nr-admin-needs">
            Needs attention · {needs.length}
          </h2>
          {needs.map(row)}
        </section>
      ) : null}
      {outlets.length > 0 ? (
        <section aria-labelledby="nr-admin-all">
          <h2 className="nr-label nr-admin__rule" id="nr-admin-all">
            All outlets · {outlets.length}
          </h2>
          {outlets.filter((o) => !needs.includes(o)).map(row)}
        </section>
      ) : null}
    </>
  );
}
