import { Button, Switch } from '@news-reader/ui';
import { useState } from 'react';
import type { Connection } from '../../auth/google';
import type { ConnectionState } from '../../auth/useConnection';
import '../alerts/alerts.css';

const TITLE = 'Move newsletters out of my inbox';

/**
 * Settings › Gmail: moves approved newsletters to the reader's News reader label (spec 118). A
 * connection that can only read Gmail gets Allow, which asks Google for the permission first.
 */
export function MoveNewsletters({
  reader,
  connection,
}: {
  reader: ConnectionState;
  connection: Connection;
}) {
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<'on' | 'failed' | null>(null);
  if (!connection.syncEnabled) {
    // Reconnecting asks for the same permission, so that button is enough.
    if (connection.needsReconnectSince) return null;
    return (
      <div className="nr-alerts-controls">
        <div className="nr-alerts-row">
          <div className="nr-alerts-row__text">
            <span className="nr-alerts-row__title">{TITLE}</span>
            <span className="nr-alerts-row__note">
              News reader needs permission to change your Gmail
            </span>
          </div>
          <Button onClick={reader.turnOnSync}>Allow</Button>
        </div>
      </div>
    );
  }
  const change = async (on: boolean) => {
    if (saving) return;
    setSaving(true);
    setResult(null);
    const saved = await reader.setMoveNewsletters(on);
    setSaving(false);
    if (!saved) setResult('failed');
    else if (on) setResult('on');
  };
  return (
    <div className="nr-alerts-controls">
      <div className="nr-alerts-row">
        <div className="nr-alerts-row__text">
          <span className="nr-alerts-row__title">{TITLE}</span>
          <span className="nr-alerts-row__note">
            Moves approved newsletters, including older ones, to your News reader label
          </span>
        </div>
        <Switch
          label={TITLE}
          checked={connection.movesNewsletters ?? false}
          onChange={(on) => void change(on)}
        />
      </div>
      {result === 'on' && !connection.needsReconnectSince ? (
        <p role="status" className="nr-message">
          Moving starts within 10 minutes
        </p>
      ) : null}
      {result === 'failed' ? (
        <p role="alert" className="nr-message">
          Couldn’t save. Try again.
        </p>
      ) : null}
    </div>
  );
}
