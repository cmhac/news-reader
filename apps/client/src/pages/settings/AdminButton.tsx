import { AdminIcon, Button, CountBadge } from '@news-reader/ui';
import { useNavigate } from 'react-router-dom';
import { useRequests } from '../../shell/useRequestCount';

/** Administrators' way into Admin, at the right of the Settings title (spec 133). */
export function AdminButton() {
  const navigate = useNavigate();
  const { count } = useRequests();
  return (
    <Button className="nr-settings__admin" onClick={() => navigate('/admin')}>
      <AdminIcon />
      Admin
      {count > 0 ? (
        <>
          {' '}
          <CountBadge count={count} announce />{' '}
          <span className="nr-sr-only">
            {count === 1 ? 'outlet request' : 'outlet requests'} waiting
          </span>
        </>
      ) : null}
    </Button>
  );
}
