import { Button } from '@news-reader/ui';
import { useApp } from '../shell/AppContext';
import { SettingsGmail } from './SettingsGmail';

/** Account and Gmail: sign out, connect, reconnect, disconnect. */
export function Settings() {
  const app = useApp();
  if (app.kind !== 'ready') return null;
  const { reader } = app;
  return (
    <div className="nr-screen">
      <main className="nr-app__body">
        <div className="nr-page">
          <h1 className="nr-page__title">Settings</h1>
          {reader.message ? (
            <p role="status" className="nr-message">
              {reader.message}
            </p>
          ) : null}
          <h2 className="nr-label">Account</h2>
          <p className="nr-text">Signed in as {reader.signedInAs}.</p>
          <Button onClick={reader.signOut}>Sign out</Button>
          <SettingsGmail reader={reader} />
        </div>
      </main>
    </div>
  );
}
