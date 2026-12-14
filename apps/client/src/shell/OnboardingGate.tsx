import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp, type ReadyState } from './AppContext';

/** The reader whose setup state this app start already checked (spec 062: once per app start). */
let checkedFor: string | null = null;

/** For tests: forget the check, as a new app start does. */
export function resetOnboardingGate() {
  checkedFor = null;
}

/** Path of the setup screen (pages/Setup.tsx). */
const SETUP = '/setup';

/**
 * Once per app start, sends a signed-in reader who has not finished or skipped setup to it
 * (spec 062 FR-006, FR-007). If the state cannot be read, the reader goes on as usual.
 */
export function OnboardingGate({ children }: { children: ReactNode }) {
  // Always inside RequireReader, so the app is ready.
  const { reader, settings } = useApp() as ReadyState;
  const navigate = useNavigate();
  const who = reader.signedInAs;
  const [open, setOpen] = useState(who === null || checkedFor === who);
  useEffect(() => {
    if (who === null || checkedFor === who) {
      setOpen(true);
      return undefined;
    }
    let live = true;
    settings.onboarding().then(
      (saved) => {
        if (!live) return;
        checkedFor = who;
        if (saved.state === 'not_started' || saved.state === 'in_progress') {
          navigate(SETUP, { replace: true });
        } else {
          setOpen(true);
        }
      },
      () => {
        checkedFor = who;
        setOpen(true);
      },
    );
    return () => {
      live = false;
    };
  }, [settings, who, navigate]);
  if (!open) return <div className="nr-app__loading" aria-busy="true" />;
  return <>{children}</>;
}
