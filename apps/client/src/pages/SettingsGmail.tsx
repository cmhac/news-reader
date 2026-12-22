import { Button } from '@news-reader/ui';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Confirm } from '../senders/Confirm';
import type { ConnectionState } from '../auth/useConnection';
import { AFTER_SIGN_IN } from '../shell/AppContext';

const since = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

/** The Gmail section of Settings: connect, reconnect, disconnect. */
export function SettingsGmail({ reader }: { reader: ConnectionState }) {
  const { connection } = reader;
  const [asking, setAsking] = useState(false);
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
            <Button onClick={() => setAsking(true)}>Disconnect Gmail</Button>
          </div>
          {asking
            ? createPortal(
                <Confirm
                  title="Disconnect Gmail?"
                  body="News reader stops reading your Gmail and deletes your newsletters, including saved ones, and your sender list. Your Gmail doesn’t change."
                  confirm="Disconnect"
                  onConfirm={() => {
                    setAsking(false);
                    reader.disconnect();
                  }}
                  onCancel={() => setAsking(false)}
                />,
                document.querySelector('.nr-screen') ?? document.body,
              )
            : null}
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
