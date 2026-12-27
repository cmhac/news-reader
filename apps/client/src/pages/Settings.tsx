import { useApp } from '../shell/AppContext';
import { AdminButton } from './settings/AdminButton';
import { SettingsAccount } from './settings/SettingsAccount';
import { SettingsDisplay } from './settings/SettingsDisplay';
import { SettingsFeed } from './settings/SettingsFeed';
import { SettingsNotifications } from './settings/SettingsNotifications';
import { SettingsSetup } from './settings/SettingsSetup';
import { SettingsTextSize } from './settings/SettingsTextSize';
import './settings/settings.css';
import { SettingsGmail } from './SettingsGmail';

/** Account, notifications (spec 102), the feed (spec 122), display mode, font size, Gmail and running setup again. */
export function Settings() {
  const app = useApp();
  if (app.kind !== 'ready') return null;
  const { reader } = app;
  const title = <h1 className="nr-page__title">Settings</h1>;
  return (
    <div className="nr-screen">
      <main className="nr-app__body">
        <div className="nr-page">
          {app.admin ? (
            <div className="nr-settings__titlebar">
              {title}
              <AdminButton />
            </div>
          ) : (
            title
          )}
          {reader.message ? (
            <p role="status" className="nr-message">
              {reader.message}
            </p>
          ) : null}
          <SettingsFeed feed={app.feed} />
          <SettingsAccount settings={app.settings} reader={reader} />
          <SettingsNotifications />
          <SettingsDisplay display={app.display} />
          <SettingsTextSize />
          <SettingsGmail reader={reader} />
          <SettingsSetup />
        </div>
      </main>
    </div>
  );
}
