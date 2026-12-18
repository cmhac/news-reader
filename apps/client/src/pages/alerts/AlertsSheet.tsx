import { createPortal } from 'react-dom';
import { Button } from '@news-reader/ui';
import { useEffect, useRef, useState } from 'react';
import type { AlertChoices } from '../../alerts/alertsApi';
import type { Alerts } from '../../alerts/useAlerts';
import { AlertsControls } from './AlertsControls';
import { BellIcon } from './BellIcon';
import { alertsOffNote, ASK_START, badgeOffNote, BLOCKED_TEXT, DECLINED } from './notes';

export const ASK_TITLE = 'Stay up to date';

/** The short explanation shared by the sheet and setup step 5. */
export function AskText() {
  return (
    <p className="nr-text">
      Get a short alert like <strong>“You have 3 unread newsletters”</strong>. It never says who
      sent what. You can change this any time in Settings.
    </p>
  );
}

/**
 * Saves the ask's answer, asking this device first when alerts are on and it can (from the tap).
 * Resolves with the words to show, if any.
 */
export async function answerAsk(alerts: Alerts, choices: AlertChoices): Promise<string | null> {
  let note: string | null = null;
  if (choices.alertsOn && alerts.support?.kind === 'ok' && !alerts.registered) {
    const asked = alerts.enableDevice();
    if ((await asked) === 'denied') note = BLOCKED_TEXT;
  }
  await alerts.answer(choices);
  return note;
}

/**
 * The one-time ask over the feed for readers already set up (mockups 1, 2): Not now, Done or
 * Turn on all record the answer, so it never comes back.
 */
export function AlertsSheet({
  alerts,
  onClose,
}: {
  alerts: Alerts;
  onClose: (note: string | null) => void;
}) {
  const [choices, setChoices] = useState<AlertChoices>(() => ASK_START(alerts));
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(
    () => panel.current?.querySelector<HTMLElement>('[role="switch"], button')?.focus(),
    [],
  );
  const finish = async (picked: AlertChoices) => {
    setBusy(true);
    setFailed(false);
    try {
      onClose(await answerAsk(alerts, picked));
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };
  const notNow = () => void finish(DECLINED(choices));
  // Rendered at the page level so it covers the whole window (the feed column clips and
  // positions its own children), centred on wide screens as in the approved mockup.
  return createPortal(
    <>
      <button
        type="button"
        className="nr-backdrop nr-alerts-backdrop"
        aria-label="Not now"
        onClick={notNow}
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="nr-alerts-ask"
        className="nr-panel nr-panel--bottom nr-alerts-sheet"
        onKeyDown={(e) => {
          if (e.key === 'Escape') notNow();
          if (e.key !== 'Tab' || !panel.current) return;
          const all = panel.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), input, select',
          );
          const first = all[0];
          const last = all[all.length - 1];
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last?.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first?.focus();
          }
        }}
      >
        <h2 className="nr-panel__title nr-alerts-title" id="nr-alerts-ask">
          <BellIcon />
          {ASK_TITLE}
        </h2>
        <AskText />
        <AlertsControls
          name="nr-alerts-sheet"
          choices={choices}
          onChange={setChoices}
          alertsOff={alertsOffNote(alerts)}
          badgeOff={badgeOffNote(alerts)}
        />
        {failed ? (
          <p role="alert" className="nr-message">
            That was not saved. Try again.
          </p>
        ) : null}
        <div className="nr-alerts-actions">
          <Button onClick={notNow} disabled={busy}>
            Not now
          </Button>
          <Button variant="primary" onClick={() => void finish(choices)} disabled={busy}>
            {choices.alertsOn || choices.badgeOn ? 'Turn on' : 'Done'}
          </Button>
        </div>
      </div>
    </>,
    document.body,
  );
}
