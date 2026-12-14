import { SourceLogo } from '@news-reader/ui';
import type { Outlet } from '../../data/catalogueApi';
import { OutletCheck } from '../sources/OutletCheck';

export interface OutletChoice {
  outlet: Outlet;
  logo: string | null;
  chosen: boolean;
  busy: boolean;
}

/**
 * Step 2: every outlet with a checkbox (spec 062 FR-008). A new reader starts with none ticked;
 * a reader who already had outlets sees them ticked and keeps them (FR-006).
 */
export function StepOutlets({
  choices,
  existing,
  failed,
  onChoose,
}: {
  choices: OutletChoice[] | null;
  /** The reader had outlets when setup opened. */
  existing: boolean;
  failed: boolean;
  onChoose: (outlet: Outlet, chosen: boolean) => void;
}) {
  return (
    <>
      <h1 className="nr-setup__title">{existing ? 'Your news' : 'Choose your news'}</h1>
      <p className="nr-setup__dek">
        {existing
          ? 'These are the outlets in your feed now. Change them here or any time in Sources.'
          : 'Pick the outlets whose stories you want in your feed. Change this any time in Sources.'}
      </p>
      {failed ? (
        <p role="status" className="nr-message">
          The outlets could not be loaded. You can choose them later in Sources.
        </p>
      ) : null}
      {choices === null ? (
        <div className="nr-skeleton__bar" aria-busy="true" aria-label="Loading outlets" />
      ) : (
        <ul className="nr-setup__outlets">
          {choices.map(({ outlet, logo, chosen, busy }) => (
            <li key={outlet.id}>
              <label className="nr-setup__outlet">
                <OutletCheck
                  name={outlet.name}
                  checked={chosen}
                  disabled={busy}
                  onChange={(next) => onChoose(outlet, next)}
                />
                <SourceLogo name={outlet.name} kind="news" src={logo} size="row" />
                <span className="nr-setup__outletname">{outlet.name}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
