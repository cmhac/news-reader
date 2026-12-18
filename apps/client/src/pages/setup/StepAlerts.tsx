import type { AlertChoices } from '../../alerts/alertsApi';
import type { Alerts } from '../../alerts/useAlerts';
import { AlertsControls } from '../alerts/AlertsControls';
import { ASK_TITLE, AskText } from '../alerts/AlertsSheet';
import { alertsOffNote, badgeOffNote } from '../alerts/notes';

/** Setup step 5 (mockup 3): the same choices as the sheet; Finish saves them. */
export function StepAlerts({
  alerts,
  choices,
  onChange,
}: {
  alerts: Alerts;
  choices: AlertChoices;
  onChange: (next: AlertChoices) => void;
}) {
  return (
    <section aria-labelledby="nr-setup-alerts">
      <h1 className="nr-setup__title" id="nr-setup-alerts">
        {ASK_TITLE}
      </h1>
      <AskText />
      <AlertsControls
        name="nr-setup-alerts"
        choices={choices}
        onChange={onChange}
        alertsOff={alertsOffNote(alerts)}
        badgeOff={badgeOffNote(alerts)}
      />
    </section>
  );
}
