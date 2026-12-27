import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { AdminOutlet } from '../../data/adminApi';
import type { AdminStore } from '../Admin';
import { FeedSkeleton } from '../FeedStates';
import { Failed } from './Failed';

/** A screen about one outlet, once the outlets have loaded and while it is still listed. */
export function OutletPage({
  store,
  id,
  children,
}: {
  store: AdminStore;
  id: string;
  children: (outlet: AdminOutlet) => ReactNode;
}) {
  if (store.outlets === null) return <FeedSkeleton />;
  if (store.outlets === 'error') {
    return <Failed what="this outlet" onRetry={() => void store.loadCatalogue()} />;
  }
  const outlet = store.outlets.find((o) => o.id === id);
  if (outlet) return children(outlet);
  return (
    <>
      <Link to="/admin/outlets" className="nr-back">
        ‹ Outlets
      </Link>
      <p className="nr-text">That outlet is no longer listed</p>
    </>
  );
}
