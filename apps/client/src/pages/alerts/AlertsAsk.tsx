import { useEffect, useState } from 'react';
import type { Alerts } from '../../alerts/useAlerts';
import type { SettingsApi } from '../../data/settingsApi';
import { AlertsSheet } from './AlertsSheet';

/** The reader the sheet was already considered for in this app start (shown at most once). */
let consideredFor: string | null = null;

/** For tests: forget, as a new app start does. */
export function resetAlertsAsk() {
  consideredFor = null;
}

/**
 * Shows the one-time ask over the feed (spec 102 Q2) once per app start, to a reader who finished
 * or skipped setup and never answered. Readers still in setup answer in its step 5.
 */
export function AlertsAsk({
  alerts,
  settings,
  who,
  onNote,
}: {
  alerts: Alerts | null;
  settings: SettingsApi;
  who: string | null;
  onNote: (note: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const due = Boolean(alerts?.loaded && alerts.support && !alerts.state.answered && who);
  useEffect(() => {
    if (!due || consideredFor === who) return;
    consideredFor = who;
    let live = true;
    settings.onboarding().then(
      (saved) => {
        if (live && (saved.state === 'finished' || saved.state === 'skipped')) setOpen(true);
      },
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [due, who, settings]);
  if (!open || !alerts) return null;
  return (
    <AlertsSheet
      alerts={alerts}
      onClose={(note) => {
        setOpen(false);
        if (note) onNote(note);
      }}
    />
  );
}
