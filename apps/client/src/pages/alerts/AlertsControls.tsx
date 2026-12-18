import { RadioRow, Switch } from '@news-reader/ui';
import type { AlertChoices, AlertFrequency } from '../../alerts/alertsApi';
import './alerts.css';

/** Half-hour steps for the daily time, shown as the reader's clock reads them. */
export const TIMES: readonly string[] = Array.from({ length: 48 }, (_, i) => {
  const h = String(Math.floor(i / 2)).padStart(2, '0');
  return `${h}:${i % 2 ? '30' : '00'}`;
});

/** 08:00 -> 8:00 AM, 13:30 -> 1:30 PM. */
export function clockText(time: string): string {
  const [h = 0, m = 0] = time.split(':').map(Number);
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

export interface ControlsProps {
  choices: AlertChoices;
  onChange: (next: AlertChoices) => void;
  /** Why the alerts switch cannot work on this device; it then reads Off. */
  alertsOff?: string | null;
  /** Why the badge switch cannot work on this device; it then reads Off. */
  badgeOff?: string | null;
  /** Names the radio group so two copies on one page never share it. */
  name?: string;
}

function OffRow({ title, note }: { title: string; note: string }) {
  return (
    <div className="nr-alerts-row">
      <div className="nr-alerts-row__text">
        <span className="nr-alerts-row__title">{title}</span>
        <span className="nr-alerts-row__note">{note}</span>
      </div>
      <span className="nr-alerts-row__off">Off</span>
    </div>
  );
}

/** The alerts switch, how often, and the app icon count (mockups 1 to 7). */
export function AlertsControls({
  choices,
  onChange,
  alertsOff = null,
  badgeOff = null,
  name = 'nr-alerts-frequency',
}: ControlsProps) {
  const set = (change: Partial<AlertChoices>) => onChange({ ...choices, ...change });
  const daily = choices.frequency === 'daily';
  return (
    <div className="nr-alerts-controls">
      {alertsOff ? (
        <OffRow title="Alerts" note={alertsOff} />
      ) : (
        <>
          <div className="nr-alerts-row">
            <span className="nr-alerts-row__title" id={`${name}-label`}>
              Alerts
            </span>
            <Switch
              label="Alerts"
              checked={choices.alertsOn}
              onChange={(alertsOn) => set({ alertsOn })}
            />
          </div>
          {choices.alertsOn ? (
            <div role="radiogroup" aria-label="How often" className="nr-alerts-controls__often">
              <RadioRow
                name={name}
                value="arrival"
                checked={choices.frequency === 'arrival'}
                onChange={(v) => set({ frequency: v as AlertFrequency })}
                title="As they arrive"
                description="At most one alert an hour"
              />
              <RadioRow
                name={name}
                value="few"
                checked={choices.frequency === 'few'}
                onChange={(v) => set({ frequency: v as AlertFrequency })}
                title="A few times a day"
                description="9 AM, 1 PM and 6 PM"
              />
              <div className="nr-alerts-daily">
                <RadioRow
                  name={name}
                  value="daily"
                  checked={daily}
                  onChange={(v) => set({ frequency: v as AlertFrequency })}
                  title="Once a day"
                  description={
                    daily
                      ? 'At the time you choose'
                      : `At ${clockText(choices.dailyTime)} unless you change it`
                  }
                />
                {daily ? (
                  <select
                    className="nr-alerts-daily__time"
                    aria-label="Time for the daily alert"
                    value={choices.dailyTime}
                    onChange={(e) => set({ dailyTime: e.target.value })}
                  >
                    {TIMES.map((t) => (
                      <option key={t} value={t}>
                        {clockText(t)}
                      </option>
                    ))}
                  </select>
                ) : null}
              </div>
            </div>
          ) : null}
        </>
      )}
      {badgeOff ? (
        <OffRow title="Unread count on the app icon" note={badgeOff} />
      ) : (
        <div className="nr-alerts-row">
          <div className="nr-alerts-row__text">
            <span className="nr-alerts-row__title">Unread count on the app icon</span>
            <span className="nr-alerts-row__note">How many newsletters are unread</span>
          </div>
          <Switch
            label="Unread count on the app icon"
            checked={choices.badgeOn}
            onChange={(badgeOn) => set({ badgeOn })}
          />
        </div>
      )}
    </div>
  );
}
