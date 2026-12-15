import { Button } from '@news-reader/ui';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { AdminOutlet, OutletDraft } from '../../data/adminApi';
import type { ReadyState } from '../../shell/AppContext';
import { saying, type AdminStore } from '../Admin';
import { FeedSkeleton } from '../FeedStates';
import { Failed } from './Failed';

function Form({ app, store, outlet }: { app: ReadyState; store: AdminStore; outlet: AdminOutlet }) {
  const navigate = useNavigate();
  const [draft, setDraft] = useState<OutletDraft>({
    slug: outlet.slug,
    name: outlet.name,
    domain: outlet.domain,
    homepage: outlet.homepage,
    paywalled: outlet.paywalled,
  });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const back = `/admin/outlets/${outlet.id}`;

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setProblem(null);
    try {
      await app.adminApi.saveOutlet(outlet.id, draft);
      await store.loadCatalogue();
      navigate(back, saying(`${draft.name.trim()} is saved.`));
    } catch (error) {
      setProblem((error as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const field = (key: 'name' | 'domain' | 'homepage', label: string) => (
    <>
      <label className="nr-field" htmlFor={`nr-edit-${key}`}>
        {label}
      </label>
      <input
        id={`nr-edit-${key}`}
        className="nr-input"
        value={draft[key]}
        onChange={(e) => {
          const value = e.target.value;
          setDraft((d) => ({ ...d, [key]: value }));
        }}
      />
    </>
  );

  return (
    <form className="nr-admin-form" onSubmit={(e) => void save(e)}>
      <Link to={back} className="nr-back">
        ‹ {outlet.name}
      </Link>
      <h2 className="nr-page__title">Edit outlet</h2>
      {field('name', 'Outlet name')}
      <p className="nr-field">Short name</p>
      <p className="nr-text">{outlet.slug} (can’t change)</p>
      {field('domain', 'Web domain')}
      {field('homepage', 'Homepage')}
      <fieldset className="nr-admin-radios">
        <legend className="nr-field">Paywall</legend>
        {[true, false].map((value) => (
          <label key={String(value)} className="nr-admin-radio">
            <input
              type="radio"
              name="nr-edit-paywall"
              checked={draft.paywalled === value}
              onChange={() => setDraft((d) => ({ ...d, paywalled: value }))}
            />
            {value ? 'Yes' : 'No'}
          </label>
        ))}
      </fieldset>
      {problem ? (
        <p role="alert" className="nr-message">
          {problem}
        </p>
      ) : null}
      <div className="nr-actions nr-admin__more">
        <Button type="submit" variant="primary" disabled={busy}>
          {busy ? 'Saving…' : 'Save'}
        </Button>
        <Button disabled={busy} onClick={() => navigate(back)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

/** Edits an outlet's name, domain, homepage and paywall; the short name stays (FR-017). */
export function EditOutlet({ app, store, id }: { app: ReadyState; store: AdminStore; id: string }) {
  if (store.outlets === null) return <FeedSkeleton />;
  if (store.outlets === 'error') {
    return <Failed what="this outlet" onRetry={() => void store.loadCatalogue()} />;
  }
  const outlet = store.outlets.find((o) => o.id === id);
  if (!outlet) {
    return (
      <>
        <Link to="/admin/outlets" className="nr-back">
          ‹ Outlets
        </Link>
        <p className="nr-text">That outlet is no longer listed.</p>
      </>
    );
  }
  return <Form app={app} store={store} outlet={outlet} />;
}
