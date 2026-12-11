import { GoogleLogo } from './GoogleLogo';
import './brand.css';
import './GoogleButton.css';

export interface GoogleButtonProps {
  onClick: () => void;
  /** Shows "Opening Google…" and ignores presses until the page leaves. */
  busy?: boolean;
  /** Google allows "Sign in with Google", "Sign up with Google" or "Continue with Google". */
  label?: string;
  /** What the busy button says (native sign-in, spec 028: "Waiting for Google…"). */
  busyLabel?: string;
}

/** The Google sign-in button, drawn to Google's branding guidelines (spec 026 FR-010). */
export function GoogleButton({
  onClick,
  busy = false,
  label = 'Continue with Google',
  busyLabel = 'Opening Google…',
}: GoogleButtonProps) {
  return (
    <button
      type="button"
      className="nr-google"
      onClick={onClick}
      disabled={busy}
      aria-busy={busy || undefined}
    >
      <span className="nr-google__chip">
        <GoogleLogo />
      </span>
      <span className="nr-google__label">{busy ? busyLabel : label}</span>
    </button>
  );
}
