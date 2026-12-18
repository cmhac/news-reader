import { Button } from '@news-reader/ui';
import { useState } from 'react';
import type { AlertChoices } from '../../alerts/alertsApi';
import { useAlertsContext } from '../../alerts/useAlerts';
import { AlertsControls } from '../alerts/AlertsControls';
import { BellIcon } from '../alerts/BellIcon';
import { alertsOffNote, badgeOffNote, BLOCKED_TEXT, statusNote } from '../alerts/notes';

/** Settings › Notifications, after Account (mockups 4 to 7). Each change is saved at once. */
export function SettingsNotifications() {
  const alerts = useAlertsContext();
  const [note, setNote] = useState<string | null>(null);
  if (!alerts?.loaded) return null;
  const alertsOff = alertsOffNote(alerts);
  const change = (next: AlertChoices) => {
    setNote(null);
    const turningOn = next.alertsOn && !alerts.state.alertsOn;
    // Asked from this tap, before anything else is awaited, so the device shows its prompt.
    const asked =
      turningOn && alerts.support?.kind === 'ok' && !alerts.registered
        ? alerts.enableDevice()
        : null;
    void alerts.save(next).catch(() => undefined);
    void asked?.then((result) => result === 'denied' && setNote(BLOCKED_TEXT));
  };
  const status = statusNote(alerts);
  const offerHere = alerts.state.alertsOn && alerts.support?.kind === 'ok' && !alerts.registered;
  return (
    <section aria-labelledby="nr-settings-notifications">
      <h2 className="nr-label" id="nr-settings-notifications">
        Notifications
      </h2>
      {alerts.failed ? (
        <p role="alert" className="nr-message">
          That change was not saved. Try again.
        </p>
      ) : null}
      {note ? (
        <p role="status" className="nr-message">
          {note}
        </p>
      ) : null}
      <AlertsControls
        name="nr-settings-alerts"
        choices={alerts.state}
        onChange={change}
        alertsOff={alertsOff}
        badgeOff={badgeOffNote(alerts)}
      />
      {offerHere ? (
        <div className="nr-alerts-note">
          <BellIcon />
          <span>
            Alerts are on for your account but not on this device.{' '}
            <Button
              onClick={() =>
                void alerts.enableDevice().then((r) => r === 'denied' && setNote(BLOCKED_TEXT))
              }
            >
              Turn on for this device
            </Button>
          </span>
        </div>
      ) : status ? (
        <p className="nr-alerts-note">
          <BellIcon />
          <span>{status}</span>
        </p>
      ) : null}
    </section>
  );
}
