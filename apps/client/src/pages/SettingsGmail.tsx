import { Button } from '@news-reader/ui';
import type { ConnectionState } from '../auth/useConnection';
import { AFTER_SIGN_IN } from '../shell/AppContext';

const since = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

/** Gmail: connect, reconnect, disconnect. Owned by the newsletter screens (spec 025). */
export function SettingsGmail({ reader }: { reader: ConnectionState }) {
  const { connection } = reader;
  // Google sends the reader back to the sign-in page; come back here afterwards.
  const connect = () => {
    sessionStorage.setItem(AFTER_SIGN_IN, '/settings');
    reader.connect();
  };
  return (
    <>
      <h2 className="nr-label">Gmail</h2>
      {connection ? (
        <>
          <p className="nr-text">
            Connected: {connection.email}, since {since(connection.connectedAt)}. Disconnecting also
            removes your stored newsletters.
          </p>
          {connection.needsReconnectSince ? (
            <p role="alert" className="nr-message">
              Google stopped the connection. Connect Gmail again to keep receiving newsletters.
            </p>
          ) : null}
          <div className="nr-actions">
            {connection.needsReconnectSince ? (
              <Button variant="primary" onClick={connect}>
                Connect Gmail
              </Button>
            ) : null}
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
    </>
  );
}
