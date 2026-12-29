import { Button } from '@news-reader/ui';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { AdminApi, WaitingSite } from '../../data/adminApi';
import { Failed } from './Failed';

/** What was and wasn't confirmed about a site. */
export function siteProof(site: WaitingSite): string {
  if (site.clash) return `May be the same as ${site.clash}`;
  return site.blueskyVerified
    ? 'Verified by Bluesky, but not listed as news on Wikidata'
    : 'Listed as news on Wikidata, but not verified by Bluesky';
}

/** Sites from trends that only partly check out, to add or dismiss (spec 141 FR-018). */
export function FoundSites({ api, say }: { api: AdminApi; say: (message: string) => void }) {
  const navigate = useNavigate();
  const [sites, setSites] = useState<WaitingSite[] | null | 'error'>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const load = useCallback(() => api.foundSites().then(setSites, () => setSites('error')), [api]);
  useEffect(() => {
    void load();
  }, [load]);

  const dismiss = async (site: WaitingSite) => {
    setBusy(site.id);
    setProblem(null);
    try {
      await api.dismissFoundSite(site.id);
      say(`${site.name} dismissed`);
    } catch (error) {
      setProblem((error as Error).message);
    } finally {
      await load();
      setBusy(null);
    }
  };

  if (sites === 'error') return <Failed what="sites found in trends" onRetry={() => void load()} />;
  if (sites === null || (sites.length === 0 && !problem)) return null;
  return (
    <section aria-labelledby="nr-group-found" className="nr-admin-found-sites">
      <h2 className="nr-label nr-admin__rule" id="nr-group-found">
        Found in trends · {sites.length}
      </h2>
      {problem ? (
        <p role="alert" className="nr-message">
          {problem}
        </p>
      ) : null}
      {sites.map((site) => (
        <div
          key={site.id}
          className="nr-asked"
          role="group"
          aria-label={`Found in trends: ${site.name}`}
        >
          <p className="nr-asked__name">{site.name}</p>
          <p className="nr-asked__site">{site.host}</p>
          <p className="nr-asked__who">{siteProof(site)}</p>
          <div className="nr-actions">
            <Button
              disabled={busy !== null}
              onClick={() =>
                navigate(`/admin/outlets/new?find=${encodeURIComponent(site.handle ?? site.name)}`)
              }
            >
              Add outlet
            </Button>
            <Button disabled={busy !== null} onClick={() => void dismiss(site)}>
              {busy === site.id ? 'Saving…' : 'Dismiss'}
            </Button>
          </div>
        </div>
      ))}
    </section>
  );
}
