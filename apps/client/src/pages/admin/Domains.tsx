import { Button, Switch } from '@news-reader/ui';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  addressOf,
  type AdminApi,
  type AdminOutlet,
  type DomainSuggestion,
  type OutletDomain,
} from '../../data/adminApi';
import type { AdminStore, Loaded } from '../Admin';
import { FeedSkeleton } from '../FeedStates';
import { Failed } from './Failed';

interface Lists {
  domains: OutletDomain[];
  suggestions: DomainSuggestion[];
}

/** An outlet's domains, the ones suggested from its own posts, and whether its posts are kept
 * wherever they link (spec 124 US1, US2). */
export function Domains({
  api,
  store,
  outlet,
}: {
  api: AdminApi;
  store: AdminStore;
  outlet: AdminOutlet;
}) {
  const navigate = useNavigate();
  const [lists, setLists] = useState<Loaded<Lists>>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const { id } = outlet;

  const load = useCallback(
    () =>
      Promise.all([api.domains(id), api.suggestions(id)]).then(
        ([domains, suggestions]) => setLists({ domains, suggestions }),
        () => setLists('error'),
      ),
    [api, id],
  );
  useEffect(() => {
    void load();
  }, [load]);

  const act = async (work: () => Promise<void>, said?: string) => {
    setBusy(true);
    setProblem(null);
    try {
      await work();
      if (said) store.say(said);
      await Promise.all([load(), store.loadCatalogue()]);
    } catch (error) {
      setProblem((error as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const shown = lists !== null && lists !== 'error' ? lists : null;
  return (
    <section className="nr-admin-section" aria-labelledby="nr-outlet-domains">
      <h3 className="nr-label nr-admin__rule" id="nr-outlet-domains">
        Domains{shown ? ` · ${shown.domains.length}` : ''}
      </h3>
      {lists === null ? <FeedSkeleton /> : null}
      {lists === 'error' ? (
        <Failed
          what="domains"
          onRetry={() => {
            setLists(null);
            void load();
          }}
        />
      ) : null}
      {shown?.domains.map((domain) => {
        const address = addressOf(domain);
        return (
          <div key={domain.id} className="nr-admin-line">
            <span className="nr-admin-line__text">
              <span className="nr-admin-account__handle">{address}</span>
              {domain.main || domain.automatic || !domain.belongs ? (
                <span className="nr-admin-row__meta">
                  {domain.main
                    ? 'Main domain'
                    : domain.automatic
                      ? 'Added automatically'
                      : 'Left out'}
                </span>
              ) : null}
            </span>
            {domain.main ? null : (
              <Button
                aria-label={`Remove ${address}`}
                disabled={busy}
                onClick={() =>
                  void act(
                    () => api.removeDomain(domain.id),
                    `Removed ${address}. Stories already added stay.`,
                  )
                }
              >
                Remove
              </Button>
            )}
          </div>
        );
      })}
      {shown?.suggestions.map((s) => {
        const address = addressOf(s);
        return (
          <div
            key={address}
            className="nr-callout nr-admin-callout"
            role="group"
            aria-label={`Suggested domain ${address}`}
          >
            <p className="nr-admin-callout__text">
              {outlet.keepOtherSites ? (
                <>
                  <b>{address}</b> is in {s.posts} of its {s.links} recent links. Is it this
                  outlet’s?
                </>
              ) : (
                <>
                  <b>{address}</b> is in {s.posts} of its {s.links} recent links, all skipped. Is it
                  this outlet’s?
                </>
              )}
            </p>
            <div className="nr-actions">
              <Button
                variant="primary"
                disabled={busy}
                onClick={() =>
                  void act(
                    () => api.addDomain(id, address, true, true),
                    `Added ${address}. Its stories arrive within about 10 minutes.`,
                  )
                }
              >
                Add domain
              </Button>
              <Button
                aria-label={`Ignore ${address}`}
                disabled={busy}
                onClick={() => void act(() => api.ignoreDomain(id, address), `Ignored ${address}`)}
              >
                Ignore
              </Button>
            </div>
          </div>
        );
      })}
      <div className="nr-admin-line">
        <span className="nr-admin-line__text">
          <span className="nr-admin-row__name">Keep links to other sites</span>
          <span className="nr-admin-row__meta">For outlets that recommend stories elsewhere</span>
        </span>
        <Switch
          label="Keep links to other sites"
          checked={outlet.keepOtherSites}
          disabled={busy}
          onChange={(on) => void act(() => api.setKeepOtherSites(id, on))}
        />
      </div>
      {problem ? (
        <p role="alert" className="nr-message">
          {problem}
        </p>
      ) : null}
      <div className="nr-actions nr-admin__more">
        <Button onClick={() => navigate(`/admin/outlets/${id}/domain`)}>+ Add domain</Button>
      </div>
    </section>
  );
}
