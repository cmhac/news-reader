import { Button } from '@news-reader/ui';
import { useState } from 'react';
import type { AdminApi, AdminOutlet } from '../../data/adminApi';
import type { AdminStore } from '../Admin';
import type { SkippedAccount } from './skipped';

/** The account card's warning that most of its story links were skipped, and why. A short-link
 * service that couldn't be confirmed can be checked again (spec 123 US3). */
export function SkippedLinks({
  api,
  store,
  outlet,
  account,
}: {
  api: AdminApi;
  store: AdminStore;
  outlet: AdminOutlet;
  account: SkippedAccount;
}) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const { linksSkipped, linkPosts, siteCheck, skippedSite: site } = account;

  const checkAgain = async () => {
    setBusy(true);
    setFailed(false);
    try {
      await api.checkShortLink(outlet.id, site);
      await store.loadCatalogue();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="nr-admin-skipped">
      <div className="nr-callout nr-admin-callout">
        <p className="nr-admin-callout__text">
          {siteCheck
            ? `${linksSkipped} of ${linkPosts} story links skipped this week. Couldn’t confirm that ${site} leads to ${outlet.domain}.`
            : `${linksSkipped} of ${linkPosts} story links skipped this week. Most go to other sites, such as ${site}.`}
        </p>
        {siteCheck === 'unconfirmed' ? (
          <div className="nr-actions">
            <Button disabled={busy} onClick={() => void checkAgain()}>
              Check again
            </Button>
          </div>
        ) : null}
      </div>
      {/* Always in the page, so a screen reader hears the change after Check again. */}
      <div role="status">
        {siteCheck === 'requested' ? (
          <p className="nr-message">Checking {site} within 10 minutes</p>
        ) : null}
      </div>
      {failed ? (
        <p role="alert" className="nr-message">
          Couldn’t save. Try again.
        </p>
      ) : null}
    </div>
  );
}
