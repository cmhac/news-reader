import { Button } from '@news-reader/ui';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { AdminOutlet } from '../../data/adminApi';
import type { ReadyState } from '../../shell/AppContext';
import { saying, type AdminStore } from '../Admin';
import { OutletPage } from './OutletPage';

function Form({ app, store, outlet }: { app: ReadyState; store: AdminStore; outlet: AdminOutlet }) {
  const navigate = useNavigate();
  const [address, setAddress] = useState('');
  const [belongs, setBelongs] = useState(true);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const back = `/admin/outlets/${outlet.id}`;

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setProblem(null);
    try {
      await app.adminApi.addDomain(outlet.id, address, belongs, false);
      await store.loadCatalogue();
      navigate(back, saying(belongs ? 'Domain added' : 'Domain left out'));
    } catch (error) {
      setProblem((error as Error).message);
      setBusy(false);
    }
  };

  return (
    <form className="nr-admin-form" onSubmit={(e) => void save(e)}>
      <Link to={back} className="nr-back">
        ‹ {outlet.name}
      </Link>
      <h2 className="nr-page__title">Add domain</h2>
      <label className="nr-field" htmlFor="nr-domain">
        Domain or section
      </label>
      <input
        id="nr-domain"
        className="nr-input"
        value={address}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        inputMode="url"
        aria-describedby="nr-domain-hint"
        onChange={(e) => setAddress(e.target.value)}
      />
      <p className="nr-field__hint" id="nr-domain-hint">
        Like hcn.org or nytimes.com/athletic
      </p>
      <fieldset className="nr-admin-radios">
        <legend className="nr-field">Stories there</legend>
        {[true, false].map((value) => (
          <label key={String(value)} className="nr-admin-radio">
            <input
              type="radio"
              name="nr-domain-belongs"
              checked={belongs === value}
              onChange={() => setBelongs(value)}
            />
            {value ? `Belong to ${outlet.name}` : 'Leave out'}
          </label>
        ))}
      </fieldset>
      {problem ? (
        <p role="alert" className="nr-message">
          {problem}
        </p>
      ) : null}
      <div className="nr-actions nr-admin__more">
        <Button type="submit" variant="primary" disabled={busy || address.trim() === ''}>
          {busy ? 'Adding…' : 'Add domain'}
        </Button>
        <Button disabled={busy} onClick={() => navigate(back)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

/** Adds a site or a section to an outlet, or leaves one out (spec 124 US1). */
export function AddDomain({ app, store, id }: { app: ReadyState; store: AdminStore; id: string }) {
  return (
    <OutletPage store={store} id={id}>
      {(outlet) => <Form app={app} store={store} outlet={outlet} />}
    </OutletPage>
  );
}
