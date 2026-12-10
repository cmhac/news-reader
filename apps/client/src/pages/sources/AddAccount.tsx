import { Button } from '@news-reader/ui';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  DirectoryError,
  onDomain,
  type Directory,
  type Evidence,
  type Identity,
} from '../../data/bluesky';
import type { AddTarget, CatalogueApi, Outlet } from '../../data/catalogueApi';

export interface AddAccountProps {
  catalogue: CatalogueApi;
  directory: Directory;
  /** Called after the account is stored, with its id and a sentence for the status line. */
  onAdded: (accountId: string, message: string) => void;
  onCancel: () => void;
}

const NEW = '__new__';

const LOOKUP_ERRORS: Record<DirectoryError['kind'], string> = {
  empty: 'Type a handle first.',
  not_found: 'Bluesky has no account with that handle. Nothing was added.',
  no_name_back:
    'That account does not name the handle back, so it has no proof. Nothing was added.',
  unreachable: 'Bluesky could not be reached. Nothing was added; try again in a minute.',
};

const PROOF_LINE: Record<Evidence, string> = {
  domain_handle: '✓ Handle on the outlet’s domain',
  bluesky_verified: '✓ Verified by Bluesky',
  unverified: 'No proof',
};

const looksLikeDomain = (handle: string) => !handle.endsWith('.bsky.social');

/** The administrator adds an outlet's Bluesky account: check, show the proof, then store. */
export function AddAccount({ catalogue, directory, onAdded, onCancel }: AddAccountProps) {
  const [input, setInput] = useState('');
  const [outlets, setOutlets] = useState<Outlet[]>([]);
  const [checking, setChecking] = useState(false);
  const [found, setFound] = useState<Identity | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(false);
  const [choice, setChoice] = useState('');
  const [matched, setMatched] = useState<Outlet | null>(null);
  const [name, setName] = useState('');
  const [domain, setDomain] = useState('');
  const [homepage, setHomepage] = useState('');
  const [paywalled, setPaywalled] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const field = useRef<HTMLInputElement>(null);

  useEffect(() => {
    field.current?.focus();
    let live = true;
    catalogue.outlets().then(
      (rows) => live && setOutlets(rows),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [catalogue]);

  const reset = () => {
    setFound(null);
    setError(null);
    setRetry(false);
    setConfirming(false);
  };

  const check = async (event?: FormEvent) => {
    event?.preventDefault();
    reset();
    setChecking(true);
    try {
      const identity = await directory.lookUp(input, '');
      const listed = (await catalogue.accounts()).find((a) => a.did === identity.did);
      if (listed) {
        setError(`That account is already listed under ${listed.sourceName}. Nothing was added.`);
        return;
      }
      const match = outlets.find((o) => onDomain(identity.handle, o.domain)) ?? null;
      setMatched(match);
      setChoice(match ? match.id : looksLikeDomain(identity.handle) ? NEW : '');
      setName(identity.displayName ?? '');
      // A Bluesky-hosted handle says nothing about the outlet's web domain.
      const web = looksLikeDomain(identity.handle) ? identity.handle : '';
      setDomain(web);
      setHomepage(web ? `https://www.${web}/` : '');
      setPaywalled(false);
      setFound(identity);
    } catch (err) {
      const kind = err instanceof DirectoryError ? err.kind : 'unreachable';
      setError(LOOKUP_ERRORS[kind]);
      setRetry(kind === 'unreachable');
    } finally {
      setChecking(false);
    }
  };

  const outlet = outlets.find((o) => o.id === choice) ?? null;
  const isNew = choice === NEW;
  const targetDomain = isNew ? domain : (outlet?.domain ?? '');
  const targetName = isNew ? name.trim() : (outlet?.name ?? '');
  const proofFor = (identity: Identity): Evidence =>
    onDomain(identity.handle, targetDomain) ? 'domain_handle' : identity.evidence;
  const ready = isNew ? name.trim() !== '' && domain.trim() !== '' : outlet !== null;

  /** Only reachable from the enabled Add button, so the target is complete. */
  const add = async (identity: Identity) => {
    const evidence = proofFor(identity);
    if (evidence === 'unverified' && !confirming) {
      setConfirming(true);
      return;
    }
    const target: AddTarget = isNew
      ? {
          newOutlet: {
            name: name.trim(),
            domain: domain.trim(),
            homepageUrl: homepage.trim() || `https://${domain.trim()}/`,
            paywalled,
          },
        }
      : { sourceId: choice };
    setSaving(true);
    setError(null);
    try {
      const id = await catalogue.addAccount(target, {
        did: identity.did,
        handle: identity.handle,
        evidence,
      });
      onAdded(id, `Added @${identity.handle} to ${targetName}.`);
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  };

  const addLabel = saving
    ? 'Adding…'
    : confirming
      ? 'Add as unverified'
      : isNew
        ? 'Add outlet and account'
        : 'Add account';

  return (
    <section
      aria-labelledby="nr-add-title"
      className="nr-add"
      onKeyDown={(e) => {
        if (e.key === 'Escape') onCancel();
      }}
    >
      <h1 className="nr-page__title" id="nr-add-title">
        Add account
      </h1>
      <p className="nr-page__intro">Check a Bluesky handle. Nothing is stored until you add it.</p>
      <form onSubmit={check}>
        <label className="nr-field" htmlFor="nr-add-handle">
          Bluesky handle
        </label>
        <input
          ref={field}
          id="nr-add-handle"
          className="nr-input"
          value={input}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          aria-describedby="nr-add-hint"
          onChange={(e) => {
            setInput(e.target.value);
            reset();
          }}
        />
        <p className="nr-field__hint" id="nr-add-hint">
          A handle, @handle or profile link.
        </p>
      </form>

      {found ? (
        <div className="nr-found" aria-label="Account found" role="group">
          <p className="nr-found__name">{found.displayName ?? found.handle}</p>
          <p className="nr-found__handle">@{found.handle}</p>
          <p
            className={`nr-found__proof${proofFor(found) === 'unverified' ? ' nr-found__proof--none' : ''}`}
          >
            {PROOF_LINE[proofFor(found)]}
          </p>
          {matched ? (
            <p className="nr-found__target">Adds to: {matched.name} (matched by domain)</p>
          ) : (
            <>
              <label className="nr-field" htmlFor="nr-add-outlet">
                Outlet
              </label>
              <select
                id="nr-add-outlet"
                className="nr-input"
                value={choice}
                onChange={(e) => {
                  setChoice(e.target.value);
                  setConfirming(false);
                }}
              >
                <option value="">Choose an outlet</option>
                {outlets.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
                <option value={NEW}>A new outlet</option>
              </select>
            </>
          )}
        </div>
      ) : null}

      {found && isNew ? (
        <fieldset className="nr-newoutlet">
          <legend className="nr-field">New outlet: not in the catalogue yet</legend>
          <label className="nr-field" htmlFor="nr-add-name">
            Outlet name
          </label>
          <input
            id="nr-add-name"
            className="nr-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <label className="nr-field" htmlFor="nr-add-domain">
            Web domain
          </label>
          <input
            id="nr-add-domain"
            className="nr-input"
            value={domain}
            autoCapitalize="none"
            onChange={(e) => {
              setDomain(e.target.value);
              setConfirming(false);
            }}
          />
          <label className="nr-field" htmlFor="nr-add-home">
            Homepage
          </label>
          <input
            id="nr-add-home"
            className="nr-input"
            value={homepage}
            autoCapitalize="none"
            onChange={(e) => setHomepage(e.target.value)}
          />
          <div role="radiogroup" aria-label="Paywall" className="nr-newoutlet__paywall">
            <span className="nr-field">Paywall</span>
            <label>
              <input
                type="radio"
                name="nr-add-paywall"
                checked={paywalled}
                onChange={() => setPaywalled(true)}
              />{' '}
              Yes
            </label>
            <label>
              <input
                type="radio"
                name="nr-add-paywall"
                checked={!paywalled}
                onChange={() => setPaywalled(false)}
              />{' '}
              No
            </label>
          </div>
        </fieldset>
      ) : null}

      {confirming ? (
        <p role="alert" className="nr-message">
          No proof this is the outlet’s own account: the handle is not on its domain and Bluesky
          shows no verification. Add it as unverified?
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="nr-message">
          {error}
        </p>
      ) : null}

      <div className="nr-actions">
        {found ? (
          <Button variant="primary" disabled={!ready || saving} onClick={() => void add(found)}>
            {addLabel}
          </Button>
        ) : (
          <Button variant="primary" disabled={checking} onClick={() => void check()}>
            {checking ? 'Checking…' : retry ? 'Check again' : 'Check'}
          </Button>
        )}
        <Button onClick={onCancel}>Cancel</Button>
      </div>
    </section>
  );
}
