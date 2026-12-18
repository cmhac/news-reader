import { Button, CloseIcon } from '@news-reader/ui';
import { useState } from 'react';
import type { Alerts } from '../../alerts/useAlerts';
import { BellIcon } from './BellIcon';
import { BLOCKED_TEXT } from './notes';

export const OFFER_KEY = 'nr.alerts.offer';

/** Whether the one-tap offer shows on this device (contracts/client.md `DeviceOffer`). */
export const showOffer = (alerts: Alerts | null, store: Pick<Storage, 'getItem'>): boolean =>
  Boolean(
    alerts?.loaded &&
    alerts.state.answered &&
    alerts.state.alertsOn &&
    alerts.support?.kind === 'ok' &&
    !alerts.registered &&
    store.getItem(OFFER_KEY) !== 'dismissed',
  );

/** A new device, alerts already on for the account: one tap turns them on here (mockup 8). */
export function DeviceOffer({
  alerts,
  onNote,
}: {
  alerts: Alerts | null;
  onNote: (note: string) => void;
}) {
  const [closed, setClosed] = useState(false);
  if (closed || !showOffer(alerts, window.localStorage)) return null;
  const close = () => {
    window.localStorage.setItem(OFFER_KEY, 'dismissed');
    setClosed(true);
  };
  return (
    <aside aria-label="Alerts on this device" className="nr-alerts-offer">
      <BellIcon />
      <p className="nr-alerts-offer__text">Your alerts are on. Get them on this device too?</p>
      <Button
        onClick={() => {
          void alerts?.enableDevice().then((result) => {
            if (result === 'denied') {
              close();
              onNote(BLOCKED_TEXT);
            }
          });
        }}
      >
        Turn on
      </Button>
      <button type="button" className="nr-alerts-offer__close" aria-label="Close" onClick={close}>
        <CloseIcon />
      </button>
    </aside>
  );
}
