import './Switch.css';

export interface SwitchProps {
  /** The accessible name, e.g. "Show Chicago Tribune in your feed". */
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
}

/** An on/off switch with a full-size touch target and no visible text of its own. */
export function Switch({ label, checked, onChange, disabled }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      className={`nr-switch${checked ? ' nr-switch--on' : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span className="nr-switch__track" aria-hidden="true">
        <span className="nr-switch__knob" />
      </span>
    </button>
  );
}
