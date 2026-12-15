import { Button } from '@news-reader/ui';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { OutletDraft } from '../../data/adminApi';
import {
  DirectoryError,
  prefill,
  proofFor,
  type Activity,
  type Evidence,
  type Identity,
} from '../../data/bluesky';
import type { ReadyState } from '../../shell/AppContext';
import { saying, type AdminStore } from '../Admin';
import { when } from '../sources/when';
import { PROOF } from './format';

const message = (error: unknown) =>
  (error as Error)?.message || 'That did not work. Nothing changed. Try again.';

interface Found {
  identity: Identity;
  activity: Activity | null;
}

/** A looked-up account with its proof for the outlet's domain. */
interface Seen extends Found {
  evidence: Evidence;
}

/**
 * Adds an outlet starting from its Bluesky handle (spec 078 FR-014a), or another account to an
 * outlet (`sourceId`). The handle is looked up first: the account, its proof and its recent
 * link cards show before anything is saved, and the outlet's details are filled in from it.
 */
export function AddOutlet({
  app,
  store,
  sourceId,
}: {
  app: ReadyState;
  store: AdminStore;
  sourceId?: string;
}) {
  const api = app.adminApi;
  const navigate = useNavigate();
  const outlets = Array.isArray(store.outlets) ? store.outlets : [];
  const outlet = sourceId ? outlets.find((o) => o.id === sourceId) : undefined;
  const [handle, setHandle] = useState('');
  const [found, setFound] = useState<Found | null>(null);
  const [draft, setDraft] = useState<OutletDraft>({
    name: '',
    slug: '',
    domain: '',
    homepage: '',
    paywalled: false,
  });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [askUnverified, setAskUnverified] = useState(false);

  const domain = outlet ? outlet.domain : draft.domain;
  const seen: Seen | null = found ? { ...found, evidence: proofFor(found.identity, domain) } : null;
  const taken = seen ? store.accounts.find((a) => a.did === seen.identity.did) : undefined;
  const takenBy = taken ? outlets.find((o) => o.id === taken.sourceId)?.name : undefined;
  const now = new Date();

  const lookUp = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setProblem(null);
    setFound(null);
    setAskUnverified(false);
    try {
      const identity = await api.lookUp(handle);
      let activity: Activity | null = null;
      try {
        activity = await api.activity(identity.did);
      } catch {
        activity = null;
      }
      setFound({ identity, activity });
      if (!outlet) setDraft((d) => ({ ...d, ...prefill(identity, activity) }));
    } catch (error) {
      setProblem(
        error instanceof DirectoryError
          ? error.message
          : 'Bluesky could not be reached. Try again.',
      );
    } finally {
      setBusy(false);
    }
  };

  const save = async (found: Seen, confirmed: boolean) => {
    const { evidence } = found;
    if (evidence === 'unverified' && !confirmed) {
      setAskUnverified(true);
      return;
    }
    setBusy(true);
    setProblem(null);
    let created: string | null = null;
    try {
      const target = outlet ? outlet.id : (created = await api.saveOutlet(null, draft));
      await api.addAccount(target, found.identity.did, found.identity.handle, evidence);
      await store.loadCatalogue();
      navigate(
        `/admin/outlets/${target}`,
        saying(
          outlet
            ? `@${found.identity.handle} is added to ${outlet.name}.`
            : `${draft.name} is added. The next pass reads it.`,
        ),
      );
    } catch (error) {
      // Never leave an outlet without the account it was added for.
      if (created) await api.removeOutlet(created, draft.name).catch(() => undefined);
      setProblem(message(error));
      setAskUnverified(false);
    } finally {
      setBusy(false);
    }
  };

  const field = (key: keyof Omit<OutletDraft, 'paywalled'>, label: string, hint?: string) => (
    <>
      <label className="nr-field" htmlFor={`nr-add-${key}`}>
        {label}
      </label>
      <input
        id={`nr-add-${key}`}
        className="nr-input"
        value={draft[key]}
        aria-describedby={hint ? `nr-add-${key}-hint` : undefined}
        onChange={(e) => {
          const value = e.target.value;
          setDraft((d) => ({ ...d, [key]: value }));
        }}
      />
      {hint ? (
        <p className="nr-field__hint" id={`nr-add-${key}-hint`}>
          {hint}
        </p>
      ) : null}
    </>
  );

  const quiet = seen?.activity && seen.activity.linkCards === 0;
  const back = outlet ? (
    <Link to={`/admin/outlets/${outlet.id}`} className="nr-back">
      ‹ {outlet.name}
    </Link>
  ) : (
    <Link to="/admin/outlets" className="nr-back">
      ‹ Outlets
    </Link>
  );

  return (
    <div className="nr-admin-form">
      {back}
      <h2 className="nr-page__title">{outlet ? 'Add account' : 'Add outlet'}</h2>
      {outlet ? null : (
        <p className="nr-page__intro">
          Check its Bluesky account first. Nothing is stored until you add it.
        </p>
      )}
      <form onSubmit={(e) => void lookUp(e)}>
        <label className="nr-field" htmlFor="nr-add-handle">
          Bluesky handle
        </label>
        <div className="nr-admin-lookup">
          <input
            id="nr-add-handle"
            className="nr-input"
            value={handle}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            aria-describedby="nr-add-handle-hint"
            onChange={(e) => setHandle(e.target.value)}
          />
          <Button type="submit" disabled={busy || handle.trim() === ''}>
            {busy && !seen ? 'Looking…' : 'Look up'}
          </Button>
        </div>
        <p className="nr-field__hint" id="nr-add-handle-hint">
          A handle, @handle or bsky.app profile link.
        </p>
      </form>

      {seen ? (
        <div className="nr-admin-seen" role="group" aria-label="Bluesky account">
          {seen.identity.avatar ? (
            <img className="nr-admin-found__avatar" src={seen.identity.avatar} alt="" />
          ) : (
            <span className="nr-admin-found__avatar" aria-hidden="true" />
          )}
          <span className="nr-admin-found__text">
            <span className="nr-admin-row__name">
              {seen.identity.displayName ?? seen.identity.handle}
            </span>
            <span className="nr-admin-row__meta">@{seen.identity.handle}</span>
            <span className="nr-admin-flag">
              {seen.evidence === 'unverified' ? '⚠ No proof' : `✓ ${PROOF[seen.evidence]}`}
            </span>
            <span className="nr-admin-row__meta">
              {outlet ? `Adds to: ${outlet.name}` : 'New outlet'}
            </span>
          </span>
        </div>
      ) : null}

      {seen && takenBy ? (
        <p role="alert" className="nr-callout nr-admin-callout">
          That account is already listed under {takenBy}. Nothing was added.
        </p>
      ) : null}

      {seen ? (
        <section aria-labelledby="nr-add-activity">
          <h3 className="nr-label nr-admin__rule" id="nr-add-activity">
            Recent activity
          </h3>
          {seen.activity === null ? (
            <p className="nr-text">Bluesky did not show its recent posts. You can still add it.</p>
          ) : quiet ? (
            <p className="nr-callout nr-admin-callout">
              None of its last {seen.activity.posts} posts link a story, so it would bring in no
              stories. Add it anyway?
            </p>
          ) : (
            <>
              <p className="nr-text">
                {seen.activity.linkCards} of its last {seen.activity.posts} posts link a story.
              </p>
              <ul className="nr-admin-headlines">
                {seen.activity.newest.map((card) => (
                  <li key={card.url}>
                    <span className="nr-admin-headlines__title">{card.title}</span>
                    {card.at ? (
                      <span className="nr-admin-row__meta">{when(card.at, now)}</span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      ) : null}

      {seen && !outlet && !takenBy ? (
        <div>
          {field('name', 'Outlet name', 'Filled in from the Bluesky account. Check it.')}
          {field(
            'slug',
            'Short name (can’t change later)',
            'Used in links. Lower-case letters, numbers and dashes.',
          )}
          {field('domain', 'Web domain')}
          {field('homepage', 'Homepage')}
          <fieldset className="nr-admin-radios">
            <legend className="nr-field">Paywall</legend>
            {[true, false].map((value) => (
              <label key={String(value)} className="nr-admin-radio">
                <input
                  type="radio"
                  name="nr-add-paywall"
                  checked={draft.paywalled === value}
                  onChange={() => setDraft((d) => ({ ...d, paywalled: value }))}
                />
                {value ? 'Yes' : 'No'}
              </label>
            ))}
          </fieldset>
        </div>
      ) : null}

      {askUnverified && seen ? (
        <div className="nr-callout nr-admin-callout" role="alert">
          <p className="nr-admin-callout__text">
            No proof this is the outlet’s own account: the handle is not on {domain || 'its domain'}{' '}
            and Bluesky shows no verification. Add it as unverified?
          </p>
          <div className="nr-actions">
            <Button variant="primary" disabled={busy} onClick={() => void save(seen, true)}>
              Add as unverified
            </Button>
            <Button disabled={busy} onClick={() => setAskUnverified(false)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : null}

      {problem ? (
        <p role="alert" className="nr-message">
          {problem}
        </p>
      ) : null}

      {seen && !takenBy && !askUnverified ? (
        <div className="nr-actions nr-admin__more">
          <Button variant="primary" disabled={busy} onClick={() => void save(seen, false)}>
            {busy ? 'Adding…' : outlet ? 'Add account' : 'Add outlet'}
          </Button>
          <Button
            disabled={busy}
            onClick={() => navigate(outlet ? `/admin/outlets/${outlet.id}` : '/admin/outlets')}
          >
            Cancel
          </Button>
        </div>
      ) : null}
    </div>
  );
}
