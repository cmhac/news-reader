import { RadioRow } from '@news-reader/ui';
import type { Theme } from '../../data/settingsApi';
import type { DisplayState } from '../../settings/useDisplayMode';

const CHOICES: { value: Theme; title: string; description: string }[] = [
  { value: 'system', title: 'Follow device', description: 'Light or dark, as the device is set' },
  { value: 'light', title: 'Light', description: 'Paper grey ground' },
  { value: 'dark', title: 'Dark', description: 'True black' },
  // Spec 087: the e-ink mode is shown as E-reader (stored value unchanged).
  {
    value: 'eink',
    title: 'E-reader',
    description: 'Black and white, turns pages instead of scrolling. For e-ink screens',
  },
];

const NAME: Record<Theme, string> = {
  system: 'Follow device',
  light: 'Light',
  dark: 'Dark',
  eink: 'E-reader',
};

/** The display mode: applies at once, saved to the account and remembered on this device. */
export function SettingsDisplay({ display }: { display: DisplayState }) {
  // Only the four values above are offered, so the value is always a theme.
  const choose = (value: string) => display.choose(value as Theme);
  return (
    <section aria-labelledby="nr-settings-display">
      {display.saveFailed ? (
        <p role="status" className="nr-message">
          {NAME[display.theme]} is on for this device, but it could not be saved to your account. It
          will try again next time.
        </p>
      ) : null}
      <h2 className="nr-label" id="nr-settings-display">
        Display
      </h2>
      <div role="radiogroup" aria-labelledby="nr-settings-display">
        {CHOICES.map((c) => (
          <RadioRow
            key={c.value}
            name="nr-display-mode"
            value={c.value}
            checked={display.theme === c.value}
            onChange={choose}
            title={c.title}
            description={c.description}
          />
        ))}
      </div>
    </section>
  );
}
