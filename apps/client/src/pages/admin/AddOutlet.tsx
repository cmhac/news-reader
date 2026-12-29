import { Button } from '@news-reader/ui';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { addressOf, type OutletDraft } from '../../data/adminApi';
import {
  DirectoryError,
  looksLikeHandle,
  prefill,
  proofFor,
  type AccountProfile as Profile,
  type AccountResult,
  type Activity,
  type Evidence,
  type Identity,
} from '../../data/bluesky';
import { linkedDomains, ownerOf, type LinkedDomain } from '../../data/domainRules';
import type { ReadyState } from '../../shell/AppContext';
import { saying, type AdminStore } from '../Admin';
import { when } from '../sources/when';
import { AccountProfile } from './AccountProfile';
import { AccountResults } from './AccountResults';
import { PROOF } from './format';
import { noteFor } from './skipped';
import { Verification } from './Verification';

const message = (error: unknown) =>
  (error as Error)?.message || 'That didn’t work. Nothing changed. Try again.';
const directoryMessage = (error: unknown) =>
  error instanceof DirectoryError ? error.message : 'Couldn’t reach Bluesky. Try again.';

interface Found {
  identity: Identity;
  activity: Activity | null;
  /** The short-link services News reader follows, or null when they couldn't load (spec 123). */
  services: string[] | null;
  /** The search result it was chosen from, for its verification (spec 106). */
  chosen: AccountResult | null;
}

/** A name search's answer so far (spec 106). */
interface Results {
  query: string;
  accounts: AccountResult[];
  cursor: string | null;
}

/** The profile open over the results (spec 106). */
interface Viewing {
  account: AccountResult;
  profile: Profile | null;
  problem: string | null;
}

/** A looked-up account with its proof for the outlet's domain. */
interface Seen extends Found {
  evidence: Evidence;
}

/**
 * Adds an outlet starting from its Bluesky account (spec 078 FR-014a), or another account to an
 * outlet (`sourceId`). A publication's name searches Bluesky's accounts, with who verified each
 * and its whole profile on request (spec 106); a handle or link goes straight to the account.
 * The chosen account, its proof and its recent link cards show before anything is saved, and
 * the outlet's details are filled in from it.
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
  // Requests sends a site found in a trend here with what to search for (spec 141).
  const asked = useSearchParams()[0].get('find') ?? '';
  const [query, setQuery] = useState(asked);
  const [found, setFound] = useState<Found | null>(null);
  const [results, setResults] = useState<Results | null>(null);
  const [viewing, setViewing] = useState<Viewing | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  // Only the newest search, lookup or profile may show its answer.
  const latest = useRef(0);
  const [draft, setDraft] = useState<OutletDraft>({
    name: '',
    slug: '',
    domain: '',
    homepage: '',
    paywalled: false,
  });
  /** The other domains whose tick was changed. The clear ones start ticked (spec 124). */
  const [changed, setChanged] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [askUnverified, setAskUnverified] = useState(false);

  const domain = outlet ? outlet.domain : draft.domain;
  const seen: Seen | null = found ? { ...found, evidence: proofFor(found.identity, domain) } : null;
  const listedUnder = (did: string) => {
    const account = store.accounts.find((a) => a.did === did);
    return account ? outlets.find((o) => o.id === account.sourceId)?.name : undefined;
  };
  const takenBy = seen ? listedUnder(seen.identity.did) : undefined;
  const now = new Date();

  /** Looks the handle up and shows the account, unless a newer request took over. */
  const lookUp = async (handle: string, chosen: AccountResult | null, turn: number) => {
    const identity = await api.lookUp(handle);
    const [activity, services] = await Promise.all([
      api.activity(identity.did).catch(() => null),
      api.shortLinkServices().catch(() => null),
    ]);
    if (turn !== latest.current) return;
    setFound({ identity, activity, services, chosen });
    setChanged([]);
    if (!outlet) setDraft((d) => ({ ...d, ...prefill(identity, activity) }));
  };

  const search = async (text: string, turn: number) => {
    const page = await api.search(text);
    if (turn !== latest.current) return;
    setResults({ query: text.trim(), accounts: page.accounts, cursor: page.cursor });
  };

  const submit = async () => {
    const turn = ++latest.current;
    const kind = looksLikeHandle(query);
    setBusy(true);
    setProblem(null);
    setFound(null);
    setResults(null);
    setViewing(null);
    setAskUnverified(false);
    try {
      if (kind === 'name') {
        await search(query, turn);
      } else {
        try {
          await lookUp(query, null, turn);
        } catch (error) {
          // A dotted word that is no handle may still be part of a name (research.md).
          if (kind === 'handle' || !(error instanceof DirectoryError)) throw error;
          if (error.kind !== 'not_found') throw error;
          await search(query, turn);
        }
      }
    } catch (error) {
      if (turn === latest.current) setProblem(directoryMessage(error));
    } finally {
      if (turn === latest.current) setBusy(false);
    }
  };

  useEffect(() => {
    if (asked) void submit();
    // Once, when the screen opens.
  }, []);

  const choose = async (account: AccountResult) => {
    const turn = ++latest.current;
    setBusy(true);
    setProblem(null);
    setViewing(null);
    setAskUnverified(false);
    try {
      await lookUp(account.handle, account, turn);
    } catch (error) {
      if (turn === latest.current) setProblem(directoryMessage(error));
    } finally {
      if (turn === latest.current) setBusy(false);
    }
  };

  const showMore = async (shown: Results) => {
    setLoadingMore(true);
    setProblem(null);
    try {
      // Show more is offered only while Bluesky gave a cursor.
      const page = await api.search(shown.query, shown.cursor as string);
      setResults((current) => {
        if (current !== shown) return current;
        const listed = new Set(current.accounts.map((a) => a.did));
        const added = page.accounts.filter((a) => !listed.has(a.did));
        return { ...current, accounts: [...current.accounts, ...added], cursor: page.cursor };
      });
    } catch (error) {
      setProblem(directoryMessage(error));
    } finally {
      setLoadingMore(false);
    }
  };

  const openProfile = async (account: AccountResult) => {
    const turn = ++latest.current;
    setProblem(null);
    setViewing({ account, profile: null, problem: null });
    try {
      const profile = await api.profile(account.did);
      if (turn === latest.current) setViewing({ account, profile, problem: null });
    } catch (error) {
      if (turn === latest.current) {
        setViewing({ account, profile: null, problem: directoryMessage(error) });
      }
    }
  };

  const backToResults = () => {
    latest.current += 1;
    setViewing(null);
    setFound(null);
    setProblem(null);
    setAskUnverified(false);
  };

  // Follows the Web domain field too, so a domain typed there isn't offered as another one.
  const linked =
    !outlet && seen?.activity
      ? linkedDomains(
          seen.activity.links,
          domain,
          seen.services ?? [],
          outlets.map((o) => o.domain),
        )
      : [];
  const ticked = (d: LinkedDomain) => d.clear !== changed.includes(addressOf(d));
  const picked = linked.filter(ticked);
  const refused = linked.filter((d) => d.clear && !ticked(d));
  const pickedRules = picked.map(({ host, section }) => ({
    source: 'new',
    host,
    section,
    belongs: true,
  }));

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
      for (const d of picked) await api.addDomain(target, addressOf(d), true, true);
      // The news job would add these by itself.
      for (const d of refused) await api.ignoreDomain(target, addressOf(d));
      await store.loadCatalogue();
      navigate(
        `/admin/outlets/${target}`,
        saying(
          outlet
            ? `Added @${found.identity.handle} to ${outlet.name}`
            : `Added ${draft.name}. Its stories arrive within about 10 minutes.`,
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

  // Follows the Web domain field, so a corrected domain corrects the note.
  const note =
    seen?.activity && seen.services
      ? noteFor(
          seen.activity.links,
          domain,
          seen.services,
          outlets.map((o) => o.domain),
          (link) => ownerOf(link, pickedRules) !== null,
        )
      : null;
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
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <label className="nr-field" htmlFor="nr-add-handle">
          Find the outlet on Bluesky
        </label>
        <div className="nr-admin-lookup">
          <input
            id="nr-add-handle"
            className="nr-input"
            value={query}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            aria-describedby="nr-add-handle-hint"
            onChange={(e) => setQuery(e.target.value)}
          />
          <Button type="submit" disabled={busy || query.trim() === ''}>
            {busy && !seen ? 'Searching…' : 'Search'}
          </Button>
        </div>
        <p className="nr-field__hint" id="nr-add-handle-hint">
          Name, handle or bsky.app link
        </p>
      </form>

      {results && viewing ? (
        <AccountProfile
          key={viewing.account.did}
          account={viewing.account}
          profile={viewing.profile}
          problem={viewing.problem}
          listedUnder={listedUnder(viewing.account.did)}
          onBack={backToResults}
          onChoose={() => void choose(viewing.account)}
        />
      ) : null}

      {results && !viewing && !seen ? (
        <AccountResults
          query={results.query}
          accounts={results.accounts}
          more={results.cursor !== null}
          loadingMore={loadingMore}
          listedUnder={listedUnder}
          onProfile={(account) => void openProfile(account)}
          onChoose={(account) => void choose(account)}
          onMore={() => void showMore(results)}
        />
      ) : null}

      {results && seen ? (
        <button type="button" className="nr-back nr-admin-profile__back" onClick={backToResults}>
          ‹ Back to results
        </button>
      ) : null}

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
            {seen.chosen ? <Verification verification={seen.chosen.verification} /> : null}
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
          Already listed under {takenBy}
        </p>
      ) : null}

      {seen ? (
        <section aria-labelledby="nr-add-activity">
          <h3 className="nr-label nr-admin__rule" id="nr-add-activity">
            Recent activity
          </h3>
          {seen.activity === null ? (
            <p className="nr-text">Couldn’t load recent posts. You can still add it.</p>
          ) : quiet ? (
            <p className="nr-callout nr-admin-callout">
              None of its last {seen.activity.posts} posts link to a story. Add it anyway?
            </p>
          ) : (
            <>
              <p className="nr-text">
                {seen.activity.linkCards} of its last {seen.activity.posts} posts link to a story
              </p>
              {note ? (
                <p className="nr-callout nr-admin-callout">
                  {note.kind === 'service'
                    ? `${note.count} of ${note.all} story links use ${note.host}, which is new to News reader. It’s checked after you add the outlet.`
                    : 'Most of its story links go to other sites, so they’ll be skipped'}
                </p>
              ) : null}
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
          {field('name', 'Outlet name', 'From the Bluesky account. Check it.')}
          {field(
            'slug',
            'Short name (can’t change later)',
            'Used in links. Lowercase letters, numbers and dashes.',
          )}
          {field('domain', 'Web domain')}
          {linked.length > 0 ? (
            <fieldset className="nr-admin-radios" aria-describedby="nr-add-linked-hint">
              <legend className="nr-field">Its posts also link to</legend>
              {linked.map((d) => {
                const address = addressOf(d);
                return (
                  <label key={address} className="nr-admin-radio nr-admin-radio--line">
                    <input
                      type="checkbox"
                      checked={ticked(d)}
                      onChange={() =>
                        setChanged((list) =>
                          list.includes(address)
                            ? list.filter((a) => a !== address)
                            : [...list, address],
                        )
                      }
                    />
                    <span className="nr-admin-radio__address">{address}</span>
                    <span className="nr-admin-radio__side">
                      {d.count} of {seen.activity?.links.length} links
                    </span>
                  </label>
                );
              })}
              <p className="nr-field__hint" id="nr-add-linked-hint">
                Choose the ones that are this outlet’s
              </p>
            </fieldset>
          ) : null}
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
            Can’t confirm this is the outlet’s own account. The handle isn’t on{' '}
            {domain || 'its domain'} and Bluesky hasn’t verified it. Add it as unverified?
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
