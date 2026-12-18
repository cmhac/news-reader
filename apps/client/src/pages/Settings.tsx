import { useApp } from '../shell/AppContext';
import { SettingsAccount } from './settings/SettingsAccount';
import { SettingsDisplay } from './settings/SettingsDisplay';
import { SettingsSetup } from './settings/SettingsSetup';
import { SettingsTextSize } from './settings/SettingsTextSize';
import './settings/settings.css';
import { SettingsGmail } from './SettingsGmail';

/** Account, display mode, font size, Gmail and running setup again. */
export function Settings() {
  const app = useApp();
  if (app.kind !== 'ready') return null;
  const { reader } = app;
  return (
    <div className="nr-screen">
      <main className="nr-app__body">
        <div className="nr-page">
          <h1 className="nr-page__title">Settings</h1>
          {reader.message ? (
            <p role="status" className="nr-message">
              {reader.message}
            </p>
          ) : null}
          <SettingsAccount settings={app.settings} reader={reader} />
          <SettingsDisplay display={app.display} />
          <SettingsTextSize />
          <SettingsGmail reader={reader} />
          <SettingsSetup />
        </div>
      </main>
    </div>
  );
}
