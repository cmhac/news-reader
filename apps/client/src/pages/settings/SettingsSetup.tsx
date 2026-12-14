import { Link } from 'react-router-dom';

/** Settings › Getting started: run setup again, keeping every choice (spec 062 FR-010). */
export function SettingsSetup() {
  return (
    <section aria-labelledby="nr-settings-setup">
      <h2 className="nr-label" id="nr-settings-setup">
        Getting started
      </h2>
      <Link to="/setup" className="nr-row nr-linkrow nr-settings__setup">
        <span className="nr-settings__setuptext">
          <span className="nr-row__name">Run setup again</span>
          <span className="nr-settings__setupnote">Keeps your current choices</span>
        </span>
        <span aria-hidden="true">›</span>
      </Link>
    </section>
  );
}
