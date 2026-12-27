import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { AdminApi, AdminOutlet, SharedCount } from '../../data/adminApi';
import { sharedLine } from './format';

/** The outlet's way to Shared links, with where it stands (spec 124 US3). */
export function SharedLinks({ api, outlet }: { api: AdminApi; outlet: AdminOutlet }) {
  const [counts, setCounts] = useState<SharedCount[]>([]);
  const { id, sharedLinks } = outlet;
  useEffect(() => {
    let live = true;
    if (sharedLinks === 'trial') {
      // The line works without the number, so a failure only leaves it out.
      api.sharedCounts(id).then(
        (c) => live && setCounts(c),
        () => undefined,
      );
    }
    return () => {
      live = false;
    };
  }, [api, id, sharedLinks]);
  return (
    <section className="nr-admin-section" aria-labelledby="nr-outlet-shared">
      <h3 className="nr-label nr-admin__rule" id="nr-outlet-shared">
        Shared links
      </h3>
      <Link to={`/admin/outlets/${id}/shared`} className="nr-admin-row">
        <span className="nr-admin-row__text">
          <span className="nr-admin-row__name">Stories people share</span>
          <span className="nr-admin-row__meta">{sharedLine(outlet, counts)}</span>
        </span>
        <span aria-hidden="true" className="nr-admin-row__chevron">
          ›
        </span>
      </Link>
    </section>
  );
}
