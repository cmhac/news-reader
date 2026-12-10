import './Switch.css';

export interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Shown next to the switch and used as its accessible name. */
  label: string;
  disabled?: boolean;
}

/** An on/off setting that applies at once (no Save). */
export function Switch({ checked, onChange, label, disabled }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      className="nr-switch"
      disabled={disabled}
      onClick={() => onChange(!checked)}
    >
      <span className="nr-switch__track" aria-hidden="true">
        <span className="nr-switch__knob" />
      </span>
      <span className="nr-switch__label">{label}</span>
    </button>
  );
}
