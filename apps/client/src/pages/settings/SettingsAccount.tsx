import { Button } from '@news-reader/ui';
import { useEffect, useState } from 'react';
import type { ConnectionState } from '../../auth/useConnection';
import type { AccountDetails, SettingsApi } from '../../data/settingsApi';

export const longDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

const METHOD = { google: 'Google', email: 'an email link' } as const;

/** Who is signed in, how and since when, and Sign out. */
export function SettingsAccount({
  settings,
  reader,
}: {
  settings: SettingsApi;
  reader: ConnectionState;
}) {
  const [details, setDetails] = useState<AccountDetails | null>(null);
  useEffect(() => {
    let live = true;
    settings.account().then(
      (d) => live && setDetails(d),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [settings]);
  return (
    <section aria-labelledby="nr-settings-account">
      <h2 className="nr-label" id="nr-settings-account">
        Account
      </h2>
      <p className="nr-settings__email">{reader.signedInAs}</p>
      {details ? (
        <p className="nr-text">
          Signed in with {METHOD[details.method]}, {longDate(details.since)}
        </p>
      ) : null}
      <Button onClick={reader.signOut}>Sign out</Button>
    </section>
  );
}
