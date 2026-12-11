import { Button } from '@news-reader/ui';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Confirm } from '../senders/Confirm';
import type { ConnectionState } from '../auth/useConnection';
import { AFTER_SIGN_IN } from '../shell/AppContext';
import { LABEL_NAME } from '../gmail/SyncNotice';
import { canOfferSync } from '../gmail/syncOffer';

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
          {connection.syncEnabled ? (
            <div className="nr-gmail-sync">
              <p className="nr-gmail-sync__state">Keep Gmail in step: on</p>
              <p className="nr-text">
                Newsletters get the “{LABEL_NAME}” label in Gmail. Read and unread match in both
                places within about 10 minutes. The app never deletes, moves or archives mail.
              </p>
            </div>
          ) : canOfferSync(connection) && reader.turnOnSync ? (
            <div className="nr-gmail-sync">
              <p className="nr-gmail-sync__state">Keep Gmail in step: off</p>
              <p className="nr-text">
                Turn on to label your newsletters “{LABEL_NAME}” in Gmail and keep read and unread
                the same in both places.
              </p>
              <div>
                <Button variant="primary" onClick={reader.turnOnSync}>
                  Turn on
                </Button>
              </div>
            </div>
          ) : null}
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
                  body="The app stops reading your Gmail and deletes your stored newsletters and your sender list. Your Gmail itself is not touched."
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
