import { Button } from '@news-reader/ui';
import { AFTER_SIGN_IN, useApp } from '../shell/AppContext';

const since = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

/** Account and Gmail: sign out, connect, reconnect, disconnect. */
export function Settings() {
  const app = useApp();
  if (app.kind !== 'ready') return null;
  const { reader } = app;
  const { connection } = reader;
  // Google sends the reader back to the sign-in page; come back here afterwards.
  const connect = () => {
    sessionStorage.setItem(AFTER_SIGN_IN, '/settings');
    reader.connect();
  };
  return (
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
        <h2 className="nr-label">Gmail</h2>
        {connection ? (
          <>
            <p className="nr-text">
              Connected: {connection.email}, since {since(connection.connectedAt)}. Disconnecting
              also removes your stored newsletters.
            </p>
            {connection.needsReconnectSince ? (
              <>
                <p role="alert" className="nr-message">
                  Google stopped the connection. Connect Gmail again to keep receiving newsletters.
                </p>
                <div className="nr-actions">
                  <Button variant="primary" onClick={connect}>
                    Connect Gmail
                  </Button>
                </div>
              </>
            ) : null}
            <div className="nr-actions">
              <Button onClick={reader.disconnect}>Disconnect Gmail</Button>
            </div>
          </>
        ) : (
          <>
            <p className="nr-text">
              Gmail is not connected. Connect it to bring approved newsletters into your feed.
            </p>
            <Button variant="primary" onClick={connect}>
              Connect Gmail
            </Button>
          </>
        )}
      </div>
    </main>
  );
}
